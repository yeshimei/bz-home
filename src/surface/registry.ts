/* ============================================================
 * BSP v1 · 注册表 / 限额 / 熔断
 *
 * 这一层是「不信任何 provider」的那一半：卡进来先收口、再限额、再记账。
 * 它不碰 DOM，也不认识灵动岛长什么样——岛只是它的一个订阅者。
 *
 * 四道闸：
 *   1. 准入：hello 必须带合法 id；不在白名单的第三方先问用户；
 *   2. 安全渲染：卡与块都过 normalize，未知块降级，超长文本截断；
 *   3. 资源限额：2 条/秒、单卡 16KB、最多 3 张、静默超 5 分钟 live 卡下线；
 *   4. 动作安全：act 超时 6 秒 / 连续 3 次异常 → 本会话熔断。
 * ============================================================ */

import {
  BSP_VERSION,
  HOST_CAPS,
  cardBytes,
  cardScore,
  clampText,
  coerceSettingsValue,
  isExpired,
  isProviderId,
  normalizeCard,
  normalizeSettings,
  normalizeSettingsValues,
  safeAccent,
  settingsItemByKey,
  type CardStatus,
  type ProviderSettings,
  type SettingsValue,
  type SurfaceActionHandler,
  type SurfaceActionResult,
  type SurfaceCard,
  type SurfaceCaps,
  type SurfaceConfigHandler,
  type SurfaceHelloReply,
  type SurfaceMessage,
  type SurfaceProvider,
} from './protocol';

export interface SurfaceEntry {
  /** 带前缀的全局 key：`providerId:key` */
  key: string;
  /** provider 自己的 key（动作回传时用它，不把前缀带出去） */
  rawKey: string;
  provider: SurfaceProvider;
  card: SurfaceCard;
  /** 最近一次收到这张卡的时间（租约与「刚刚」用） */
  updatedAt: number;
}

export interface SurfaceProviderState {
  provider: SurfaceProvider;
  cards: number;
  allowed: boolean;
  pending: boolean;
  mutedUntil: number;
  violations: number;
  lastSeen: number;
  /** 声明的设置项（已收口）；没声明是 null */
  settings: ProviderSettings | null;
  /** 各设置项当前值，key = `group.item` */
  values: Record<string, SettingsValue>;
}

interface ProviderSlot {
  provider: SurfaceProvider;
  handler: SurfaceActionHandler | null;
  /** 设置改动回传给 provider；没给就不能改 */
  config: SurfaceConfigHandler | null;
  settings: ProviderSettings | null;
  values: Record<string, SettingsValue>;
  cards: Map<string, { card: SurfaceCard; updatedAt: number }>;
  tokens: number;
  tokenAt: number;
  /** 协议层违规（坏信封 / 太快 / 超限）：只记账，不参与动作熔断 */
  violations: number;
  /** 动作异常连续次数：连续 3 次才熔断 */
  actionViolations: number;
  mutedUntil: number;
  lastSeen: number;
  lastCardAt: number;
  /** 同一 provider 的 done 卡 10 分钟只主动打扰一次 */
  lastShownAt: number;
  /** 未授权时先扣下最近一张，用户点「允许」后原样放行 */
  pendingCard: SurfaceCard | null;
}

export interface SurfaceRegistryOptions {
  now?: () => number;
  /** 第三方是否已获用户授权；bz 自家域不经过这里 */
  isAllowed?: (providerId: string) => boolean;
  /** 第一次收到未授权 provider 的卡：请 host 弹一张授权卡 */
  onConsentNeeded?: (provider: SurfaceProvider) => void;
  /** 用户关掉应用总开关（撤销授权）：host 广播给 provider，让它停心跳 */
  onRevoked?: (providerId: string) => void;
  onChange?: () => void;
}

const VIOLATION_LIMIT = 3;
const MUTE_MS = 5 * 60_000;
const ACTION_TIMEOUT_MS = 6_000;
const BURST = 4;

