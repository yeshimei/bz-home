/* ============================================================
 * BSP v1 · 灵动岛视图（B1 色彩胶囊）
 *
 * 只做三件事：把仲裁结果画出来、把用户动作交回去、把动效演完。
 * 不读插件数据、不判断优先级、不直接执行命令——这些都在 host / registry。
 *
 * 视觉对齐 design/island-prototype.html 的 B1：
 *   收起 208×40（有卡时 244×40），展开 368×300；
 *   头部按域色染色，正文是纸感底；亮暗两套令牌都在 island.css。
 * ============================================================ */

import { setIcon } from 'obsidian';
import { t } from '../i18n';
import { badgeCount, dwellFor, type ArbiterResult } from './arbiter';
import type { SurfaceEntry } from './registry';
import type { SurfaceAction, SurfaceBlock, SurfaceCard } from './protocol';

export type IslandStyle = 'capsule' | 'paper' | 'minimal';

export interface IslandViewOptions {
  /** 静默脸文案：由宿主给（今天几个域有动静） */
  idleText: () => { text: string; hot: number };
  /** 点静默脸：打开完整入口面板 */
  onActivate: () => void;
  /** 点卡里的「入口面板」 */
  onOpenPanel: () => void;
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
  /** 卡的轮换由 host 记（同一张卡别每次都从第一张开始） */
  onShown: (entry: SurfaceEntry) => void;
  now?: () => number;
}

interface Feedback {
  text: string;
  tone: 'ok' | 'err' | 'info';
}

const COLLAPSED_IDLE = 208;
const COLLAPSED_CARD = 244;
const EXPANDED_W = 368;
const EXPANDED_H = 300;

export class IslandView {
  readonly el: HTMLElement;
  private opts: IslandViewOptions;
  private now: () => number;
  private result: ArbiterResult = { active: null, queue: [], count: 0, masked: false };
  private offset = 0;
  private expanded = false;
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
  private knownKeys = new Set<string>();
  private outside: ((e: PointerEvent) => void) | null = null;
  private esc: ((e: KeyboardEvent) => void) | null = null;

  /* 骨架里的常驻节点：切卡只换内容，不重建整棵树（动效才连得上） */
  private capsule!: HTMLElement;
  private idleFace!: HTMLElement;
  private cardFace!: HTMLElement;
  private panel!: HTMLElement;
  private panelHead!: HTMLElement;
  private panelBody!: HTMLElement;
  private panelFoot!: HTMLElement;
  private liveDot!: HTMLElement;

  constructor(opts: IslandViewOptions) {
    this.opts = opts;
    this.now = opts.now ?? (() => Date.now());
    this.el = document.createElement('div');
    this.el.className = 'bzhm-island bz-home-pop-trigger';
    this.el.setAttribute('role', 'button');
    this.el.setAttribute('tabindex', '0');
    this.el.setAttribute('aria-label', t('入口'));
    this.el.setAttribute('aria-expanded', 'false');
    this.build();
    this.bind();
  }

  /* ---------------- 骨架 ---------------- */

  private build(): void {
    this.el.innerHTML = `
      <div class="bzhm-island-capsule" aria-hidden="true">
        <div class="bzhm-island-idle">
          <span class="bzhm-island-dots"><i></i><i></i><i></i></span>
          <span class="bzhm-island-clock" data-clock>--:--</span>
          <span class="bzhm-island-div"></span>
          <span class="bzhm-island-sub" data-idle-sub></span>
        </div>
        <div class="bzhm-island-cardline">
          <span class="bzhm-island-dot" data-card-dot></span>
          <span class="bzhm-island-now" data-card-now></span>
          <span class="bzhm-island-timer" data-card-timer></span>
          <span class="bzhm-island-more" data-card-more></span>
        </div>
      </div>
      <div class="bzhm-island-panel" aria-hidden="true">
        <div class="bzhm-island-head">
          <span class="bzhm-island-glyph" data-head-glyph></span>
          <span class="bzhm-island-headtxt"><b data-head-title></b><span data-head-sub></span></span>
          <span class="bzhm-island-live" data-head-live><i></i><span data-head-live-text></span></span>
          <button type="button" class="bzhm-island-x" data-island-close aria-label="${t('收起')}"></button>
        </div>
        <div class="bzhm-island-body" data-island-body></div>
        <div class="bzhm-island-foot" data-island-foot></div>
      </div>`;

    this.capsule = this.el.querySelector('.bzhm-island-capsule') as HTMLElement;
    this.idleFace = this.el.querySelector('.bzhm-island-idle') as HTMLElement;
    this.cardFace = this.el.querySelector('.bzhm-island-cardline') as HTMLElement;
    this.panel = this.el.querySelector('.bzhm-island-panel') as HTMLElement;
    this.panelHead = this.el.querySelector('.bzhm-island-head') as HTMLElement;
    this.panelBody = this.el.querySelector('[data-island-body]') as HTMLElement;
    this.panelFoot = this.el.querySelector('[data-island-foot]') as HTMLElement;
    this.liveDot = this.el.querySelector('[data-head-live] i') as HTMLElement;
    const close = this.el.querySelector('[data-island-close]') as HTMLElement;
    setIcon(close, 'minus');
    this.el.style.width = `${COLLAPSED_IDLE}px`;
  }

