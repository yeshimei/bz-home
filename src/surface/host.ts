/* ============================================================
 * BSP v1 · 宿主桥（bz home 侧）
 *
 * 这是第三方唯一摸得到的对象：window['bz-home:surface']。
 * 它只做四件事：握手、收卡、仲裁、把动作送回 provider。
 *
 * 谁在什么时候上岛由 SurfaceHost 决定，provider 不能抢镜：
 *   - 窗口失焦不主动弹；
 *   - 用户刚点过岛 / 面板开着，45 秒内只让 live 换；
 *   - 同一 provider 的 done / ambient 十分钟只打扰一次；
 *   - 隐私模式失焦时正文打码。
 * ============================================================ */

import type { App } from 'obsidian';
import { t } from '../i18n';
import { arbitrate, type ArbiterResult } from './arbiter';
import {
  BSP_VERSION,
  HOST_CAPS,
  RESERVED_PROVIDER_IDS,
  SURFACE_HOST_EVENT,
  SURFACE_HOST_KEY,
  SURFACE_PROVIDER_EVENT,
  SURFACE_REVOKED_EVENT,
  isProviderId,
  type BzSurfaceHostApi,
  type SettingsValue,
  type SurfaceActionHandler,
  type SurfaceActionResult,
  type SurfaceCard,
  type SurfaceConfigHandler,
  type SurfaceEffect,
  type SurfaceHelloReply,
  type SurfaceMessage,
  type SurfaceProvider,
} from './protocol';
import { SurfaceRegistry, type SurfaceEntry } from './registry';

export interface SurfaceSettings {
  enabled: () => boolean;
  style: () => 'capsule' | 'paper' | 'minimal';
  dwellMs: () => number;
  privacy: () => boolean;
  /** 应用级隐私；缺省退回全局 */
  privacyFor?: (id: string) => boolean | undefined;
  /** 应用级停留；缺省退回全局 */
  dwellMsFor?: (id: string) => number | undefined;
  isProviderAllowed: (id: string) => boolean;
  setProviderAllowed: (id: string, allowed: boolean) => void;
}

export interface SurfaceHostOptions {
  app: App;
  settings: SurfaceSettings;
  /** 岛展开时告诉宿主：先别让面板抢焦点 */
  onIslandInteract?: () => void;
  /** 按 provider 的应用设置裁卡；只动展示，不动 provider 原始数据 */
  cardFilter?: (entry: SurfaceEntry) => SurfaceCard;
  /** provider 通过动作结果请求收起 / 展开 / 重画岛 */
  onEffect?: (kind: 'collapse' | 'expand' | 'refresh', providerId: string) => void;
}

const QUIET_MS = 45_000;
const CONSENT_PROVIDER: SurfaceProvider = {
  id: 'bz-surface',
  name: 'bz home',
  version: '1',
  scopes: ['system'],
  icon: 'shield',
};

export class SurfaceHost {
  readonly registry: SurfaceRegistry;
  private opts: SurfaceHostOptions;
  private listeners = new Set<() => void>();
  private quietUntil = 0;
  private timer = 0;
  private api: BzSurfaceHostApi | null = null;
  private consentSeen = new Set<string>();
  private consentSince = new Map<string, number>();
  private focusBound = (): void => this.emit();

  constructor(opts: SurfaceHostOptions) {
    this.opts = opts;
    this.registry = new SurfaceRegistry({
      isAllowed: (id) => this.allowed(id),
      onConsentNeeded: (provider) => {
        this.consentSeen.add(provider.id);
        this.emit();
      },
      onRevoked: (providerId) => {
        /* 撤销后重新申请要重新计时，不能沿用上次的申请时间（否则一上来就被判超时） */
        this.consentSince.delete(providerId);
        this.announceRevoked(providerId);
        this.emit();
      },
      onChange: () => this.emit(),
    });
  }

  private allowed(providerId: string): boolean {
    /* 总开关关掉时「假装允许」：卡照收但不显示，也不会去打扰用户要授权 */
    if (!this.opts.settings.enabled()) return true;
    return this.opts.settings.isProviderAllowed(providerId);
  }

  /* ---------------- 安装 / 卸载 ---------------- */

