/* ============================================================
 * BSP v1 · 灵动岛视图（B1 色彩胶囊）
 *
 * 只做三件事：把仲裁结果画出来、把用户动作交回去、把动效演完。
 * 不读插件数据、不判断优先级、不直接执行命令——这些都在 host / registry。
 *
 * 视觉对齐 design/island-prototype.html 的 B1：
 *   收起 208×40（有卡时 244×40），展开 368×280；
 *   头部按域色染色，正文是纸感底；亮暗两套令牌都在 island.css。
 * ============================================================ */

import { setIcon } from 'obsidian';
import { t } from '../i18n';
import { badgeCount, dwellFor, type ArbiterResult } from './arbiter';
import type { SurfaceEntry } from './registry';
import type { RowItem, SurfaceAction, SurfaceBlock, SurfaceCard } from './protocol';
import { sceneOfCard, sceneSpec, type IslandScene } from './scene-kit';

export type IslandStyle = 'capsule' | 'paper' | 'minimal';
export type { IslandScene } from './scene-kit';

/** 空闲态小组件的一张域卡 */
export interface IslandIdleDomain {
  /** 入口 id：bz-reader / bz-review / bz-bill */
  key: string;
  name: string;
  icon: string;
  color: string;
  /** 上右角：今日总量 */
  meta: string;
  /** 卡片副行：最近一次动作 */
  sub: string;
  live: boolean;
}

/** 空闲态小组件的数据快照；全部由 host 现算，视图不读插件数据 */
export interface IslandIdleSummary {
  empty: boolean;
  /** 12.11 周五 */
  date: string;
  /** 1 个域有动静 / 还没有动静 */
  sub: string;
  domains: IslandIdleDomain[];
  recent: Array<{ text: string; sub: string; time: string; color: string }>;
}

export interface IslandViewOptions {
  /** 静默脸文案：由宿主给（今天几个域有动静） */
  idleText: () => { text: string; hot: number };
  /** 空闲小组件的数据 */
  idleSummary: () => IslandIdleSummary;
  /** 底栏「灵动岛设置」：打开设置，不弹完整入口面板 */
  onActivate: () => void;
  /** 底栏「打开入口面板」 */
  onOpenPanel: () => void;
  /** 点域卡：打开对应入口 */
  onOpenDomain: (key: string) => void;
  /** 把动作交回 registry，岛内只负责显示结果 */
  onAction: (entry: SurfaceEntry, action: SurfaceAction, payload?: unknown) => Promise<{ ok: boolean; message?: string }>;
  /** 用户开始看岛 / 离开：host 用它暂停自动换卡 */
  onInteract: () => void;
  onCollapse: () => void;
  isFocused: () => boolean;
  privacy: () => boolean;
  motion: () => 'full' | 'lite' | 'off';
  style: () => IslandStyle;
  dwellMs: () => number;
  /** 应用级停留；缺省退回 dwellMs */
  dwellMsFor?: (providerId: string) => number | undefined;
  /** 卡的轮换由 host 记（同一张卡别每次都从第一张开始） */
  onShown: (entry: SurfaceEntry) => void;
  now?: () => number;
}

interface Feedback {
  text: string;
  tone: 'ok' | 'err' | 'info';
}

const COLLAPSED_IDLE = 208;
const EXPANDED_W = 368;
/** 空闲小组件展开高度（原型 368×288） */
const IDLE_WIDGET_H = 288;
const RING_LEN = 50.3;