  private bind(): void {
    this.el.addEventListener('click', (ev) => {
      const target = ev.target as Element | null;
      if (target?.closest('[data-island-action]')) return;
      if (target?.closest('[data-island-close]')) {
        ev.stopPropagation();
        this.collapse(true);
        return;
      }
      if (target?.closest('[data-island-open]')) {
        ev.stopPropagation();
        this.opts.onOpenPanel();
        return;
      }
      if (target?.closest('[data-island-next]')) {
        ev.stopPropagation();
        this.cycle();
        return;
      }
      if (target?.closest('[data-island-submit]')) return;
      /* 点在输入框 / 按钮里不算「点岛」 */
      if (target?.closest('input, textarea, button')) return;
      ev.stopPropagation();
      if (!this.result.active) {
        this.opts.onActivate();
        return;
      }
      if (this.expanded) this.collapse(true);
      else this.expand(true);
    });

    this.el.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        if (!this.result.active) this.opts.onActivate();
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
      if (e.key !== 'Escape' || !this.expanded) return;
      e.preventDefault();
      e.stopPropagation();
      this.collapse(true);
    };
    document.addEventListener('keydown', this.esc, true);

    this.outside = (e: PointerEvent): void => {
      if (!this.expanded) return;
      const target = e.target as Element | null;
      if (target && this.el.contains(target)) return;
      if (target?.closest('.bzhm-fmenu, .bzhm-mdl-layer')) return;
      this.collapse(false);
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
    this.result = result;
    /* 有新卡到达：把视线拉回第一张，别让用户刚翻到的旧卡挡住新卡 */
    const incoming = [result.active, ...result.queue]
      .filter((e): e is SurfaceEntry => !!e)
      .map((e) => e.key);
    const hasNew = incoming.some((key) => !this.knownKeys.has(key));
    this.knownKeys = new Set(incoming);
    if (hasNew) this.offset = 0;
    this.offset = Math.min(this.offset, Math.max(0, result.count - 1));
    const entry = this.current();
    const key = entry?.key ?? '';
    this.lastActiveKey = key;
    const isNew = key !== prevKey;

    this.el.dataset.style = this.opts.style();
    this.el.classList.toggle('is-idle', !entry);
    this.el.classList.toggle('is-card', !!entry);
    this.el.classList.toggle('is-masked', result.masked);

    if (!entry) {
      this.renderIdle();
      this.setSize(COLLAPSED_IDLE, 40);
      if (this.expanded) this.collapse(false);
      return;
    }

    this.renderCapsule(entry);
    this.renderPanel(entry);
    if (this.expanded) {
      this.setSize(EXPANDED_W, EXPANDED_H);
    } else {
      this.setSize(COLLAPSED_CARD, 40);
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
    if (this.opts.motion() === 'off') return true;
    if (entry.card.status === 'ambient') return false;
    if (entry.card.status === 'done' && this.now() - entry.card.since > 60_000) return false;
    return true;
  }

  private renderIdle(): void {
    const { text } = this.opts.idleText();
    const sub = this.el.querySelector('[data-idle-sub]') as HTMLElement;
    sub.textContent = text;
    this.el.classList.remove('is-masked');
  }

  private renderCapsule(entry: SurfaceEntry): void {
    const card = entry.card;
    const dot = this.el.querySelector('[data-card-dot]') as HTMLElement;
    const now = this.el.querySelector('[data-card-now]') as HTMLElement;
    const timer = this.el.querySelector('[data-card-timer]') as HTMLElement;
    const more = this.el.querySelector('[data-card-more]') as HTMLElement;
    const tint = this.tintOf(entry);

    this.el.style.setProperty('--tint', tint);
    this.el.style.setProperty('--tint-ink', tint);
    dot.style.background = tint;
    dot.classList.toggle('is-live', card.status === 'live');

    const title = this.titleOf(card);
    now.textContent = this.result.masked ? t('内容已隐藏') : title;
    timer.textContent = this.timerText(card);
    timer.hidden = !timer.textContent;
    const moreCount = badgeCount(this.result);
    more.textContent = moreCount > 0 ? `+${moreCount}` : '';
    more.hidden = moreCount <= 0;
  }

  private renderPanel(entry: SurfaceEntry): void {
    const card = entry.card;
    const tint = this.tintOf(entry);
    this.el.style.setProperty('--tint', tint);
    this.panelHead.style.setProperty('--tint', tint);

    const glyph = this.el.querySelector('[data-head-glyph]') as HTMLElement;
    glyph.innerHTML = '';
    const icon = document.createElement('span');
    icon.className = 'bzhm-island-glyph-ic';
    setIcon(icon, entry.provider.icon || 'sparkles');
    glyph.appendChild(icon);
    glyph.style.color = tint;
    glyph.style.background = `color-mix(in srgb, ${tint} 16%, transparent)`;

    const title = this.el.querySelector('[data-head-title]') as HTMLElement;
    const sub = this.el.querySelector('[data-head-sub]') as HTMLElement;
    const headTitle = this.titleOf(card);
    title.textContent = this.result.masked ? t('内容已隐藏') : headTitle;
    sub.textContent = this.result.masked
      ? entry.provider.name
      : this.subOf(card);
    sub.hidden = !sub.textContent;

    const live = this.el.querySelector('[data-head-live]') as HTMLElement;
    const liveText = this.el.querySelector('[data-head-live-text]') as HTMLElement;
    const liveLabel = this.timerText(card);
    live.hidden = !liveLabel && card.status !== 'live';
    liveText.textContent = liveLabel || t('进行中');
    this.liveDot.style.background = card.status === 'live' ? tint : 'currentColor';

    this.panelBody.innerHTML = '';
    if (this.result.masked) {
      const lock = document.createElement('div');
      lock.className = 'bzhm-island-lock';
      const ic = document.createElement('span');
      setIcon(ic, 'eye-off');
      lock.append(ic, document.createTextNode(t('窗口失焦，内容先收起来')));
      this.panelBody.appendChild(lock);
    } else {
      for (const block of card.blocks) {
        const node = this.blockNode(block, card, entry);
        if (node) this.panelBody.appendChild(node);
      }
    }
    if (this.feedback) this.panelBody.appendChild(this.feedbackNode());

    this.renderFoot(entry);
    this.el.setAttribute('aria-expanded', this.expanded ? 'true' : 'false');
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
    for (const action of actions.slice(0, 4)) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `bzhm-island-btn${action.style === 'primary' ? ' is-primary' : ''}${action.style === 'danger' ? ' is-danger' : ''}`;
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
      btn.addEventListener('click', (ev) => {
        ev.stopPropagation();
        void this.runAction(entry, action);
      });
      this.panelFoot.appendChild(btn);
    }

    if (this.all().length > 1) {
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

    const open = document.createElement('button');
    open.type = 'button';
    open.className = 'bzhm-island-open';
    open.dataset.islandOpen = '1';
    open.append(document.createTextNode(t('入口面板')));
    const arrow = document.createElement('span');
    setIcon(arrow, 'arrow-up-right');
    open.appendChild(arrow);
    open.addEventListener('click', (ev) => { ev.stopPropagation(); this.opts.onOpenPanel(); });
    this.panelFoot.appendChild(open);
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
    if (this.expanded) this.renderPanel(entry);
    this.clearFeedbackTimer();
    this.feedbackTimer = window.setTimeout(() => {
      this.feedback = null;
      if (this.expanded) this.renderPanel(entry);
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
          const k = document.createElement('span');
          k.textContent = item.k;
          const v = document.createElement('b');
          v.textContent = item.v;
          if (item.mono) v.classList.add('is-mono');
          line.append(k, v);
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
      const input = block.fields.length > 1 && field.multiline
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
    if (this.expanded) this.renderPanel(entry);
    this.clearFeedbackTimer();
    this.feedbackTimer = window.setTimeout(() => {
      this.feedback = null;
      if (this.expanded) this.renderPanel(entry);
    }, 2600);
  }

  /* ---------------- 状态 ---------------- */

  private expand(byUser: boolean): void {
    if (!this.result.active) {
      this.opts.onActivate();
      return;
    }
    this.expanded = true;
    this.pinned = byUser;
    this.el.classList.add('is-expanded');
    this.el.setAttribute('aria-expanded', 'true');
    this.setSize(EXPANDED_W, EXPANDED_H);
    this.renderPanel(this.result.active);
    if (byUser) this.opts.onInteract();
    if (!byUser) this.armDwell();
    else this.clearDwell();
  }

  collapse(interactive: boolean): void {
    if (!this.expanded) return;
    this.expanded = false;
    this.pinned = false;
    this.confirmId = '';
    this.feedback = null;
    this.clearDwell();
    this.el.classList.remove('is-expanded');
    this.el.setAttribute('aria-expanded', 'false');
    this.setSize(this.result.active ? COLLAPSED_CARD : COLLAPSED_IDLE, 40);
    if (interactive) this.opts.onCollapse();
  }

  private cycle(): void {
    const all = this.all();
    if (all.length < 2) return;
    this.offset = (this.offset + 1) % all.length;
    const entry = this.current();
    if (!entry) return;
    this.lastActiveKey = entry.key;
    this.renderCapsule(entry);
    this.renderPanel(entry);
    this.opts.onShown(entry);
    this.opts.onInteract();
    if (this.expanded) this.armDwell();
  }

  private setSize(width: number, height: number): void {
    this.el.style.width = `${width}px`;
    this.el.style.height = `${height}px`;
  }

  private armDwell(): void {
    this.clearDwell();
    const entry = this.current();
    if (!entry) return;
    const ms = dwellFor(entry, this.opts.dwellMs());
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
    return entry.card.accent || entry.provider.accent || '#8a6a3a';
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