  install(): void {
    const api: BzSurfaceHostApi = {
      v: BSP_VERSION,
      caps: HOST_CAPS,
      hello: (provider: SurfaceProvider, handlers?: {
        act?: SurfaceActionHandler;
        config?: SurfaceConfigHandler;
      }): SurfaceHelloReply => {
        const reply = this.registry.hello(
          provider,
          handlers?.act ?? null,
          handlers?.config ?? null,
        );
        if (reply.ok) this.announceProvider(provider);
        return reply;
      },
      post: (message: SurfaceMessage): void => {
        if (!message || typeof message !== 'object') return;
        const from = (message as { from?: unknown }).from;
        if (!isProviderId(from)) return;
        if (!this.registry.state().some((s) => s.provider.id === from)) return;
        this.registry.post(from, message);
      },
      leave: (providerId: string): void => {
        if (!isProviderId(providerId)) return;
        this.registry.leave(providerId);
      },
      ping: () => ({ ok: true, v: BSP_VERSION, caps: HOST_CAPS }),
    };
    /* leave 需要知道是谁：用闭包拿不到，改成约定调用 leave(providerId) —— 但
       接口签名是 reason。这里保留兼容：第三方用 post({kind:'event',name:'leave'})
       或直接调用 host.registry.leave。文档里写清楚。 */
    this.api = api;
    (window as unknown as Record<string, unknown>)[SURFACE_HOST_KEY] = api;
    this.announceHost();
    this.timer = window.setInterval(() => {
      if (this.registry.prune()) this.emit();
    }, 5000);
    /* 窗口回焦要立刻撤销打码，不能等 provider 下一次心跳 */
    window.addEventListener('focus', this.focusBound);
    window.addEventListener('blur', this.focusBound);
    document.addEventListener('visibilitychange', this.focusBound);

    /* 第三方可能比我们晚加载：布局就绪与 3 秒后各再喊一次 */
    const shout = (): void => this.announceHost();
    this.opts.app.workspace.onLayoutReady(() => {
      shout();
      window.setTimeout(shout, 3000);
    });
  }

  private announceHost(): void {
    /* 旧 host 的 3 秒补发可能在 reload 之后才醒：全局已经不是自己就别再喊 */
    if (!this.api || (window as unknown as Record<string, unknown>)[SURFACE_HOST_KEY] !== this.api) return;
    /* document 是主通道；window 是兼容老示例的别名。两边都发，第三方监听哪个都能收到。 */
    const fire = (target: EventTarget): void => {
      try {
        target.dispatchEvent(new CustomEvent(SURFACE_HOST_EVENT, { detail: this.api }));
      } catch {
        /* 老宿主没有 CustomEvent 构造器时忽略 */
      }
    };
    fire(document);
    fire(window);
  }

  private announceProvider(provider: SurfaceProvider): void {
    if (!this.api || (window as unknown as Record<string, unknown>)[SURFACE_HOST_KEY] !== this.api) return;
    const fire = (target: EventTarget): void => {
      try {
        target.dispatchEvent(new CustomEvent(SURFACE_PROVIDER_EVENT, { detail: provider }));
      } catch {
        /* ignore */
      }
    };
    fire(document);
    fire(window);
  }

  /** 撤销授权：单向通知，provider 收到就停心跳 */
  private announceRevoked(providerId: string): void {
    const fire = (target: EventTarget): void => {
      try {
        target.dispatchEvent(new CustomEvent(SURFACE_REVOKED_EVENT, { detail: { id: providerId } }));
      } catch {
        /* 老宿主没有 CustomEvent 构造器时忽略 */
      }
    };
    fire(document);
    fire(window);
  }

  destroy(): void {
    if (this.timer) window.clearInterval(this.timer);
    this.timer = 0;
    window.removeEventListener('focus', this.focusBound);
    window.removeEventListener('blur', this.focusBound);
    document.removeEventListener('visibilitychange', this.focusBound);
    if (this.api) {
      try {
        delete (window as unknown as Record<string, unknown>)[SURFACE_HOST_KEY];
      } catch {
        /* ignore */
      }
    }
    this.api = null;
    this.listeners.clear();
  }

  /* ---------------- 订阅 ---------------- */

  subscribe(fn: () => void): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  private emit(): void {
    for (const fn of [...this.listeners]) {
      try {
        fn();
      } catch {
        /* 一个订阅者抛错不挡别的岛 */
      }
    }
  }

  /* ---------------- 查询 ---------------- */

  snapshot(): ArbiterResult {
    const now = Date.now();
    if (!this.opts.settings.enabled()) {
      return { active: null, queue: [], count: 0, masked: false };
    }
    const entries = this.entries();
    return arbitrate(entries, {
      now,
      focused: typeof document !== 'undefined' ? document.hasFocus() : true,
      quietUntil: this.quietUntil,
      privacy: this.opts.settings.privacy(),
      privacyFor: (entry) => this.opts.settings.privacyFor?.(entry.provider.id),
      canInterrupt: (entry) => this.registry.canInterrupt(entry.provider.id, entry.card.status),
    });
  }