export class SurfaceRegistry {
  private slots = new Map<string, ProviderSlot>();
  private pending = new Set<string>();
  private opts: SurfaceRegistryOptions;
  private now: () => number;

  constructor(opts: SurfaceRegistryOptions = {}) {
    this.opts = opts;
    this.now = opts.now ?? (() => Date.now());
  }

  /* ---------------- 准入 ---------------- */

  hello(
    provider: SurfaceProvider,
    handler: SurfaceActionHandler | null,
    config: SurfaceConfigHandler | null = null,
  ): SurfaceHelloReply {
    const deny = (message: string): SurfaceHelloReply => ({
      ok: false, v: BSP_VERSION, caps: HOST_CAPS, prefix: '', message,
    });
    if (!provider || !isProviderId(provider.id)) return deny('provider.id 不合法');
    /* 系统卡通道只给宿主自己用：第三方冒用 bz-surface 就能伪造授权卡、代替用户点允许 */
    if (provider.id === 'bz-surface' || provider.id === 'bz-home') return deny('系统保留 id 不对外');
    if (!provider.name || !String(provider.name).trim()) return deny('provider.name 不能为空');
    const existing = this.slots.get(provider.id);
    if (existing && existing.provider.name !== provider.name) {
      return deny('provider.id 已被别的名字占用');
    }
    const clean: SurfaceProvider = {
      id: provider.id,
      name: String(provider.name).slice(0, 40),
      version: String(provider.version || '0.0.0').slice(0, 24),
      scopes: Array.isArray(provider.scopes)
        ? provider.scopes.filter((s) => typeof s === 'string').slice(0, 8)
        : [],
    };
    const homepage = typeof provider.homepage === 'string' ? provider.homepage.slice(0, 200) : '';
    if (/^https?:\/\//.test(homepage)) clean.homepage = homepage;
    if (typeof provider.icon === 'string') clean.icon = provider.icon.slice(0, 40);
    if (typeof provider.sub === 'string' && provider.sub.trim()) clean.sub = clampText(provider.sub, 40);
    if (typeof provider.order === 'number' && Number.isFinite(provider.order)) {
      clean.order = Math.round(provider.order);
    }
    const accent = safeAccent(provider.accent);
    if (accent) clean.accent = accent;

    const settings = normalizeSettings(provider.settings);

    const slot: ProviderSlot = existing ?? {
      provider: clean,
      handler: null,
      config: null,
      settings: null,
      values: {},
      cards: new Map(),
      tokens: BURST,
      tokenAt: this.now(),
      violations: 0,
      actionViolations: 0,
      mutedUntil: 0,
      lastSeen: this.now(),
      lastCardAt: 0,
      lastShownAt: 0,
      pendingCard: null,
    };
    slot.provider = clean;
    slot.handler = handler;
    slot.config = config;
    slot.settings = settings;
    /* 重新握手时：声明的值优先，没声明的沿用上次的（用户刚改过的那份） */
    slot.values = normalizeSettingsValues(provider.settingsValues ?? slot.values, settings);
    slot.lastSeen = this.now();
    this.slots.set(clean.id, slot);
    this.emit();

    return {
      ok: true,
      v: BSP_VERSION,
      caps: HOST_CAPS,
      prefix: `${clean.id}:`,
      settings: settings
        ? {
          groups: settings.groups.length,
          items: settings.groups.reduce((n, group) => n + group.items.length, 0),
        }
        : null,
    };
  }

  leave(providerId: string): void {
    const slot = this.slots.get(providerId);
    if (!slot) return;
    slot.cards.clear();
    this.emit();
  }

  /* ---------------- 收卡 ---------------- */

  /** 返回 true = 收下了；false 会被计一次违规（坏卡不抛错） */
  post(providerId: string, message: SurfaceMessage): boolean {
    const slot = this.slots.get(providerId);
    if (!slot) return false;
    const now = this.now();
    slot.lastSeen = now;

    if (slot.mutedUntil > now) return false;
    if (!message || message.v !== BSP_VERSION || message.from !== providerId) {
      return this.punish(slot, '信封不合法', 'abuse');
    }

    const allowed = this.allowed(slot.provider.id);

    if (message.kind === 'event') {
      /* 未授权只能握手：设置结构 / 取值都不许改 */
      if (!allowed) return false;
      if (!this.takeToken(slot)) return this.punish(slot, '发得太快');
      this.applyEvent(slot, message);
      this.emit();
      return true;
    }
    if (message.kind !== 'card') {
      return this.punish(slot, `provider 不许发 ${String(message.kind)}`, 'abuse');
    }

    /* 待授权期间只留第一张：后面的直接丢，别把 CPU 花在反复 normalize 上 */
    if (!allowed && slot.pendingCard) return false;

    const card = normalizeCard(message.card, slot.provider);
    if (!card) return this.punish(slot, '卡片结构不合法', 'protocol');
    if (cardBytes(card) > HOST_CAPS.maxCardBytes) return this.punish(slot, '卡片超过 16KB', 'protocol');

    if (!allowed) {
      /* 授权闸在扣配额之前：被拒的卡不该消耗自己的速率额度 */
      slot.pendingCard = card;
      if (!this.pending.has(slot.provider.id)) {
        this.pending.add(slot.provider.id);
        this.opts.onConsentNeeded?.(slot.provider);
      }
      return false;
    }
    if (!this.takeToken(slot)) return this.punish(slot, '发得太快');

    /* 单 provider 卡数上限：新的挤掉最老的 ambient，挤不掉就拒 */
    if (!slot.cards.has(card.key) && slot.cards.size >= HOST_CAPS.maxCards) {
      const victim = [...slot.cards.entries()]
        .sort((a, b) => cardScore(a[1].card, now) - cardScore(b[1].card, now))[0];
      if (!victim || victim[1].card.sticky) return this.punish(slot, '卡片数量超限', 'protocol');
      slot.cards.delete(victim[0]);
    }

    slot.cards.set(card.key, { card, updatedAt: now });
    slot.lastCardAt = now;
    this.emit();
    return true;
  }

  /** event 里只有 `settings` 有语义：更新声明或值，其余名字忽略（保留给以后） */
  private applyEvent(slot: ProviderSlot, message: SurfaceMessage): void {
    if (message.kind !== 'event' || message.name !== 'settings') return;
    const data = message.data && typeof message.data === 'object'
      ? (message.data as Record<string, unknown>)
      : null;
    if (!data) return;
    const settings = normalizeSettings(data.schema ?? slot.settings);
    if (!settings) return;
    slot.settings = settings;
    /* values 是覆盖式增量：只改这份里带的 key，其余保持。
     * 想回默认就显式把默认值传回来，不靠删 key（插件自己的持久化才是权威）。 */
    const incoming = data.values && typeof data.values === 'object'
      ? (data.values as Record<string, unknown>)
      : {};
    slot.values = normalizeSettingsValues({ ...slot.values, ...incoming }, settings);
  }

  private takeToken(slot: ProviderSlot): boolean {
    const now = this.now();
    const elapsed = Math.max(0, now - slot.tokenAt);
    slot.tokens = Math.min(BURST, slot.tokens + (elapsed / 1000) * HOST_CAPS.ratePerSecond);
    slot.tokenAt = now;
    if (slot.tokens < 1) return false;
    slot.tokens -= 1;
    return true;
  }

  private punish(
    slot: ProviderSlot,
    why: string,
    kind: 'action' | 'abuse' | 'protocol' = 'protocol',
  ): false {
    if (kind === 'action') {
      slot.actionViolations += 1;
      if (slot.actionViolations >= VIOLATION_LIMIT) {
        slot.mutedUntil = this.now() + MUTE_MS;
        slot.cards.clear();
        slot.actionViolations = 0;
        console.warn(`[bz-home:surface] ${slot.provider.id} 动作连续异常，本会话熔断 5 分钟：${why}`);
        this.emit();
      }
      return false;
    }
    slot.violations += 1;
    /* 越权行为（伪造信封 / 反发 action）三次熔断；速率和体积超限只记账，突发不该当恶意 */
    if (kind === 'abuse' && slot.violations >= VIOLATION_LIMIT) {
      slot.mutedUntil = this.now() + MUTE_MS;
      slot.cards.clear();
      slot.violations = 0;
      console.warn(`[bz-home:surface] ${slot.provider.id} 越权，本会话熔断 5 分钟：${why}`);
      this.emit();
    }
    return false;
  }

  /* ---------------- 授权 ---------------- */

  allowed(providerId: string): boolean {
    /* bz home / bz-surface 是宿主自己的系统卡，永远放行；bz-reader 等
     * 自家域也要服从应用总开关，不能再靠保留 id 绕过用户设置。 */
    if (providerId === 'bz-home' || providerId === 'bz-surface') return true;
    return this.opts.isAllowed ? this.opts.isAllowed(providerId) : false;
  }

  setAllowed(providerId: string, allowed: boolean): void {
    if (providerId === 'bz-home' || providerId === 'bz-surface') return;
    this.pending.delete(providerId);
    const slot = this.slots.get(providerId);
    if (!slot) {
      this.emit();
      return;
    }
    if (!allowed) {
      slot.cards.clear();
      slot.pendingCard = null;
      /* 撤销 = 停授权：通知 provider 停心跳，别继续空推被丢 */
      this.opts.onRevoked?.(providerId);
    } else if (slot.pendingCard) {
      const card = slot.pendingCard;
      slot.pendingCard = null;
      slot.cards.set(card.key, { card, updatedAt: this.now() });
    }
    this.emit();
  }

  pendingProviders(): SurfaceProvider[] {
    return [...this.pending]
      .map((id) => this.slots.get(id)?.provider)
      .filter((p): p is SurfaceProvider => !!p);
  }

  dismissPending(providerId: string): void {
    this.pending.delete(providerId);
    this.emit();
  }

  /** 授权卡超时：只清待办，不广播（调用方正在渲染，避免递归重绘） */
  forgetPending(providerId: string): void {
    this.pending.delete(providerId);
  }

  /* ---------------- 动作 ---------------- */

  async act(entry: SurfaceEntry, action: string, payload?: unknown): Promise<SurfaceActionResult> {
    const slot = this.slots.get(entry.provider.id);
    if (!slot || slot.mutedUntil > this.now()) return { ok: false, message: '提供方已离线' };
    if (!slot.handler) return { ok: false, message: '这张卡不支持操作' };
    if (slot.cards.size === 0) return { ok: false, message: '卡已过期' };
    return this.withTimeout(slot, () => slot.handler!(action, payload));
  }

  /**
   * 用户在设置页改了一项：先按 schema 校验，再交回 provider。
   * provider 负责持久化与重发卡；成功时宿主先乐观写值，等它回推 settings 再覆盖。
   */
  async setConfig(providerId: string, key: string, value: unknown): Promise<SurfaceActionResult> {
    const slot = this.slots.get(providerId);
    if (!slot) return { ok: false, message: '提供方未连接' };
    if (slot.mutedUntil > this.now()) return { ok: false, message: '提供方已离线' };
    const item = settingsItemByKey(slot.settings, key);
    if (!item) return this.fail(slot, '没有这个设置项');
    if (item.disabled) return { ok: false, message: '这一项当前不可改' };
    const coerced = coerceSettingsValue(item, value);
    if (coerced === undefined) return this.fail(slot, '设置值不合法');
    if (!slot.config) return { ok: false, message: '该插件没有接收设置的实现' };
    const result = await this.withTimeout(slot, () => slot.config!(key, coerced));
    if (result.ok) {
      slot.values[key] = coerced;
      this.emit();
    }
    return result;
  }

  private async withTimeout(
    slot: ProviderSlot,
    run: () => SurfaceActionResult | Promise<SurfaceActionResult>,
  ): Promise<SurfaceActionResult> {
    let timer = 0;
    let timedOut = false;
    try {
      const result = await Promise.race([
        Promise.resolve(run()),
        new Promise<SurfaceActionResult>((resolve) => {
          timer = window.setTimeout(() => {
            timedOut = true;
            resolve({ ok: false, message: '操作超时' });
          }, ACTION_TIMEOUT_MS);
        }),
      ]);
      if (timer) window.clearTimeout(timer);
      if (timedOut) return this.fail(slot, '操作超时');
      if (!result || typeof result !== 'object') return this.fail(slot, '动作没有返回结果');
      return {
        ok: result.ok === true,
        message: typeof result.message === 'string' ? result.message.slice(0, 120) : undefined,
        effects: Array.isArray(result.effects) ? result.effects.slice(0, 4) : undefined,
      };
    } catch (e) {
      if (timer) window.clearTimeout(timer);
      return this.fail(slot, String((e as Error)?.message || e));
    }
  }

  private fail(slot: ProviderSlot, why: string): SurfaceActionResult {
    this.punish(slot, why, 'action');
    return { ok: false, message: why };
  }

  /* ---------------- 读 ---------------- */

  /** 清掉过期卡；返回是否有变化，host 据此决定要不要重画 */
  prune(): boolean {
    const now = this.now();
    let changed = false;
    for (const slot of this.slots.values()) {
      for (const [key, item] of slot.cards) {
        if (isExpired(item.card, now)) {
          slot.cards.delete(key);
          changed = true;
        }
      }
      /* 租约：provider 静默超过 5 分钟，live 卡下线；ambient 留着 */
      if (now - slot.lastSeen > 5 * 60_000) {
        for (const [key, item] of slot.cards) {
          if (item.card.status === 'live') {
            slot.cards.delete(key);
            changed = true;
          }
        }
      }
    }
    return changed;
  }

  entries(now = this.now()): SurfaceEntry[] {
    const out: SurfaceEntry[] = [];
    for (const slot of this.slots.values()) {
      if (!this.allowed(slot.provider.id)) continue;
      if (slot.mutedUntil > now) continue;
      for (const [rawKey, item] of slot.cards) {
        if (isExpired(item.card, now)) continue;
        out.push({
          key: `${slot.provider.id}:${rawKey}`,
          rawKey,
          provider: slot.provider,
          card: item.card,
          updatedAt: item.updatedAt,
        });
      }
    }
    return out.sort((a, b) => cardScore(b.card, now) - cardScore(a.card, now));
  }

  countByStatus(status: CardStatus, now = this.now()): number {
    return this.entries(now).filter((e) => e.card.status === status).length;
  }

  state(): SurfaceProviderState[] {
    return [...this.slots.values()].map((slot) => ({
      provider: slot.provider,
      cards: slot.cards.size,
      allowed: this.allowed(slot.provider.id),
      pending: this.pending.has(slot.provider.id),
      mutedUntil: slot.mutedUntil,
      violations: slot.violations + slot.actionViolations,
      lastSeen: slot.lastSeen,
      settings: slot.settings,
      values: { ...slot.values },
    }));
  }

  caps(): SurfaceCaps {
    return HOST_CAPS;
  }

  markShown(providerId: string): void {
    const slot = this.slots.get(providerId);
    if (slot) slot.lastShownAt = this.now();
  }

  /** 同一 provider 的 done 卡 10 分钟只打扰一次 */
  canInterrupt(providerId: string, status: CardStatus): boolean {
    if (status !== 'done' && status !== 'ambient') return true;
    const slot = this.slots.get(providerId);
    if (!slot) return false;
    return this.now() - slot.lastShownAt > 10 * 60_000;
  }

  private emit(): void {
    this.opts.onChange?.();
  }
}

export type Caps = SurfaceCaps;