function esc(s: unknown): string {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export class IslandView {
  readonly el: HTMLElement;
  private opts: IslandViewOptions;
  private now: () => number;
  private result: ArbiterResult = { active: null, queue: [], count: 0, masked: false };
  private offset = 0;
  private expanded = false;
  /** 空闲小组件展开（与 expanded 互斥：那个是有 BSP 卡的面板） */
  private idleOpen = false;
  /** 用户亲手展开：鼠标移开也不自动收 */
  private pinned = false;
  private feedback: Feedback | null = null;
  private feedbackTimer = 0;
  private dwellTimer = 0;
  private clockTimer = 0;
  private confirmId = '';
  private confirmTimer = 0;
  private busy = '';
  private lastActiveKey = '';
  private lastCardSig = '';
  private lastMasked = false;
  private knownKeys = new Set<string>();
  /** 当前 panelBody 里被场景 hero 消费掉的 block 下标，正文不再重复 */
  private consumed = new Set<number>();
  private outside: ((e: PointerEvent) => void) | null = null;
  private esc: ((e: KeyboardEvent) => void) | null = null;

  /* 骨架里的常驻节点：切卡只换内容，不重建整棵树（动效才连得上） */
  private capsule!: HTMLElement;
  private idleFace!: HTMLElement;
  private cardFace!: HTMLElement;
  private panel!: HTMLElement;
  private panelHead!: HTMLElement;
  private panelBar!: HTMLElement;
  private panelBarFill!: HTMLElement;
  private panelBody!: HTMLElement;
  private panelFoot!: HTMLElement;
  private liveDot!: HTMLElement;
  private lastIcon = '';

  constructor(opts: IslandViewOptions) {
    this.opts = opts;
    this.now = opts.now ?? (() => Date.now());
    this.el = document.createElement('div');
    this.el.className = 'bzhm-island bz-home-pop-trigger';
    this.el.setAttribute('role', 'button');
    this.el.setAttribute('tabindex', '0');
    this.el.setAttribute('aria-label', t('灵动岛'));
    this.el.setAttribute('aria-expanded', 'false');
    this.build();
    this.bind();
  }

  /* ---------------- 骨架 ---------------- */

  private build(): void {
    this.el.innerHTML = `
      <i class="bzhm-island-halo" aria-hidden="true"></i>
      <i class="bzhm-island-tint" aria-hidden="true"></i>
      <i class="bzhm-island-sheen" aria-hidden="true"></i>
      <div class="bzhm-island-capsule" aria-hidden="true">
        <div class="bzhm-island-idle">
          <span class="bzhm-island-dots"><i></i><i></i><i></i></span>
          <span class="bzhm-island-clock" data-clock>--:--</span>
          <span class="bzhm-island-div"></span>
          <span class="bzhm-island-sub" data-idle-sub></span>
        </div>
        <div class="bzhm-island-cardline">
          <span class="bzhm-island-b1ico" data-card-icon></span>
          <span class="bzhm-island-b1text">
            <span class="bzhm-island-b1title" data-card-title></span>
            <span class="bzhm-island-b1sub" data-card-sub></span>
          </span>
          <span class="bzhm-island-more" data-card-more></span>
          <span class="bzhm-island-visual" data-card-visual></span>
          <span class="bzhm-island-timer" data-card-timer></span>
          <svg class="bzhm-island-ring" viewBox="0 0 20 20" aria-hidden="true">
            <circle class="bg" cx="10" cy="10" r="8"></circle>
            <circle class="fg" cx="10" cy="10" r="8" data-card-ring></circle>
          </svg>
        </div>
      </div>
      <div class="bzhm-island-panel" aria-hidden="true">
        <div class="bzhm-island-head">
          <span class="bzhm-island-glyph" data-head-glyph></span>
          <span class="bzhm-island-headtxt"><b data-head-title></b><span data-head-sub></span></span>
          <span class="bzhm-island-live" data-head-live><i></i><span data-head-live-text></span></span>
          <button type="button" class="bzhm-island-x" data-island-close aria-label="${t('收起')}"></button>
        </div>
        <div class="bzhm-island-bar" data-island-bar><i data-island-bar-fill></i></div>
        <div class="bzhm-island-body" data-island-body></div>
        <div class="bzhm-island-foot" data-island-foot></div>
      </div>
      <div class="bzhm-island-widget" aria-hidden="true">
        <div class="bzhm-island-w-head">
          <span class="bzhm-island-w-glyph" data-w-glyph></span>
          <span class="bzhm-island-w-copy">
            <b>${t('今天')}</b>
            <span class="bzhm-island-w-sub"><i class="bzhm-island-w-live"></i><span data-w-sub></span></span>
          </span>
          <button type="button" class="bzhm-island-w-close" data-island-w-close aria-label="${t('收起')}"></button>
        </div>
        <div class="bzhm-island-w-domains" data-w-domains></div>
        <div class="bzhm-island-w-recent" data-w-recent>
          <div class="bzhm-island-w-sec"><span>${t('最近')}</span></div>
          <div class="bzhm-island-w-rows" data-w-rows></div>
        </div>
        <div class="bzhm-island-w-empty" data-w-empty hidden>
          <span class="bzhm-island-w-orn" data-w-orn></span>
          <b>${t('今天还没有记录')}</b>
          <span>${t('读一本书、记一笔，或者从入口面板开始。这里会留下今天的动静。')}</span>
        </div>
        <div class="bzhm-island-w-foot">
          <button type="button" class="bzhm-island-w-settings" data-island-w-settings>
            <span data-w-gear></span><span>${t('灵动岛设置')}</span>
          </button>
          <button type="button" class="bzhm-island-w-primary" data-island-w-open>
            <span>${t('打开入口面板')}</span><span data-w-arrow></span>
          </button>
        </div>
      </div>`;

    this.capsule = this.el.querySelector('.bzhm-island-capsule') as HTMLElement;
    this.idleFace = this.el.querySelector('.bzhm-island-idle') as HTMLElement;
    this.cardFace = this.el.querySelector('.bzhm-island-cardline') as HTMLElement;
    this.panel = this.el.querySelector('.bzhm-island-panel') as HTMLElement;
    this.panelHead = this.el.querySelector('.bzhm-island-head') as HTMLElement;
    this.panelBar = this.el.querySelector('[data-island-bar]') as HTMLElement;
    this.panelBarFill = this.el.querySelector('[data-island-bar-fill]') as HTMLElement;
    this.panelBody = this.el.querySelector('[data-island-body]') as HTMLElement;
    this.panelFoot = this.el.querySelector('[data-island-foot]') as HTMLElement;
    this.liveDot = this.el.querySelector('[data-head-live] i') as HTMLElement;
    const close = this.el.querySelector('[data-island-close]') as HTMLElement;
    setIcon(close, 'x');
    const wClose = this.el.querySelector('[data-island-w-close]') as HTMLElement;
    setIcon(wClose, 'x');
    setIcon(this.el.querySelector('[data-w-glyph]') as HTMLElement, 'layout-grid');
    setIcon(this.el.querySelector('[data-w-orn]') as HTMLElement, 'moon');
    setIcon(this.el.querySelector('[data-w-gear]') as HTMLElement, 'settings');
    setIcon(this.el.querySelector('[data-w-arrow]') as HTMLElement, 'arrow-right');
    this.el.style.width = `${COLLAPSED_IDLE}px`;
  }

  private bind(): void {
    this.el.addEventListener('click', (ev) => {
      const target = ev.target as Element | null;
      /* 空闲小组件内部：按钮各有归属，空白处不当作「点岛」 */
      if (target?.closest('[data-island-w-close]')) {
        ev.stopPropagation();
        this.closeIdle(true);
        return;
      }
      if (target?.closest('[data-island-w-settings]')) {
        ev.stopPropagation();
        this.closeIdle(true);
        this.opts.onActivate();
        return;
      }
      if (target?.closest('[data-island-w-open]')) {
        ev.stopPropagation();
        this.closeIdle(true);
        this.opts.onOpenPanel();
        return;
      }
      const domainEl = target?.closest('[data-island-domain]') as HTMLElement | null;
      if (domainEl) {
        ev.stopPropagation();
        this.opts.onOpenDomain(domainEl.dataset.islandDomain || '');
        return;
      }
      if (target?.closest('.bzhm-island-widget')) return;
      const actionEl = target?.closest('[data-island-action]') as HTMLElement | null;
      if (actionEl) {
        ev.stopPropagation();
        const entry = this.current();
        const id = actionEl.dataset.islandAction || '';
        const action = entry ? this.actionOf(entry, id) : null;
        if (entry && action) void this.runAction(entry, action);
        return;
      }
      const jumpEl = target?.closest('[data-island-jump]') as HTMLElement | null;
      if (jumpEl) {
        ev.stopPropagation();
        this.jumpTo(Number(jumpEl.dataset.islandJump || 0));
        return;
      }
      if (target?.closest('[data-island-close]')) {
        ev.stopPropagation();
        this.collapse(true);
        return;
      }
      if (target?.closest('[data-island-next]')) {
        ev.stopPropagation();
        this.cycle();
        return;
      }
      if (target?.closest('[data-island-submit]')) return;
      /* 展开面板的正文不是「点岛」：点文字不该把卡收起来 */
      if (target?.closest('.bzhm-island-panel')) return;
      /* 点在输入框 / 按钮里不算「点岛」 */
      if (target?.closest('input, textarea, button')) return;
      ev.stopPropagation();
      if (!this.result.active) {
        this.openIdle();
        return;
      }
      if (this.sceneOf(this.result.active) === 'minimal' && !this.expanded) {
        this.opts.onActivate();
        return;
      }
      if (this.expanded) this.collapse(true);
      else this.expand(true);
    });

    this.el.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        if (!this.result.active) this.openIdle();
        else if (this.sceneOf(this.result.active) === 'minimal' && !this.expanded) this.opts.onActivate();
        else if (this.expanded) this.collapse(true);
        else this.expand(true);
      }
    });

    this.el.addEventListener('pointerenter', () => {
      if (this.opts.motion() === 'off') return;
      this.el.classList.add('is-hover');
      this.clearDwell();
    });
    this.el.addEventListener('pointerleave', () => {
      this.el.classList.remove('is-hover');
      if (this.expanded && !this.pinned) this.armDwell();
    });

    this.esc = (e: KeyboardEvent): void => {
      if (e.key !== 'Escape' || (!this.expanded && !this.idleOpen)) return;
      e.preventDefault();
      e.stopPropagation();
      if (this.idleOpen) this.closeIdle(true);
      else this.collapse(true);
    };
    document.addEventListener('keydown', this.esc, true);

    this.outside = (e: PointerEvent): void => {
      if (!this.expanded && !this.idleOpen) return;
      const target = e.target as Element | null;
      if (target && this.el.contains(target)) return;
      if (target?.closest('.bzhm-fmenu, .bzhm-mdl-layer')) return;
      if (this.idleOpen) this.closeIdle(false);
      else this.collapse(false);
    };
    document.addEventListener('pointerdown', this.outside, true);

    this.clockTimer = window.setInterval(() => this.tick(), 1000);
    this.tick();
  }

  destroy(): void {
    this.clearDwell();
    this.clearFeedback();
    if (this.clockTimer) window.clearInterval(this.clockTimer);
    if (this.esc) document.removeEventListener('keydown', this.esc, true);
    if (this.outside) document.removeEventListener('pointerdown', this.outside, true);
    this.el.remove();
  }

  /* ---------------- 更新 ---------------- */

  update(result: ArbiterResult): void {
    const prevKey = this.lastActiveKey;
    const prevTopKey = this.result?.active?.key ?? '';
    this.result = result;
    /* 有新卡到达 / 仲裁的头部换人：把视线拉回第一张，别让用户刚翻到的旧卡挡住新卡 */
    const incoming = [result.active, ...result.queue]
      .filter((e): e is SurfaceEntry => !!e)
      .map((e) => e.key);
    const hasNew = incoming.some((key) => !this.knownKeys.has(key));
    const topChanged = (result.active?.key ?? '') !== prevTopKey;
    this.knownKeys = new Set(incoming);
    if (hasNew || topChanged) this.offset = 0;
    this.offset = Math.min(this.offset, Math.max(0, result.count - 1));
    const entry = this.current();
    const key = entry?.key ?? '';
    this.lastActiveKey = key;
    const isNew = key !== prevKey;
    if (isNew) this.feedback = null;

    this.el.dataset.style = this.opts.style();
    this.el.classList.toggle('is-idle', !entry);
    this.el.classList.toggle('is-card', !!entry);
    this.el.classList.toggle('is-masked', result.masked);

    if (!entry) {
      this.renderIdle();
      if (this.idleOpen) {
        /* 展开中的小组件不因心跳刷新被收起来；数据变了就地换新 */
        this.renderIdleWidget();
        this.setSize(EXPANDED_W, IDLE_WIDGET_H);
        return;
      }
      this.setSize(COLLAPSED_IDLE, 40);
      if (this.expanded) this.collapse(false);
      return;
    }
    /* 有卡了：空闲组件让位给真实 BSP 面板 */
    if (this.idleOpen) this.closeIdle(false);

    this.renderCapsule(entry);
    /* 心跳会每 20 秒重发同一张卡：内容没变就别重画面板，否则按钮会在点击中途被换掉 */
    const sig = `${key}|${JSON.stringify(entry.card)}`;
    if (sig !== this.lastCardSig || result.masked !== this.lastMasked || isNew) {
      this.lastCardSig = sig;
      this.lastMasked = result.masked;
      this.renderPanel(entry);
    }
    if (this.expanded) {
      this.fitExpanded();
    } else {
      this.setSize(this.collapsedWidth(entry), 40);
    }

    if (isNew) {
      this.opts.onShown(entry);
      /* 新卡：先脉冲一下，再按状态决定要不要主动展开 */
      this.el.classList.remove('is-wake');
      void this.el.offsetWidth;
      this.el.classList.add('is-wake');
      window.setTimeout(() => this.el.classList.remove('is-wake'), 720);
      if (!this.expanded && this.shouldWake(entry)) this.expand(false);
    }
  }

  private current(): SurfaceEntry | null {
    const all = this.all();
    if (!all.length) return null;
    return all[Math.min(this.offset, all.length - 1)] ?? null;
  }

  private all(): SurfaceEntry[] {
    return this.result.active ? [this.result.active, ...this.result.queue] : [];
  }

  private shouldWake(entry: SurfaceEntry): boolean {
    if (!this.opts.isFocused()) return false;
    /* 第三方授权是系统级请求：无视动效开关，必须让用户看见「允许 / 拒绝」 */
    if ((entry.card.importance ?? 0) >= 1000) return true;
    const spec = sceneSpec(this.sceneOf(entry));
    if (spec.wake === 'never') return false;
    /* 冲突警报只有「可能丢数据」才允许自己铺开；普通提示只让胶囊亮一下 */
    if (spec.wake === 'danger') {
      return entry.card.status !== 'ambient' && (entry.card.importance ?? 0) >= 900;
    }
    if (this.opts.motion() === 'off') return false;
    /* live 卡只让胶囊呼吸 + 脉冲，不主动铺开面板：阅读时不能挡住正文 */
    if (entry.card.status === 'live') return false;
    if (entry.card.status === 'ambient') return false;
    if (entry.card.status === 'done' && this.now() - entry.card.since > 60_000) return false;
    return true;
  }

  private renderIdle(): void {
    const { text } = this.opts.idleText();
    const sub = this.el.querySelector('[data-idle-sub]') as HTMLElement;
    sub.textContent = text;
    this.el.dataset.scene = 'idle';
    this.el.dataset.compact = 'card';
    this.el.classList.remove('is-masked');
  }

  /* ---------------- 空闲小组件（今天） ---------------- */

  private openIdle(): void {
    if (this.result.active || this.idleOpen) return;
    this.expanded = false;
    this.idleOpen = true;
    this.pinned = true;
    this.clearDwell();
    this.renderIdleWidget();
    this.el.classList.add('is-idle-open');
    this.el.setAttribute('aria-expanded', 'true');
    this.el.querySelector('.bzhm-island-widget')?.setAttribute('aria-hidden', 'false');
    this.setSize(EXPANDED_W, IDLE_WIDGET_H);
    this.opts.onInteract();
  }

  /** 收起空闲组件；interactive 时把「用户主动收起」交回 host */
  private closeIdle(interactive: boolean): void {
    if (!this.idleOpen) return;
    this.idleOpen = false;
    this.pinned = false;
    this.el.classList.remove('is-idle-open');
    this.el.classList.remove('is-empty');
    this.el.setAttribute('aria-expanded', 'false');
    this.el.querySelector('.bzhm-island-widget')?.setAttribute('aria-hidden', 'true');
    this.setSize(COLLAPSED_IDLE, 40);
    if (interactive) this.opts.onCollapse();
  }

  private renderIdleWidget(): void {
    const s = this.opts.idleSummary();
    this.el.classList.toggle('is-empty', s.empty);
    const sub = this.el.querySelector('[data-w-sub]') as HTMLElement | null;
    if (sub) sub.textContent = s.sub;

    const box = this.el.querySelector('[data-w-domains]') as HTMLElement | null;
    if (box) {
      box.innerHTML = s.domains.map((d, i) => {
        const cls = `bzhm-island-w-domain${d.live ? ' is-live' : ''}${s.empty ? ' is-quiet' : ''}`;
        return `<button type="button" class="${cls}" data-island-domain="${esc(d.key)}" aria-label="${esc(d.name)}">
          <span class="bzhm-island-w-domain-top">
            <span class="bzhm-island-w-domain-ic"><span data-w-ic="${i}"></span></span>
            <span class="bzhm-island-w-domain-meta">${esc(d.meta)}</span>
          </span>
          <span class="bzhm-island-w-domain-copy">
            <span class="bzhm-island-w-domain-name">${esc(d.name)}</span>
            <span class="bzhm-island-w-domain-sub">${esc(d.sub)}</span>
          </span>
        </button>`;
      }).join('');
      s.domains.forEach((d, i) => {
        const ic = box.querySelector(`[data-w-ic="${i}"]`) as HTMLElement | null;
        if (ic) setIcon(ic, d.icon);
      });
      for (const btn of Array.from(box.querySelectorAll<HTMLElement>('[data-island-domain]'))) {
        const d = s.domains.find((x) => x.key === btn.dataset.islandDomain);
        if (d) btn.style.setProperty('--w-tint', d.color);
      }
    }

    const shown = s.recent.slice(0, 2);
    const rows = this.el.querySelector('[data-w-rows]') as HTMLElement | null;
    if (rows) {
      rows.innerHTML = shown.map((r) => `<div class="bzhm-island-w-row">
        <span class="bzhm-island-w-dot"></span>
        <span class="bzhm-island-w-row-main"><b>${esc(r.text)}</b><span>${esc(r.sub)}</span></span>
        <span class="bzhm-island-w-row-time">${esc(r.time)}</span>
      </div>`).join('');
      const dots = Array.from(rows.querySelectorAll<HTMLElement>('.bzhm-island-w-dot'));
      shown.forEach((r, i) => dots[i]?.style.setProperty('--dot', r.color));
    }
    const recentBox = this.el.querySelector('[data-w-recent]') as HTMLElement | null;
    const emptyBox = this.el.querySelector('[data-w-empty]') as HTMLElement | null;
    if (recentBox) recentBox.hidden = s.empty;
    if (emptyBox) emptyBox.hidden = !s.empty;
  }

  private renderCapsule(entry: SurfaceEntry): void {
    const card = entry.card;
    const scene = this.sceneOf(entry);
    const spec = sceneSpec(scene);
    this.el.dataset.scene = scene;
    this.el.dataset.status = card.status;
    this.el.dataset.compact = spec.compact;
    const icon = this.el.querySelector('[data-card-icon]') as HTMLElement;
    const title = this.el.querySelector('[data-card-title]') as HTMLElement;
    const sub = this.el.querySelector('[data-card-sub]') as HTMLElement;
    const timer = this.el.querySelector('[data-card-timer]') as HTMLElement;
    const more = this.el.querySelector('[data-card-more]') as HTMLElement;
    const visual = this.el.querySelector('[data-card-visual]') as HTMLElement;
    const ring = this.el.querySelector('[data-card-ring]') as SVGCircleElement;
    const ringWrap = this.el.querySelector('.bzhm-island-ring') as SVGSVGElement;
    const tint = this.tintOf(entry);

    this.el.style.setProperty('--tint', tint);
    this.el.style.setProperty('--tint-ink', tint);

    const iconName = entry.provider.icon || 'sparkles';
    if (iconName !== this.lastIcon) {
      this.lastIcon = iconName;
      icon.innerHTML = '';
      setIcon(icon, iconName);
    }

    title.textContent = this.result.masked ? t('内容已隐藏') : this.titleOf(card);
    const meta = this.result.masked ? entry.provider.name : this.subOf(card);
    sub.textContent = meta || (card.status === 'live' ? t('进行中') : '');
    sub.hidden = !sub.textContent;

    /* 场景胶囊不都是一条「标题 + 圆环」：指标看柱、语音看波、复习看数、Agent 看 orb。 */
    const progress = this.result.masked ? null : this.progressOf(card);
    const value = this.result.masked ? '' : this.compactValueOf(entry, scene);
    const customVisual = this.result.masked ? null : this.compactVisualOf(entry, scene);
    visual.innerHTML = '';
    visual.hidden = !customVisual;
    if (customVisual) visual.appendChild(customVisual);
    if (customVisual) {
      ringWrap.style.display = 'none';
      timer.hidden = true;
    } else if (progress !== null) {
      ringWrap.style.display = '';
      ring.style.strokeDashoffset = String(RING_LEN * (1 - Math.max(0, Math.min(1, progress))));
      timer.hidden = true;
    } else {
      ringWrap.style.display = 'none';
      timer.textContent = value;
      timer.hidden = !value;
    }

    const moreCount = badgeCount(this.result);
    more.textContent = moreCount > 0 ? `+${moreCount}` : '';
    /* 这几类右侧已经是「本卡条数」，再叠一个 +N 会读成两套计数 */
    more.hidden = moreCount <= 0 || scene === 'queue' || scene === 'list' || scene === 'review' || scene === 'alert';
  }

  private compactValueOf(entry: SurfaceEntry, scene: IslandScene): string {
    const card = entry.card;
    if (scene === 'metric') {
      const series = card.blocks.find((b) => b.type === 'series');
      if (series && series.type === 'series' && series.values.length) {
        const total = Math.round(series.values.reduce((sum, value) => sum + value, 0));
        const caption = (series.caption || '').trim();
        const unit = caption.replace(/^[\d.,\s]+/, '').slice(0, 4);
        return `${total}${unit}`;
      }
    }
    if (scene === 'review') {
      const badge = card.blocks.find((b) => b.type === 'badge');
      if (badge && badge.type === 'badge' && /^\d+$/.test(badge.text)) return badge.text;
    }
    if (scene === 'list' || scene === 'queue') {
      const rows = card.blocks.find((b) => b.type === 'rows');
      if (rows && rows.type === 'rows' && rows.items.length) return String(rows.items.length);
    }
    return this.timerText(card);
  }

  /**
   * 收起的胶囊也要一眼认出是谁：不同场景给不同的「右侧小图」，
   * 而不是所有 provider 都套同一个进度环。
   */
  private compactVisualOf(entry: SurfaceEntry, scene: IslandScene): HTMLElement | null {
    const card = entry.card;
    const make = (cls: string): HTMLElement => {
      const el = document.createElement('span');
      el.className = cls;
      return el;
    };

    if (scene === 'metric' || scene === 'pulse') {
      const spark = make(`bzhm-cv-spark${scene === 'pulse' ? ' is-pulse' : ''}`);
      const series = card.blocks.find((b) => b.type === 'series');
      let values = series && series.type === 'series' ? series.values.slice(0, 9) : [];
      if (!values.length) values = [18, 34, 22, 48, 28, 42, 20];
      const max = Math.max(1, ...values);
      values.forEach((value, index) => {
        const bar = document.createElement('i');
        bar.style.height = `${Math.max(18, Math.round((value / max) * 100))}%`;
        bar.style.animationDelay = `${index * 60}ms`;
        spark.appendChild(bar);
      });
      return spark;
    }

    if (scene === 'voice') {
      const wave = make('bzhm-cv-wave');
      [42, 78, 56, 92, 34].forEach((height, index) => {
        const bar = document.createElement('i');
        bar.style.height = `${height}%`;
        bar.style.animationDelay = `${index * 90}ms`;
        wave.appendChild(bar);
      });
      return wave;
    }

    if (scene === 'list' || scene === 'review' || scene === 'queue') {
      const count = make('bzhm-cv-count');
      const num = document.createElement('b');
      if (scene === 'review') {
        const badge = card.blocks.find((b) => b.type === 'badge');
        num.textContent = badge && badge.type === 'badge' ? badge.text : String(this.rowsOf(card).length);
      } else if (scene === 'queue') {
        const rows = this.rowsOf(card);
        num.textContent = String(rows.length >= 2 ? rows.length : this.all().length);
      } else {
        num.textContent = String(this.rowsOf(card).length);
      }
      count.appendChild(num);
      return count;
    }

    if (scene === 'alert') {
      const alert = make('bzhm-cv-alert');
      const icon = document.createElement('span');
      setIcon(icon, 'alert-triangle');
      const num = document.createElement('b');
      num.textContent = String(this.rowsOf(card).length || '!');
      alert.append(icon, num);
      return alert;
    }

    if (scene === 'agent') {
      const orb = make('bzhm-cv-orb');
      orb.classList.toggle('is-live', card.status === 'live');
      return orb;
    }

    if (scene === 'capture') {
      const plus = make('bzhm-cv-plus');
      setIcon(plus, 'plus');
      return plus;
    }

    if (scene === 'publish') {
      const arrow = make('bzhm-cv-arrow');
      setIcon(arrow, 'upload');
      return arrow;
    }

    if (scene === 'split') {
      const split = make('bzhm-cv-split');
      [46, 72].forEach((value) => {
        const bar = document.createElement('i');
        bar.style.height = `${value}%`;
        split.appendChild(bar);
      });
      return split;
    }

    if (scene === 'brief') {
      const dot = make('bzhm-cv-dot');
      return dot;
    }

    return null;
  }

  private renderPanel(entry: SurfaceEntry): void {
    const card = entry.card;
    const tint = this.tintOf(entry);
    const scene = this.sceneOf(entry);
    this.consumed.clear();
    this.el.dataset.scene = scene;
    this.el.dataset.status = card.status;
    this.panelBody.dataset.scene = scene;
    this.el.style.setProperty('--tint', tint);
    this.panelHead.style.setProperty('--tint', tint);

    const glyph = this.el.querySelector('[data-head-glyph]') as HTMLElement;
    glyph.innerHTML = '';
    const icon = document.createElement('span');
    icon.className = 'bzhm-island-glyph-ic';
    setIcon(icon, entry.provider.icon || 'sparkles');
    glyph.appendChild(icon);

    const title = this.el.querySelector('[data-head-title]') as HTMLElement;
    const sub = this.el.querySelector('[data-head-sub]') as HTMLElement;
    const headTitle = this.headTitleOf(entry, scene);
    title.textContent = this.result.masked ? t('内容已隐藏') : headTitle;
    sub.textContent = this.result.masked
      ? entry.provider.name
      : this.subOf(card);
    sub.hidden = !sub.textContent;

    const progress = this.progressOf(card);
    if (!this.result.masked && progress !== null && scene !== 'focus') {
      const timerBlock = card.blocks.find((b) => b.type === 'timer');
      if (timerBlock && timerBlock.type === 'timer') {
        const tm = document.createElement('span');
        tm.className = 'bzhm-island-head-timer';
        tm.dataset.timer = timerBlock.mode;
        if (timerBlock.since) tm.dataset.since = String(timerBlock.since);
        tm.dataset.base = String(timerBlock.seconds ?? 0);
        tm.dataset.running = timerBlock.running === false ? '0' : '1';
        tm.textContent = this.timerValue(tm);
        sub.append(document.createTextNode(' · '), tm);
      }
    }
    sub.hidden = !sub.textContent;
    const live = this.el.querySelector('[data-head-live]') as HTMLElement;
    const liveText = this.el.querySelector('[data-head-live-text]') as HTMLElement;
    const liveLabel = scene === 'focus'
      ? ''
      : progress !== null && progress > 0 ? `${Math.round(progress * 100)}%` : this.timerText(card);
    live.hidden = scene === 'focus' || !liveLabel;
    liveText.textContent = liveLabel || t('进行中');
    this.liveDot.style.background = card.status === 'live' ? tint : 'currentColor';

    this.panelBar.hidden = progress === null;
    this.panelBar.classList.toggle('is-indeterminate', !!card.blocks.find((b) => b.type === 'progress' && b.indeterminate));
    this.panelBarFill.style.width = progress === null ? '0%' : `${Math.round(progress * 100)}%`;

    this.panelBody.innerHTML = '';
    if (this.result.masked) {
      const lock = document.createElement('div');
      lock.className = 'bzhm-island-lock';
      const ic = document.createElement('span');
      setIcon(ic, 'eye-off');
      lock.append(ic, document.createTextNode(t('窗口失焦，内容先收起来')));
      this.panelBody.appendChild(lock);
    } else {
      /* 场景 hero：focus 是专注表盘，metric 是数字 + 柱图；其余模板沿用 B1 正文 */
      const hero = this.sceneHero(entry, scene);
      if (hero) this.panelBody.appendChild(hero);
      /* 头行已经承担第一张 title；顶部进度条承担第一张 progress；正文里不再重复 */
      let headSkipped = false;
      let barSkipped = false;
      let timerSkipped = false;
      card.blocks.forEach((block, index) => {
        if (this.consumed.has(index)) return;
        if (this.sceneSkips(scene, block)) return;
        if (!headSkipped && block.type === 'title' && block.text === headTitle) {
          headSkipped = true;
          return;
        }
        if (!barSkipped && progress !== null && block.type === 'progress') {
          barSkipped = true;
          return;
        }
        /* B1 原型没有大号计时器：有顶部进度条时把本次计时收进头部，正文保持列表节奏 */
        if (!timerSkipped && progress !== null && block.type === 'timer') {
          timerSkipped = true;
          return;
        }
        const node = this.blockNode(block, card, entry);
        if (node) this.panelBody.appendChild(node);
      });
    }
    if (this.feedback) this.panelBody.appendChild(this.feedbackNode());

    this.renderFoot(entry);
    this.el.setAttribute('aria-expanded', this.expanded ? 'true' : 'false');
    this.fitExpanded();
  }

  /**
   * 场景模板：provider 可以用 card.layout 明确指定；
   * 老 provider 不传时按 blocks 自动推导，保证「什么内容长什么样」。
   */
  private sceneOf(entry: SurfaceEntry): IslandScene {
    return sceneOfCard(entry.card);
  }

  /** 场景已经用 hero 表达过的块，不在正文重复；其余块继续走通用 B1 渲染 */
  private sceneSkips(scene: IslandScene, block: SurfaceBlock): boolean {
    if (scene === 'focus') return block.type !== 'form';
    if (scene === 'metric') return block.type === 'series';
    if (scene === 'minimal') return true;
    if (scene === 'queue') return true;
    return false;
  }

  private sceneHero(entry: SurfaceEntry, scene: IslandScene): HTMLElement | null {
    switch (scene) {
      case 'focus': return this.focusHero(entry);
      case 'metric': return this.metricHero(entry);
      case 'split': return this.splitHero(entry);
      case 'rail': return this.railHero(entry, 'rail');
      case 'publish': return this.railHero(entry, 'publish');
      case 'pulse': return this.pulseHero(entry);
      case 'capture': return this.captureHero(entry);
      case 'voice': return this.voiceHero(entry);
      case 'agenda': return this.agendaHero(entry);
      case 'review': return this.reviewHero(entry);
      case 'agent': return this.agentHero(entry);
      case 'alert': return this.alertHero(entry);
      case 'queue': return this.queueHero(entry);
      case 'minimal': return this.minimalHero(entry);
      default: return null;
    }
  }

  /** 标记某个 block 已被 hero 消费；按类型找第一处，找不到不报错 */
  private consume(card: SurfaceCard, type: SurfaceBlock['type']): void {
    const index = card.blocks.findIndex((block) => block.type === type);
    if (index >= 0) this.consumed.add(index);
  }

  private consumeAt(card: SurfaceCard, index: number): void {
    if (index >= 0 && index < card.blocks.length) this.consumed.add(index);
  }

  private firstText(card: SurfaceCard): string {
    for (const block of card.blocks) {
      if (block.type === 'text') return block.text;
    }
    return '';
  }

  private rowsOf(card: SurfaceCard): RowItem[] {
    for (const block of card.blocks) {
      if (block.type === 'rows') return block.items;
    }
    return [];
  }

  private seriesOf(card: SurfaceCard): number[] {
    for (const block of card.blocks) {
      if (block.type === 'series') return block.values;
    }
    return [];
  }

  private timerNode(card: SurfaceCard, className = 'bzhm-scene-time'): HTMLElement {
    const node = document.createElement('b');
    node.className = className;
    const timer = card.blocks.find((b) => b.type === 'timer');
    if (timer && timer.type === 'timer') {
      node.dataset.timer = timer.mode;
      if (timer.since) node.dataset.since = String(timer.since);
      node.dataset.base = String(timer.seconds ?? 0);
      node.dataset.running = timer.running === false ? '0' : '1';
      node.textContent = this.timerValue(node);
    } else {
      const progress = this.progressOf(card);
      node.textContent = progress === null ? '' : `${Math.round(progress * 100)}%`;
    }
    return node;
  }

  private rowIcon(entry: SurfaceEntry, state?: RowItem['state']): HTMLElement {
    const box = document.createElement('span');
    box.className = 'bzhm-scene-rowic';
    if (state) box.dataset.state = state;
    const ic = document.createElement('span');
    setIcon(ic, state === 'done' ? 'check' : state === 'warn' ? 'alert-triangle' : state === 'active' ? 'loader' : (entry.provider.icon || 'dot'));
    box.appendChild(ic);
    return box;
  }

  /** 专注模板：大圆环 + 中央倒计时，正文只留这个表盘 */
  private focusHero(entry: SurfaceEntry): HTMLElement {
    const card = entry.card;
    const wrap = document.createElement('div');
    wrap.className = 'bzhm-scene-focus';

    const dial = document.createElement('div');
    dial.className = 'bzhm-scene-dial';
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', '0 0 108 108');
    svg.setAttribute('aria-hidden', 'true');
    const radius = 47;
    const length = 2 * Math.PI * radius;
    const track = document.createElementNS(ns, 'circle');
    track.setAttribute('cx', '54');
    track.setAttribute('cy', '54');
    track.setAttribute('r', String(radius));
    track.setAttribute('class', 'bzhm-scene-ring-track');
    const ring = document.createElementNS(ns, 'circle');
    ring.setAttribute('cx', '54');
    ring.setAttribute('cy', '54');
    ring.setAttribute('r', String(radius));
    ring.setAttribute('class', 'bzhm-scene-ring-fg');
    ring.setAttribute('transform', 'rotate(-90 54 54)');
    const progress = this.progressOf(card) ?? 0;
    ring.style.strokeDasharray = String(length);
    ring.style.strokeDashoffset = String(length * (1 - progress));
    svg.append(track, ring);

    const txt = document.createElement('div');
    txt.className = 'bzhm-scene-dialtxt';
    const time = document.createElement('b');
    time.textContent = this.timerText(card) || `${Math.round(progress * 100)}%`;
    const timerBlock = card.blocks.find((b) => b.type === 'timer');
    const caption = document.createElement('span');
    caption.textContent = timerBlock?.type === 'timer' && timerBlock.label
      ? timerBlock.label
      : (timerBlock?.type === 'timer' && timerBlock.mode === 'down' ? t('剩余') : t('本次已读'));
    txt.append(time, caption);
    dial.append(svg, txt);
    wrap.appendChild(dial);

    const badge = card.blocks.find((b) => b.type === 'badge');
    const lineText = badge && badge.type === 'badge'
      ? badge.text
      : timerBlock?.type === 'timer' && timerBlock.running !== false
        ? t('进行中')
        : card.status === 'done' ? t('已完成') : t('待开始');
    const line = document.createElement('div');
    line.className = 'bzhm-scene-focusline';
    const dot = document.createElement('i');
    dot.style.background = 'var(--tint)';
    line.append(dot, document.createTextNode(lineText));
    wrap.appendChild(line);
    return wrap;
  }

  /** 数据模板：大数字 + 迷你柱图，series 只出现一次 */
  private metricHero(entry: SurfaceEntry): HTMLElement | null {
    const card = entry.card;
    const series = card.blocks.find((b) => b.type === 'series');
    if (!series || series.type !== 'series' || series.values.length === 0) return null;
    this.consume(card, 'series');
    const values = series.values;
    const total = values.reduce((sum, value) => sum + value, 0);
    const max = Math.max(1, ...values);
    const wrap = document.createElement('div');
    wrap.className = 'bzhm-scene-metric';

    const head = document.createElement('div');
    head.className = 'bzhm-scene-metric-head';
    const label = document.createElement('span');
    label.textContent = series.label || t('最近 7 天');
    const note = document.createElement('em');
    const caption = (series.caption || '').trim();
    note.textContent = caption && !caption.includes(String(Math.round(total)))
      ? caption
      : `${values.length} ${t('天')}`;
    head.append(label, note);

    const value = document.createElement('div');
    value.className = 'bzhm-scene-metric-value';
    const num = document.createElement('b');
    num.textContent = String(Math.round(total));
    const unitText = caption.replace(/^[\d.,]+/, '').trim();
    const unit = document.createElement('span');
    unit.textContent = unitText.length <= 5 ? unitText : '';
    value.append(num, unit);

    const spark = document.createElement('div');
    spark.className = 'bzhm-scene-spark';
    values.forEach((v, index) => {
      const bar = document.createElement('i');
      bar.style.height = `${Math.max(6, Math.round((v / max) * 100))}%`;
      if (index === values.length - 1) bar.classList.add('is-last');
      spark.appendChild(bar);
    });
    wrap.append(head, value, spark);
    return wrap;
  }

  /** 双栏专注：左边是任务，右边是时间。任务卡和倒计时不再上下堆。 */
  private splitHero(entry: SurfaceEntry): HTMLElement {
    const card = entry.card;
    const wrap = document.createElement('div');
    wrap.className = 'bzhm-scene-split';

    const left = document.createElement('div');
    left.className = 'bzhm-split-task';
    const kicker = document.createElement('span');
    kicker.className = 'bzhm-split-kicker';
    kicker.textContent = t('当前任务');
    const task = document.createElement('b');
    task.textContent = this.titleOf(card);
    const detail = document.createElement('p');
    detail.textContent = this.firstText(card);
    detail.hidden = !detail.textContent;
    left.append(kicker, task, detail);

    const row = this.rowsOf(card)[0];
    if (row) {
      const stat = document.createElement('span');
      stat.className = 'bzhm-split-stat';
      stat.textContent = `${row.v}${row.meta ? ` · ${row.meta}` : ''}`;
      left.appendChild(stat);
    }

    const right = document.createElement('div');
    right.className = 'bzhm-split-clock';
    const cap = document.createElement('span');
    cap.textContent = t('剩余');
    right.append(cap, this.timerNode(card));

    wrap.append(left, right);
    this.consume(card, 'text');
    this.consume(card, 'timer');
    return wrap;
  }

  /** 同步 / 发布共用的轨道：一条主线 + 五个节点，variant 只换文案和色彩语义。 */
  private railHero(entry: SurfaceEntry, variant: 'rail' | 'publish'): HTMLElement {
    const card = entry.card;
    const progress = this.progressOf(card) ?? 0;
    const rows = this.rowsOf(card);
    const wrap = document.createElement('div');
    wrap.className = `bzhm-scene-rail is-${variant}`;
    wrap.style.setProperty('--p', String(progress));

    const head = document.createElement('div');
    head.className = 'bzhm-rail-head';
    const label = document.createElement('span');
    label.textContent = variant === 'publish' ? t('发布进度') : t('同步进度');
    const value = document.createElement('b');
    value.textContent = `${Math.round(progress * 100)}%`;
    head.append(label, value);

    const line = document.createElement('div');
    line.className = 'bzhm-rail-line';
    const fill = document.createElement('i');
    fill.style.width = `${Math.round(progress * 100)}%`;
    line.appendChild(fill);
    for (let i = 0; i < 5; i += 1) {
      const node = document.createElement('span');
      node.className = 'bzhm-rail-node';
      const at = i / 4;
      node.dataset.state = at < progress - 0.02 ? 'done' : Math.abs(at - progress) <= 0.12 ? 'active' : 'idle';
      line.appendChild(node);
    }

    const meta = document.createElement('div');
    meta.className = 'bzhm-rail-meta';
    const left = document.createElement('span');
    left.textContent = `${rows.length} ${t('个阶段')}`;
    const right = document.createElement('em');
    right.textContent = t('实时');
    meta.append(left, right);

    wrap.append(head, line, meta);
    this.consume(card, 'progress');
    return wrap;
  }

  /** 索引心跳：数字 + 一排扫描柱 + 一条持续心跳线。 */
  private pulseHero(entry: SurfaceEntry): HTMLElement {
    const card = entry.card;
    const values = this.seriesOf(card);
    const progress = this.progressOf(card) ?? 0;
    const wrap = document.createElement('div');
    wrap.className = 'bzhm-scene-pulse';

    const head = document.createElement('div');
    head.className = 'bzhm-pulse-head';
    const num = document.createElement('b');
    num.textContent = `${Math.round(progress * 100)}%`;
    const cap = document.createElement('span');
    const series = card.blocks.find((b) => b.type === 'series');
    cap.textContent = series && series.type === 'series' ? (series.label || t('索引心跳')) : t('索引心跳');
    head.append(num, cap);

    const spark = document.createElement('div');
    spark.className = 'bzhm-pulse-spark';
    const data = values.length ? values : [12, 28, 18, 44, 24, 38, 16, 52, 30, 22];
    const max = Math.max(1, ...data);
    data.slice(0, 18).forEach((value, index) => {
      const bar = document.createElement('i');
      bar.style.height = `${Math.max(8, Math.round((value / max) * 100))}%`;
      bar.style.animationDelay = `${index * 42}ms`;
      spark.appendChild(bar);
    });
    const beat = document.createElement('i');
    beat.className = 'bzhm-pulse-beat';
    spark.appendChild(beat);

    wrap.append(head, spark);
    this.consume(card, 'series');
    this.consume(card, 'progress');
    return wrap;
  }

  /** 快速捕获：目的地 chips 在上，真正的输入框仍由 form 块提供。 */
  private captureHero(entry: SurfaceEntry): HTMLElement {
    const card = entry.card;
    const rows = this.rowsOf(card);
    const wrap = document.createElement('div');
    wrap.className = 'bzhm-scene-capture';
    const label = document.createElement('span');
    label.className = 'bzhm-capture-label';
    label.textContent = t('存到');
    wrap.appendChild(label);
    const chips = document.createElement('div');
    chips.className = 'bzhm-capture-chips';
    const items = rows.length ? rows : [{ k: t('收集箱'), v: '', state: 'active' as const }];
    items.slice(0, 4).forEach((row, index) => {
      const chip = document.createElement('span');
      chip.className = 'bzhm-capture-chip';
      if (index === 0) chip.classList.add('is-active');
      chip.textContent = row.k || row.v;
      chips.appendChild(chip);
    });
    wrap.appendChild(chips);
    this.consume(card, 'rows');
    return wrap;
  }

  /** 语音速记：波形 + 计时 + 一行实时转写。 */
  private voiceHero(entry: SurfaceEntry): HTMLElement {
    const card = entry.card;
    const wrap = document.createElement('div');
    wrap.className = 'bzhm-scene-voice';

    const meter = document.createElement('div');
    meter.className = 'bzhm-voice-meter';
    const wave = document.createElement('div');
    wave.className = 'bzhm-voice-wave';
    const values = this.seriesOf(card);
    const data = values.length ? values : [12, 24, 38, 18, 46, 30, 54, 22, 40, 16, 32, 50, 26, 44, 20, 36, 14, 48, 28, 42];
    const max = Math.max(1, ...data);
    data.slice(0, 24).forEach((value, index) => {
      const bar = document.createElement('i');
      bar.style.height = `${Math.max(12, Math.round((value / max) * 100))}%`;
      bar.style.animationDelay = `${index * 55}ms`;
      wave.appendChild(bar);
    });
    const time = this.timerNode(card, 'bzhm-voice-time');
    meter.append(wave, time);

    wrap.appendChild(meter);
    this.consume(card, 'series');
    this.consume(card, 'timer');
    return wrap;
  }

  /** 下一件事：倒计时 + 右侧当日时间线，事件仍来自 rows。 */
  private agendaHero(entry: SurfaceEntry): HTMLElement {
    const card = entry.card;
    const rows = this.rowsOf(card);
    const wrap = document.createElement('div');
    wrap.className = 'bzhm-scene-agenda';

    const next = document.createElement('div');
    next.className = 'bzhm-agenda-next';
    const cap = document.createElement('span');
    cap.textContent = t('下一件事');
    const event = document.createElement('b');
    event.textContent = rows[0]?.k || this.titleOf(card);
    const place = document.createElement('em');
    place.textContent = rows[0]?.v || '';
    const clock = this.timerNode(card, 'bzhm-agenda-time');
    next.append(cap, event, place, clock);

    const timeline = document.createElement('div');
    timeline.className = 'bzhm-agenda-line';
    rows.slice(0, 3).forEach((row, index) => {
      const item = document.createElement('div');
      item.className = 'bzhm-agenda-item';
      if (index === 0) item.classList.add('is-now');
      const time = document.createElement('span');
      time.textContent = row.meta || '';
      const dot = document.createElement('i');
      const text = document.createElement('b');
      text.textContent = row.k;
      item.append(time, dot, text);
      timeline.appendChild(item);
    });

    wrap.append(next, timeline);
    this.consume(card, 'rows');
    this.consume(card, 'timer');
    return wrap;
  }

  /** 今日复习：一个待复习数字 + 当前问题，四档评分走底栏动作。 */
  private reviewHero(entry: SurfaceEntry): HTMLElement {
    const card = entry.card;
    const badge = card.blocks.find((b) => b.type === 'badge');
    const rows = this.rowsOf(card);
    const count = badge && badge.type === 'badge' && /^\d+$/.test(badge.text)
      ? badge.text
      : String(rows.length);
    const wrap = document.createElement('div');
    wrap.className = 'bzhm-scene-review';

    const stat = document.createElement('div');
    stat.className = 'bzhm-review-count';
    const num = document.createElement('b');
    num.textContent = count;
    const cap = document.createElement('span');
    cap.textContent = t('张到期');
    const eta = document.createElement('em');
    eta.textContent = `${t('预计')} ${Math.max(1, Math.round(Number(count) * 0.5))} ${t('分钟')}`;
    stat.append(num, cap, eta);

    const question = document.createElement('div');
    question.className = 'bzhm-review-card';
    const front = document.createElement('span');
    front.textContent = rows[0]?.meta || t('当前卡片');
    const text = document.createElement('p');
    text.textContent = rows[0]?.k || this.firstText(card) || this.subOf(card);
    question.append(front, text);

    wrap.append(stat, question);
    this.consume(card, 'badge');
    this.consume(card, 'rows');
    this.consume(card, 'text');
    return wrap;
  }

  /** Agent 进度：orb 表示「在工作」，步骤列表继续走 rows。 */
  private agentHero(entry: SurfaceEntry): HTMLElement {
    const card = entry.card;
    const rows = this.rowsOf(card);
    const done = rows.filter((row) => row.state === 'done').length;
    const total = rows.length;
    const wrap = document.createElement('div');
    wrap.className = 'bzhm-scene-agent';

    const orb = document.createElement('div');
    orb.className = 'bzhm-agent-orb';
    if (card.status === 'live') orb.classList.add('is-live');
    const core = document.createElement('i');
    const count = document.createElement('b');
    count.textContent = total ? `${done}/${total}` : `${Math.round((this.progressOf(card) ?? 0) * 100)}%`;
    orb.append(core, count);

    const copy = document.createElement('div');
    copy.className = 'bzhm-agent-copy';
    const title = document.createElement('b');
    title.textContent = this.titleOf(card);
    const sub = document.createElement('span');
    sub.textContent = this.subOf(card) || t('进行中');
    copy.append(title, sub);

    wrap.append(orb, copy);
    return wrap;
  }

  /** 冲突警报：大警告 + 两个来源的差异，rows 继续承担文件列表。 */
  private alertHero(entry: SurfaceEntry): HTMLElement {
    const card = entry.card;
    const rows = this.rowsOf(card);
    const wrap = document.createElement('div');
    wrap.className = 'bzhm-scene-alert';
    const icon = document.createElement('span');
    icon.className = 'bzhm-alert-icon';
    setIcon(icon, 'alert-triangle');
    const copy = document.createElement('div');
    const title = document.createElement('b');
    title.textContent = rows.length ? `${rows.length} ${t('个冲突')}` : this.titleOf(card);
    const sub = document.createElement('span');
    sub.textContent = this.firstText(card) || this.subOf(card) || t('请先比对再合并');
    copy.append(title, sub);
    wrap.append(icon, copy);
    this.consume(card, 'text');
    return wrap;
  }

  /** 任务群岛：把仲裁结果里的所有卡收成一列可跳转的小岛。 */
  private queueHero(entry: SurfaceEntry): HTMLElement | null {
    const indexed = this.all().map((item, index) => ({ item, index }));
    const explicit = this.rowsOf(entry.card);
    const wrap = document.createElement('div');
    wrap.className = 'bzhm-scene-queue';

    // provider 可以直接给 rows 描述「群岛」；否则用当前所有 entry 自动生成。
    if (explicit.length >= 2) {
      const cap = this.queueCap(explicit.length);
      wrap.appendChild(cap);
      explicit.slice(0, 3).forEach((item) => {
        const match = indexed.find((x) => {
          if (x.item.key === entry.key) return false;
          const title = this.titleOf(x.item.card);
          return item.k === title || item.k.endsWith(`· ${title}`);
        });
        wrap.appendChild(this.queueRowButton({
          title: item.k,
          sub: item.meta || '',
          tail: item.v,
          state: item.state || 'idle',
          tint: match ? this.tintOf(match.item) : this.tintOf(entry),
          icon: (match?.item.provider.icon || entry.provider.icon || 'dot'),
          jump: match ? match.index : undefined,
          current: match?.index === this.offset,
        }));
      });
      wrap.appendChild(this.queueNote());
      return wrap;
    }

    const tasks = indexed.filter((x) => x.item.key !== entry.key);
    const list = tasks.length ? tasks : indexed;
    if (!list.length) return null;
    wrap.appendChild(this.queueCap(list.length));
    list.slice(0, 3).forEach(({ item, index }) => {
      wrap.appendChild(this.queueRowButton({
        title: this.queueTitle(item),
        sub: this.subOf(item.card) || this.statusLabel(item.card.status),
        tail: this.queueTail(item),
        state: item.card.status === 'live' ? 'active' : 'idle',
        tint: this.tintOf(item),
        icon: item.provider.icon || 'dot',
        jump: index,
        current: index === this.offset,
      }));
    });
    wrap.appendChild(this.queueNote());
    return wrap;
  }

  private queueCap(count: number): HTMLElement {
    const cap = document.createElement('div');
    cap.className = 'bzhm-queue-cap';
    const num = document.createElement('b');
    num.textContent = String(count);
    const label = document.createElement('span');
    label.textContent = t('个任务在岛上');
    cap.append(num, label);
    return cap;
  }

  private queueNote(): HTMLElement {
    const note = document.createElement('p');
    note.className = 'bzhm-queue-note';
    note.textContent = t('按重要度排序 · 切换不会打断当前任务');
    return note;
  }

  private queueRowButton(input: {
    title: string;
    sub: string;
    tail: string;
    state: RowItem['state'];
    tint: string;
    icon: string;
    jump?: number;
    current?: boolean;
  }): HTMLButtonElement {
    const row = document.createElement('button');
    row.type = 'button';
    row.className = 'bzhm-queue-row';
    if (input.state) row.dataset.state = input.state;
    if (input.current) row.classList.add('is-current');
    if (input.jump !== undefined) row.dataset.islandJump = String(input.jump);
    const glyph = document.createElement('span');
    glyph.className = 'bzhm-queue-glyph';
    glyph.style.color = input.state === 'done' ? '#7DD3A7' : input.state === 'warn' ? '#FF9B88' : input.tint;
    setIcon(glyph, input.state === 'done' ? 'check' : input.icon);
    const copy = document.createElement('span');
    copy.className = 'bzhm-queue-copy';
    const title = document.createElement('b');
    title.textContent = input.title;
    copy.appendChild(title);
    if (input.sub) {
      const sub = document.createElement('em');
      sub.textContent = input.sub;
      copy.appendChild(sub);
    }
    const tail = document.createElement('span');
    tail.className = 'bzhm-queue-tail';
    tail.textContent = input.tail;
    row.append(glyph, copy, tail);
    return row;
  }

  /** 队列里保留各自身份：场景前缀 + 卡片标题，避免三行都叫「任务」。 */
  private queueTitle(item: SurfaceEntry): string {
    const scene = this.sceneOf(item);
    const prefix: Partial<Record<IslandScene, string>> = {
      focus: t('专注'),
      rail: t('同步'),
      review: t('复习'),
      reader: t('阅读'),
      agent: t('Agent'),
      publish: t('发布'),
      metric: t('指标'),
      brief: t('长文'),
    };
    const title = this.titleOf(item.card);
    const lead = prefix[scene];
    return lead && !title.startsWith(lead) ? `${lead} · ${title}` : title;
  }

  private statusLabel(status: SurfaceCard['status']): string {
    if (status === 'live') return t('进行中');
    if (status === 'due') return t('待处理');
    if (status === 'done') return t('已完成');
    return t('状态');
  }

  private queueTail(entry: SurfaceEntry): string {
    const time = this.timerText(entry.card);
    if (time) return time;
    const progress = this.progressOf(entry.card);
    if (progress !== null) return `${Math.round(progress * 100)}%`;
    const row = this.rowsOf(entry.card)[0];
    if (row) return row.meta || row.v || '';
    return '';
  }

  /** 极简呼吸：收起只有 44px 的圆点，展开也只留一句话。 */
  private minimalHero(entry: SurfaceEntry): HTMLElement {
    const card = entry.card;
    const wrap = document.createElement('div');
    wrap.className = 'bzhm-scene-minimal';
    const orb = document.createElement('span');
    orb.className = 'bzhm-minimal-orb';
    const copy = document.createElement('div');
    const title = document.createElement('b');
    title.textContent = this.titleOf(card);
    const text = document.createElement('p');
    text.textContent = this.firstText(card) || this.subOf(card);
    copy.append(title, text);
    wrap.append(orb, copy);
    return wrap;
  }


  /**
   * 面板高度跟着卡片内容走：B1 的 368×280 是内容型卡的最小展开尺寸，
   * 场景规格可以把它收到 176（brief / minimal）、240（list），或抬到 300（agent）；
   * 九种块全上时最多长到屏幕七成高，正文在内部滚动。
   */
  private fitExpanded(): void {
    if (!this.expanded) return;
    const head = this.el.querySelector('.bzhm-island-head') as HTMLElement | null;
    if (!head) return;
    const bar = this.panelBar.hidden ? 0 : this.panelBar.offsetHeight + 13;
    const wanted = 26 + head.offsetHeight + bar + this.panelBody.scrollHeight + this.panelFoot.offsetHeight;
    const current = this.current();
    const scene = current ? this.sceneOf(current) : 'reader';
    const minH = sceneSpec(scene).minHeight;
    const max = Math.max(minH, Math.min(window.innerHeight - 96, 560));
    const height = Math.max(minH, Math.min(max, Math.round(wanted + 2)));
    if (Math.abs(height - this.el.clientHeight) > 1) this.setSize(EXPANDED_W, height);
  }

  private renderFoot(entry: SurfaceEntry): void {
    this.panelFoot.innerHTML = '';
    const card = entry.card;
    const actions = [...(card.actions ?? [])];
    /* controls 块里的动作合并进底栏，最多 4 个；多余的丢弃（协议限额） */
    for (const block of card.blocks) {
      if (block.type === 'controls') {
        for (const a of block.actions) {
          if (actions.length >= 4) break;
          if (!actions.some((x) => x.id === a.id)) actions.push(a);
        }
      }
    }
    for (const [index, action] of actions.slice(0, 4).entries()) {
      const btn = document.createElement('button');
      btn.type = 'button';
      const scene = this.sceneOf(entry);
      const autoPrimary = index === 0 && action.style !== 'danger' && scene !== 'review';
      const primary = action.style === 'primary' || autoPrimary;
      btn.className = `bzhm-island-btn${primary ? ' is-primary' : ''}${action.style === 'danger' ? ' is-danger' : ''}`;
      btn.dataset.islandAction = action.id;
      if (action.icon) {
        const ic = document.createElement('span');
        ic.className = 'bzhm-island-btn-ic';
        setIcon(ic, action.icon);
        btn.appendChild(ic);
      }
      const label = document.createElement('span');
      label.textContent = this.confirmId === action.id ? (action.confirm || t('再点一次确认')) : action.label;
      btn.appendChild(label);
      if (this.busy === action.id) {
        btn.classList.add('is-busy');
        btn.disabled = true;
      }
      this.panelFoot.appendChild(btn);
    }

    if (this.all().length > 1 && this.sceneOf(entry) !== 'queue') {
      const next = document.createElement('button');
      next.type = 'button';
      next.className = 'bzhm-island-btn is-ghost';
      next.dataset.islandNext = '1';
      const ic = document.createElement('span');
      ic.className = 'bzhm-island-btn-ic';
      setIcon(ic, 'chevrons-right');
      next.append(ic, document.createTextNode(t('下一张')));
      next.addEventListener('click', (ev) => { ev.stopPropagation(); this.cycle(); });
      this.panelFoot.appendChild(next);
    }
  }

  /** 从当前卡里找动作：事件代理用，按钮被重画也不影响命中 */
  private actionOf(entry: SurfaceEntry, id: string): SurfaceAction | null {
    const card = entry.card;
    const direct = (card.actions ?? []).find((a) => a.id === id);
    if (direct) return direct;
    for (const block of card.blocks) {
      if (block.type !== 'controls') continue;
      const found = block.actions.find((a) => a.id === id);
      if (found) return found;
    }
    return null;
  }

  private async runAction(entry: SurfaceEntry, action: SurfaceAction): Promise<void> {
    if (this.busy) return;
    if (action.confirm && this.confirmId !== action.id) {
      this.confirmId = action.id;
      if (this.confirmTimer) window.clearTimeout(this.confirmTimer);
      this.confirmTimer = window.setTimeout(() => {
        this.confirmId = '';
        this.renderPanel(entry);
      }, 3200);
      this.renderPanel(entry);
      return;
    }
    this.confirmId = '';
    this.busy = action.id;
    this.renderPanel(entry);
    const result = await this.opts.onAction(entry, action);
    this.busy = '';
    this.feedback = result.ok
      ? { text: result.message || t('已处理'), tone: 'ok' }
      : { text: result.message || t('没成功，再试一次'), tone: 'err' };
    if (this.expanded && this.current()?.key === entry.key) this.renderPanel(entry);
    this.clearFeedbackTimer();
    this.feedbackTimer = window.setTimeout(() => {
      this.feedback = null;
      const current = this.current();
      if (this.expanded && current?.key === entry.key) this.renderPanel(current);
    }, 2600);
  }

  private feedbackNode(): HTMLElement {
    const row = document.createElement('div');
    row.className = `bzhm-island-feedback is-${this.feedback?.tone || 'info'}`;
    const ic = document.createElement('span');
    setIcon(ic, this.feedback?.tone === 'err' ? 'alert-circle' : 'check-circle');
    row.append(ic, document.createTextNode(this.feedback?.text || ''));
    return row;
  }

  /* ---------------- blocks ---------------- */

  private blockNode(block: SurfaceBlock, card: SurfaceCard, entry: SurfaceEntry): HTMLElement | null {
    if (block.type === 'title') return null; // 标题在头部，正文不再重复
    if (block.type === 'form') return this.formNode(block, entry);
    const row = document.createElement('div');
    row.className = `bzhm-island-block is-${block.type}`;
    switch (block.type) {
      case 'progress': {
        const head = document.createElement('div');
        head.className = 'bzhm-island-progress-head';
        const label = document.createElement('span');
        label.textContent = block.label || t('进度');
        const pct = document.createElement('b');
        pct.textContent = `${Math.round(block.value * 100)}%`;
        head.append(label, pct);
        const track = document.createElement('div');
        track.className = 'bzhm-island-track';
        if (block.indeterminate) track.classList.add('is-indeterminate');
        const fill = document.createElement('i');
        fill.style.width = block.indeterminate ? '38%' : `${Math.round(block.value * 100)}%`;
        fill.style.background = this.tintOf(entry);
        track.appendChild(fill);
        row.append(head, track);
        return row;
      }
      case 'timer': {
        const label = document.createElement('span');
        label.className = 'bzhm-island-timer-label';
        label.textContent = block.label || (block.mode === 'up' ? t('本次') : t('剩余'));
        const value = document.createElement('b');
        value.className = 'bzhm-island-timer-val';
        value.dataset.timer = block.mode;
        if (block.since) value.dataset.since = String(block.since);
        value.dataset.base = String(block.seconds ?? 0);
        value.dataset.running = block.running === false ? '0' : '1';
        value.textContent = this.timerValue(value);
        row.append(label, value);
        row.classList.add('is-big');
        return row;
      }
      case 'rows': {
        for (const item of block.items) {
          const line = document.createElement('div');
          line.className = 'bzhm-island-row';
          if (item.state) line.dataset.state = item.state;
          const sq = this.rowIcon(entry, item.state);
          sq.classList.add('bzhm-island-row-ic');
          const main = document.createElement('span');
          main.className = 'bzhm-island-row-main';
          const k = document.createElement('b');
          k.textContent = item.k;
          const v = document.createElement('span');
          v.textContent = item.v;
          if (item.mono) v.classList.add('is-mono');
          main.append(k, v);
          line.append(sq, main);
          if (item.meta) {
            const tm = document.createElement('span');
            tm.className = 'bzhm-island-row-time';
            tm.textContent = item.meta;
            line.appendChild(tm);
          }
          row.appendChild(line);
        }
        return row;
      }
      case 'series': {
        const max = Math.max(1, ...block.values);
        const bars = document.createElement('div');
        bars.className = 'bzhm-island-bars';
        for (const value of block.values) {
          const bar = document.createElement('i');
          bar.style.height = `${Math.max(8, Math.round((value / max) * 100))}%`;
          bar.style.background = this.tintOf(entry);
          bars.appendChild(bar);
        }
        const meta = document.createElement('div');
        meta.className = 'bzhm-island-series-meta';
        if (block.label) {
          const l = document.createElement('span');
          l.textContent = block.label;
          meta.appendChild(l);
        }
        if (block.caption) {
          const c = document.createElement('b');
          c.textContent = block.caption;
          meta.appendChild(c);
        }
        row.append(bars, meta);
        return row;
      }
      case 'badge': {
        const pill = document.createElement('span');
        pill.className = `bzhm-island-pill is-${block.tone || 'info'}`;
        pill.textContent = block.text;
        row.appendChild(pill);
        return row;
      }
      case 'controls':
        return null;
      case 'text': {
        const p = document.createElement('p');
        p.textContent = block.text;
        if (block.dim) p.classList.add('is-dim');
        row.appendChild(p);
        return row;
      }
      default:
        return null;
    }
  }

  private formNode(block: Extract<SurfaceBlock, { type: 'form' }>, entry: SurfaceEntry): HTMLElement {
    const form = document.createElement('form');
    form.className = 'bzhm-island-block is-form';
    const inputs: HTMLInputElement[] = [];
    for (const field of block.fields) {
      const label = document.createElement('label');
      const span = document.createElement('span');
      span.textContent = field.label;
      const input = field.multiline
        ? document.createElement('textarea')
        : document.createElement('input');
      if (input instanceof HTMLInputElement) input.type = 'text';
      input.value = field.value ?? '';
      if (field.placeholder) input.placeholder = field.placeholder;
      inputs.push(input as HTMLInputElement);
      label.append(span, input);
      form.appendChild(label);
    }
    const submit = document.createElement('button');
    submit.type = 'submit';
    submit.className = 'bzhm-island-btn is-primary';
    submit.dataset.islandSubmit = '1';
    submit.textContent = block.submit.label;
    form.appendChild(submit);
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      e.stopPropagation();
      const values: Record<string, string> = {};
      block.fields.forEach((field, i) => { values[field.id] = inputs[i]?.value ?? ''; });
      void this.runActionWith(entry, block.submit, values);
    });
    return form;
  }

  private async runActionWith(entry: SurfaceEntry, action: SurfaceAction, payload: unknown): Promise<void> {
    if (this.busy) return;
    this.busy = action.id;
    const result = await this.opts.onAction(entry, action, payload);
    this.busy = '';
    this.feedback = result.ok
      ? { text: result.message || t('已处理'), tone: 'ok' }
      : { text: result.message || t('没成功，再试一次'), tone: 'err' };
    if (this.expanded && this.current()?.key === entry.key) this.renderPanel(entry);
    this.clearFeedbackTimer();
    this.feedbackTimer = window.setTimeout(() => {
      this.feedback = null;
      const current = this.current();
      if (this.expanded && current?.key === entry.key) this.renderPanel(current);
    }, 2600);
  }

  /* ---------------- 状态 ---------------- */

  private expand(byUser: boolean): void {
    if (!this.result.active) {
      this.openIdle();
      return;
    }
    this.expanded = true;
    this.pinned = byUser;
    this.el.classList.add('is-expanded');
    this.el.setAttribute('aria-expanded', 'true');
    this.setSize(EXPANDED_W, sceneSpec(this.sceneOf(this.result.active)).minHeight);
    this.renderPanel(this.result.active);
    if (byUser) this.opts.onInteract();
    if (!byUser) this.armDwell();
    else this.clearDwell();
  }

  collapse(interactive: boolean): void {
    if (this.idleOpen) {
      this.closeIdle(interactive);
      return;
    }
    if (!this.expanded) return;
    this.expanded = false;
    this.pinned = false;
    this.confirmId = '';
    this.feedback = null;
    this.clearDwell();
    this.el.classList.remove('is-expanded');
    this.el.setAttribute('aria-expanded', 'false');
    this.setSize(this.result.active ? this.collapsedWidth(this.result.active) : COLLAPSED_IDLE, 40);
    if (interactive) this.opts.onCollapse();
  }

  private collapsedWidth(entry: SurfaceEntry): number {
    return sceneSpec(this.sceneOf(entry)).compactWidth;
  }

  private cycle(): void {
    const all = this.all();
    if (all.length < 2) return;
    this.jumpTo((this.offset + 1) % all.length);
  }

  /** 队列行和底栏「下一张」共用：把视线移到指定卡，展开状态保留 */
  private jumpTo(index: number): void {
    const all = this.all();
    const next = all[index];
    if (!next) return;
    this.offset = index;
    this.lastActiveKey = next.key;
    this.renderCapsule(next);
    this.renderPanel(next);
    this.opts.onShown(next);
    this.opts.onInteract();
    if (this.expanded) {
      this.fitExpanded();
      this.armDwell();
    }
  }

  private setSize(width: number, height: number): void {
    this.el.style.width = `${width}px`;
    this.el.style.height = `${height}px`;
  }

  private armDwell(): void {
    this.clearDwell();
    const entry = this.current();
    if (!entry) return;
    const ms = dwellFor(entry, this.opts.dwellMsFor?.(entry.provider.id) ?? this.opts.dwellMs());
    if (!ms) return;
    this.dwellTimer = window.setTimeout(() => {
      if (!this.pinned) this.collapse(false);
    }, ms);
  }

  private clearDwell(): void {
    if (this.dwellTimer) {
      window.clearTimeout(this.dwellTimer);
      this.dwellTimer = 0;
    }
  }

  private clearFeedback(): void {
    this.clearFeedbackTimer();
    this.feedback = null;
  }

  private clearFeedbackTimer(): void {
    if (this.feedbackTimer) {
      window.clearTimeout(this.feedbackTimer);
      this.feedbackTimer = 0;
    }
  }

  private tick(): void {
    const clock = this.el.querySelector('[data-clock]') as HTMLElement | null;
    if (clock) {
      const d = new Date(this.now());
      clock.textContent = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
    }
    for (const node of Array.from(this.el.querySelectorAll<HTMLElement>('[data-timer]'))) {
      node.textContent = this.timerValue(node);
    }
  }

  private timerValue(node: HTMLElement): string {
    const mode = node.dataset.timer;
    const base = Number(node.dataset.base || 0);
    const since = Number(node.dataset.since || 0);
    const running = node.dataset.running !== '0';
    let seconds = base;
    if (running && since) seconds += Math.max(0, (this.now() - since) / 1000);
    if (mode === 'down') seconds = Math.max(0, base - (running && since ? (this.now() - since) / 1000 : 0));
    return formatDuration(seconds);
  }

  private progressOf(card: SurfaceCard): number | null {
    for (const block of card.blocks) {
      if (block.type === 'progress' && !block.indeterminate) {
        return Math.max(0, Math.min(1, block.value));
      }
    }
    return null;
  }

  private timerText(card: SurfaceCard): string {
    for (const block of card.blocks) {
      if (block.type !== 'timer') continue;
      let seconds = block.seconds ?? 0;
      if (block.running !== false && block.since) seconds += Math.max(0, (this.now() - block.since) / 1000);
      return formatDuration(seconds);
    }
    return '';
  }

  private titleOf(card: SurfaceCard): string {
    for (const block of card.blocks) {
      if (block.type === 'title') return block.text;
    }
    return t('状态');
  }

  /**
   * 头部标题：多数场景用 provider 的 title；少数场景的 hero 本身就在讲这件事，
   * 头部换成场景名，避免「大标题 + 小标题」重复同一句话。
   */
  private headTitleOf(entry: SurfaceEntry, scene: IslandScene): string {
    if (scene === 'split') return t('双栏专注');
    if (scene === 'agenda') return t('今日日程');
    if (scene === 'agent') return t('Agent 进度');
    if (scene === 'minimal') return t('极简呼吸');
    return this.titleOf(entry.card);
  }

  private subOf(card: SurfaceCard): string {
    for (const block of card.blocks) {
      if (block.type === 'title' && block.sub) return block.sub;
    }
    for (const block of card.blocks) {
      if (block.type === 'badge') return block.text;
    }
    return '';
  }

  private tintOf(entry: SurfaceEntry): string {
    return entry.card.accent || entry.provider.accent || '#C9A46B';
  }
}

export function formatDuration(input: number): string {
  const total = Math.max(0, Math.round(input));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}