  /** 系统卡（第三方授权）排在最前，不经过 registry */
  entries(): SurfaceEntry[] {
    const list: SurfaceEntry[] = [];
    const now = Date.now();
    for (const provider of this.registry.pendingProviders()) {
      const since = this.consentSince.get(provider.id) ?? now;
      this.consentSince.set(provider.id, since);
      /* 授权请求只占岛 10 分钟：不回应就退回设置页，别一直霸着头条 */
      if (now - since > 10 * 60_000) {
        /* 超时也要把待办清掉，否则这个 provider 永远排不进下一次授权 */
        this.registry.forgetPending(provider.id);
        this.consentSince.delete(provider.id);
        continue;
      }
      list.push(this.consentEntry(provider, since));
    }
    return [...list, ...this.registry.entries().map((entry) => {
      if (!this.opts.cardFilter) return entry;
      const card = this.opts.cardFilter(entry);
      return card === entry.card ? entry : { ...entry, card };
    })];
  }

  private consentEntry(provider: SurfaceProvider, since: number): SurfaceEntry {
    const card: SurfaceCard = {
      key: `__consent:${provider.id}`,
      status: 'due',
      importance: 1000,
      since,
      ttl: 0,
      sticky: true,
      accent: '#6E56CF',
      blocks: [
        { type: 'title', text: t('「{name}」想上岛', { name: provider.name }), sub: provider.id },
        { type: 'text', text: t('它会把状态卡放到顶部，直到你关掉。只读展示，动作由它自己执行。') },
      ],
      actions: [
        { id: '__allow', label: t('允许'), style: 'primary', icon: 'check' },
        { id: '__deny', label: t('拒绝'), style: 'plain' },
      ],
    };
    return {
      key: `bz-surface:__consent:${provider.id}`,
      rawKey: `__consent:${provider.id}`,
      provider: CONSENT_PROVIDER,
      card,
      updatedAt: Date.now(),
    };
  }

  /* ---------------- 动作 ---------------- */

  async act(entry: SurfaceEntry, actionId: string, payload?: unknown): Promise<SurfaceActionResult> {
    this.quiet();
    if (entry.provider.id === 'bz-surface') {
      const target = String(entry.rawKey).replace('__consent:', '');
      if (actionId === '__allow') {
        this.consentSince.delete(target);
        this.opts.settings.setProviderAllowed(target, true);
        this.registry.setAllowed(target, true);
        return { ok: true, message: t('已允许') };
      }
      if (actionId === '__deny') {
        this.consentSince.delete(target);
        this.opts.settings.setProviderAllowed(target, false);
        this.registry.setAllowed(target, false);
        this.registry.dismissPending(target);
        return { ok: true, message: t('已拒绝') };
      }
      return { ok: false, message: t('不认识的动作') };
    }
    const result = await this.registry.act(entry, actionId, payload);
    if (result.effects?.length) this.applyEffects(result.effects, entry.provider.id);
    return result;
  }

  /** 设置页改一项：交给 registry 校验 + 回调 provider */
  setConfig(providerId: string, key: string, value: SettingsValue): Promise<SurfaceActionResult> {
    this.quiet();
    return this.registry.setConfig(providerId, key, value);
  }

  private applyEffects(effects: SurfaceEffect[], providerId: string): void {
    for (const effect of effects) {
      if (effect.kind === 'command' && effect.command) {
        /* 命令执行只留给 bz 自家域：第三方不能借动作跑任意已装命令 */
        if (!RESERVED_PROVIDER_IDS.includes(providerId)) continue;
        try {
          const commands = (this.opts.app as unknown as {
            commands?: { executeCommandById?: (id: string) => unknown };
          }).commands;
          commands?.executeCommandById?.(effect.command);
        } catch {
          /* 命令没装：效果失败不挡动作本身的成功 */
        }
        continue;
      }
      if (effect.kind === 'collapse' || effect.kind === 'expand' || effect.kind === 'refresh') {
        this.opts.onEffect?.(effect.kind, providerId);
      }
    }
  }

  /* ---------------- 打扰控制 ---------------- */

  quiet(ms = QUIET_MS): void {
    this.quietUntil = Date.now() + ms;
  }

  /** 岛被用户点开时调：让面板别在同一刻抢焦点 */
  interacted(): void {
    this.quiet();
    this.opts.onIslandInteract?.();
  }

  /** 手动刷新（设置改了样式 / 隐私 / 开关） */
  refresh(): void {
    this.emit();
  }

  /** 设置页「重新握手」：再广播一次宿主实例，让晚加载或丢事件的 provider 重连 */
  reannounce(): void {
    this.announceHost();
  }

  /** 重新授权后广播该 provider：provider 收到就恢复心跳与推送 */
  reannounceProvider(providerId: string): void {
    const state = this.registry.state().find((s) => s.provider.id === providerId);
    if (state) this.announceProvider(state.provider);
  }

  isEnabled(): boolean {
    return this.opts.settings.enabled();
  }

  providerStates() {
    return this.registry.state();
  }

  pendingProviders(): SurfaceProvider[] {
    return this.registry.pendingProviders();
  }
}
