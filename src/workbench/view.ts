/* ============================================================
 * bz home · 工作台 · 网格视图
 *
 * 职责：栅格卡片、拖拽排序 / 缩放 / 增删复制、放大查看、组件库画廊、
 * 数据订阅重挂。不碰持久化：所有改动经 bridge.onChange 交回宿主。
 * 类名一律 bzhm- 前缀；弹层 z-index 高于面板与宿主。
 * ============================================================ */
import type {
  WidgetContext,
  WorkbenchConfig,
  WorkbenchData,
  WorkbenchItem,
  WorkbenchWidgetDef,
} from './types';
import {
  addItem,
  duplicateItem,
  effCols,
  effSpan,
  growItem,
  MAX_ITEMS,
  moveItem,
  removeItem,
  resizeItem,
} from './model';
import { DOMAIN_LABEL, KNOWN_WIDGET_IDS, galleryWidgets, widgetDef } from './registry';
import type { WorkbenchService } from './service';
import { setHtml } from '../ui/dom';

export interface WorkbenchBridge {
  /** 当前归一化后的副本工作台配置 */
  config(): WorkbenchConfig;
  service: WorkbenchService;
  onChange(next: WorkbenchConfig): void;
  /** 打开本副本的工作台设置页（可选） */
  openSettings?(): void;
  /** 打开组件库画廊（可选） */
  openPicker?(): void;
}

interface MountedWidget {
  iid: string;
  card: HTMLElement;
  bd: HTMLElement;
  def: WorkbenchWidgetDef;
  timers: number[];
  cleanups: Array<() => void>;
  ctx?: WidgetContext;
}

const ROW_H = 76;
const GAP = 12;

function escapeHtml(s: string | number | boolean): string {
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export class WorkbenchView {
  private host: HTMLElement;
  private bridge: WorkbenchBridge;
  private cfg: WorkbenchConfig;
  private data: WorkbenchData;

  private root: HTMLElement | null = null;
  private scroll: HTMLElement | null = null;
  private grid: HTMLElement | null = null;
  private mounted = new Map<string, MountedWidget>();
  private unsub: (() => void) | null = null;
  private ro: ResizeObserver | null = null;
  private colCache = 12;
  private disposed = false;

  private pickerLayer: HTMLElement | null = null;
  private pickerQuery = '';
  private pickerDomain = 'all';

  private expandLayer: HTMLElement | null = null;
  private expandCleanups: Array<() => void> = [];
  private expandTimers: number[] = [];

  private onDocKeyBound = (e: KeyboardEvent): void => this.onDocKey(e);

  constructor(host: HTMLElement, bridge: WorkbenchBridge) {
    this.host = host;
    this.bridge = bridge;
    this.cfg = bridge.config();
    this.data = bridge.service.snapshot();
    this.build();
  }

  /* ---------------- 构建 ---------------- */

  private build(): void {
    const root = createDiv({ cls: 'bzhm-wb' });
    const scroll = createDiv({ cls: 'bzhm-wb-scroll' });
    const grid = createDiv({ cls: 'bzhm-wb-grid' });
    scroll.appendChild(grid);
    root.appendChild(scroll);
    this.host.appendChild(root);
    this.root = root;
    this.scroll = scroll;
    this.grid = grid;

    root.addEventListener('click', (e) => this.onClick(e));
    root.addEventListener('keydown', (e) => this.onCardKey(e));
    root.addEventListener('dragstart', (e) => this.onDragStart(e));
    root.addEventListener('dragover', (e) => this.onDragOver(e));
    root.addEventListener('drop', (e) => this.onDrop(e));
    root.addEventListener('dragend', (e) => this.onDragEnd(e));
    root.addEventListener('pointerdown', (e) => this.onResizeStart(e));

    this.unsub = this.bridge.service.subscribe((data) => {
      this.data = data;
      this.remountAll();
    });

    if (typeof ResizeObserver !== 'undefined') {
      this.ro = new ResizeObserver(() => this.layoutGrid());
      this.ro.observe(grid);
    }
    this.render();
  }

  /** 外部配置变化（onChange 回写后 / 宿主重画）：整份替换并重挂卡片 */
  setConfig(next: WorkbenchConfig): void {
    this.cfg = next;
    this.render();
    this.remountAll();
  }

  destroy(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.closePicker();
    this.closeExpand();
    this.ro?.disconnect();
    this.ro = null;
    this.unsub?.();
    this.unsub = null;
    this.cleanupMounted();
    this.host.replaceChildren();
    this.root = null;
    this.scroll = null;
    this.grid = null;
  }

  /* ---------------- 渲染 ---------------- */

  private render(): void {
    const grid = this.grid;
    if (!grid) return;
    this.cleanupMounted();
    const items = this.cfg.items;
    if (!items.length) {
      setHtml(grid, `
        <div class="bzhm-wb-empty">
          <div class="bzhm-wb-empty-t">${escapeHtml('工作台是空的')}</div>
          <button type="button" class="bzhm-wb-btn bzhm-wb-btn--primary" data-pick-open>${escapeHtml('添加组件')}</button>
        </div>`);
      this.layoutGrid();
      return;
    }
    const frag = createFragment();
    for (const item of items) {
      const def = widgetDef(item.id);
      if (!def) continue;
      frag.appendChild(this.buildCard(item, def));
    }
    grid.replaceChildren(frag);
    this.layoutGrid();
    this.remountAll();
  }

  private buildCard(item: WorkbenchItem, def: WorkbenchWidgetDef): HTMLElement {
    const card = createDiv({ cls: 'bzhm-wb-card' });
    card.dataset.iid = item.iid;
    card.dataset.id = item.id;
    card.dataset.domain = def.domain;
    card.draggable = true;
    card.style.gridRow = `span ${item.h}`;
    setHtml(card, `
      <div class="bzhm-wb-hd">
        <span class="bzhm-wb-dot"></span>
        <span class="bzhm-wb-name">${escapeHtml(def.name)}</span>
        <div class="bzhm-wb-acts">
          <button type="button" class="bzhm-wb-act" data-act="shrink" title="缩小" aria-label="缩小">−</button>
          <button type="button" class="bzhm-wb-act" data-act="expand" title="放大查看" aria-label="放大查看">⤢</button>
          <button type="button" class="bzhm-wb-act" data-act="grow" title="放大" aria-label="放大">＋</button>
          <button type="button" class="bzhm-wb-act" data-act="duplicate" title="复制" aria-label="复制">⧉</button>
          <button type="button" class="bzhm-wb-act" data-act="remove" title="移除" aria-label="移除">×</button>
        </div>
      </div>
      <div class="bzhm-wb-bd"></div>
      <div class="bzhm-wb-rs" title="拖拽缩放" aria-label="拖拽缩放"></div>
      <div class="bzhm-wb-badge">${item.w} × ${item.h}</div>`);
    return card;
  }

  private layoutGrid(): void {
    const grid = this.grid;
    if (!grid) return;
    const width = grid.clientWidth || 0;
    const cols = effCols(width);
    this.colCache = cols;
    grid.style.setProperty('--cols', String(cols));
    grid.dataset.cols = String(cols);
    if (cols <= 8) grid.dataset.tight = '1';
    else delete grid.dataset.tight;
    const items = this.cfg.items;
    for (const card of Array.from(grid.querySelectorAll<HTMLElement>('.bzhm-wb-card'))) {
      const iid = card.dataset.iid;
      const item = items.find((x) => x.iid === iid);
      if (!item) continue;
      const span = effSpan(item.w, cols);
      card.style.gridColumn = `span ${span}`;
      card.dataset.span = String(span);
      card.style.gridRow = `span ${item.h}`;
      const badge = card.querySelector('.bzhm-wb-badge');
      if (badge) badge.textContent = `${item.w} × ${item.h}`;
    }
  }

  /* ---------------- 组件挂载 ---------------- */

  private remountAll(): void {
    const grid = this.grid;
    if (!grid) return;
    this.cleanupMounted();
    for (const card of Array.from(grid.querySelectorAll<HTMLElement>('.bzhm-wb-card'))) {
      const item = this.cfg.items.find((x) => x.iid === card.dataset.iid);
      const def = item ? widgetDef(item.id) : undefined;
      if (!item || !def) continue;
      this.mountWidget(card, item, def);
    }
  }

  private mountWidget(card: HTMLElement, item: WorkbenchItem, def: WorkbenchWidgetDef): void {
    const bd = card.querySelector<HTMLElement>('.bzhm-wb-bd');
    if (!bd) return;
    const mounted: MountedWidget = { iid: item.iid, card, bd, def, timers: [], cleanups: [] };
    const ctx: WidgetContext = {
      el: bd,
      card,
      item,
      def,
      data: this.data,
      svc: this.bridge.service,
      esc: escapeHtml,
      interval: (fn, ms) => {
        const t = window.setInterval(fn, ms);
        mounted.timers.push(t);
      },
      onCleanup: (fn) => mounted.cleanups.push(fn),
      rerender: () => this.remountOne(mounted),
    };
    mounted.ctx = ctx;
    try {
      def.mount(ctx);
    } catch (e: unknown) {
      setHtml(bd, `<div class="bzhm-wb-state">
        <div class="bzhm-wb-state-s">${escapeHtml(e instanceof Error ? e.message : String(e))}</div>
      </div>`);
    }
    this.mounted.set(item.iid, mounted);
  }

  private remountOne(mounted: MountedWidget): void {
    const item = this.cfg.items.find((x) => x.iid === mounted.iid);
    if (!item) return;
    const def = widgetDef(item.id);
    if (!def) return;
    const idx = this.mounted.get(mounted.iid);
    if (idx) this.cleanupOne(idx);
    this.mountWidget(mounted.card, item, def);
  }

  private cleanupMounted(): void {
    for (const mounted of this.mounted.values()) this.cleanupOne(mounted);
    this.mounted.clear();
  }

  private cleanupOne(mounted: MountedWidget): void {
    for (const t of mounted.timers) window.clearInterval(t);
    mounted.timers = [];
    for (const fn of mounted.cleanups) {
      try { fn(); } catch { /* 单个清理出错不影响其它 */ }
    }
    mounted.cleanups = [];
  }

  /* ---------------- 动作提交 ---------------- */

  private commit(next: WorkbenchConfig): void {
    this.cfg = next;
    this.bridge.onChange(next);
    this.render();
  }

  private actionOf(card: HTMLElement, act: string): void {
    const item = this.cfg.items.find((x) => x.iid === card.dataset.iid);
    if (!item) return;
    const def = widgetDef(item.id);
    switch (act) {
      case 'shrink':
        this.commit(growItem(this.cfg, item.iid, -2, def));
        break;
      case 'grow':
        this.commit(growItem(this.cfg, item.iid, 2, def));
        break;
      case 'duplicate': {
        const res = duplicateItem(this.cfg, item.iid);
        if (res) this.commit(res.cfg);
        break;
      }
      case 'remove':
        this.commit(removeItem(this.cfg, item.iid));
        break;
      case 'expand':
        this.openExpand(card, item, def);
        break;
      default:
        break;
    }
  }

  /* ---------------- 事件 ---------------- */

  private onClick(e: MouseEvent): void {
    const target = e.target as HTMLElement;
    const pickOpen = target.closest<HTMLElement>('[data-pick-open]');
    if (pickOpen) {
      this.openPicker();
      return;
    }
    const pickAdd = target.closest<HTMLElement>('[data-pick-add]');
    if (pickAdd) {
      this.addWidget(pickAdd.dataset.pickAdd || '');
      return;
    }
    const actBtn = target.closest<HTMLElement>('[data-act]');
    if (!actBtn) return;
    const card = target.closest<HTMLElement>('.bzhm-wb-card');
    if (!card) return;
    this.actionOf(card, actBtn.dataset.act || '');
  }

  private onCardKey(e: KeyboardEvent): void {
    const row = (e.target as HTMLElement).closest<HTMLElement>('.bzhm-wb-card');
    if (!row) return;
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      row.click();
    }
  }

  /* 拖拽排序 */

  private dragFrom = '';

  private onDragStart(e: DragEvent): void {
    const card = (e.target as HTMLElement).closest<HTMLElement>('.bzhm-wb-card');
    if (!card || !e.dataTransfer) return;
    this.dragFrom = card.dataset.iid || '';
    e.dataTransfer.setData('text/plain', this.dragFrom);
    card.classList.add('is-dragging');
  }

  private onDragOver(e: DragEvent): void {
    const card = (e.target as HTMLElement).closest<HTMLElement>('.bzhm-wb-card');
    if (!card || !this.dragFrom) return;
    e.preventDefault();
    card.classList.add('is-drop');
  }

  private onDrop(e: DragEvent): void {
    e.preventDefault();
    const target = (e.target as HTMLElement).closest<HTMLElement>('.bzhm-wb-card');
    if (!target || !this.dragFrom) return;
    const to = target.dataset.iid || '';
    if (to && to !== this.dragFrom) this.commit(moveItem(this.cfg, this.dragFrom, to));
  }

  private onDragEnd(e: DragEvent): void {
    const card = (e.target as HTMLElement).closest<HTMLElement>('.bzhm-wb-card');
    card?.classList.remove('is-dragging', 'is-drop');
    this.dragFrom = '';
  }

  /* 拖拽缩放 */

  private resizeState: {
    card: HTMLElement;
    startX: number;
    startY: number;
    startW: number;
    startH: number;
    minW: number;
    minH: number;
  } | null = null;

  private onResizeStart(e: PointerEvent): void {
    if (e.button !== 0) return;
    const rs = (e.target as HTMLElement).closest<HTMLElement>('.bzhm-wb-rs');
    if (!rs) return;
    const card = rs.closest<HTMLElement>('.bzhm-wb-card');
    if (!card) return;
    const item = this.cfg.items.find((x) => x.iid === card.dataset.iid);
    const def = item ? widgetDef(item.id) : undefined;
    if (!item || !def) return;
    e.preventDefault();
    this.resizeState = {
      card,
      startX: e.clientX,
      startY: e.clientY,
      startW: item.w,
      startH: item.h,
      minW: def.minW,
      minH: def.minH,
    };
    card.classList.add('is-resizing');
    document.addEventListener('pointermove', this.onResizeMove);
    document.addEventListener('pointerup', this.onResizeUp, { once: true });
  }

  private lastResizeDx = 0;
  private lastResizeDy = 0;

  private onResizeMove = (e: PointerEvent): void => {
    const st = this.resizeState;
    const grid = this.grid;
    if (!st || !grid) return;
    const width = grid.clientWidth || 0;
    const cellW = (width - GAP * (this.colCache - 1)) / this.colCache;
    this.lastResizeDx = e.clientX - st.startX;
    this.lastResizeDy = e.clientY - st.startY;
    const nw = Math.round(st.startW + this.lastResizeDx / cellW);
    const nh = Math.round(st.startH + this.lastResizeDy / (ROW_H + GAP));
    const item = this.cfg.items.find((x) => x.iid === st.card.dataset.iid);
    if (!item) return;
    const next = resizeItem(this.cfg, item.iid, nw, nh, { w: st.minW, h: st.minH });
    const nextItem = next.items.find((x) => x.iid === item.iid);
    if (!nextItem) return;
    st.card.style.gridColumn = `span ${effSpan(nextItem.w, this.colCache)}`;
    st.card.style.gridRow = `span ${nextItem.h}`;
    const badge = st.card.querySelector('.bzhm-wb-badge');
    if (badge) badge.textContent = `${nextItem.w} × ${nextItem.h}`;
  };

  private onResizeUp = (): void => {
    const st = this.resizeState;
    this.resizeState = null;
    document.removeEventListener('pointermove', this.onResizeMove);
    if (!st) return;
    st.card.classList.remove('is-resizing');
    const item = this.cfg.items.find((x) => x.iid === st.card.dataset.iid);
    if (!item) return;
    const width = this.grid?.clientWidth || 0;
    const cellW = (width - GAP * (this.colCache - 1)) / this.colCache;
    const nw = Math.round(st.startW + this.lastResizeDx / cellW);
    const nh = Math.round(st.startH + this.lastResizeDy / (ROW_H + GAP));
    this.commit(resizeItem(this.cfg, item.iid, nw, nh, { w: st.minW, h: st.minH }));
  };

  /* 放大查看 */

  private openExpand(card: HTMLElement, item: WorkbenchItem, def?: WorkbenchWidgetDef): void {
    this.closeExpand();
    const layer = createDiv({ cls: 'bzhm-wb-expand-layer' });
    const viewW = window.innerWidth || 800;
    const viewH = window.innerHeight || 600;
    const cardW = Math.min(720, Math.max(340, Math.round((item.w / 12) * viewW * 0.8)));
    const cardH = Math.min(viewH * 0.8, Math.max(260, item.h * (ROW_H + GAP) + 56));
    setHtml(layer, `
      <div class="bzhm-wb-expand-scrim" data-expand-close></div>
      <div class="bzhm-wb-expand-card" style="width:${cardW}px;max-height:${cardH}px">
        <div class="bzhm-wb-expand-hd">
          <span class="bzhm-wb-dot"></span>
          <span class="bzhm-wb-name">${escapeHtml(def?.name || item.id)}</span>
          <button type="button" class="bzhm-wb-act" data-expand-close title="关闭" aria-label="关闭">×</button>
        </div>
        <div class="bzhm-wb-expand-bd"></div>
      </div>`);
    document.body.appendChild(layer);
    this.expandLayer = layer;

    const bd = layer.querySelector<HTMLElement>('.bzhm-wb-expand-bd');
    if (bd && def) {
      const mounted: MountedWidget = {
        iid: item.iid, card: layer, bd, def, timers: [], cleanups: [],
      };
      const ctx: WidgetContext = {
        el: bd,
        card: layer,
        item,
        def,
        data: this.data,
        svc: this.bridge.service,
        esc: escapeHtml,
        interval: (fn, ms) => {
          const t = window.setInterval(fn, ms);
          mounted.timers.push(t);
        },
        onCleanup: (fn) => mounted.cleanups.push(fn),
        rerender: () => undefined,
      };
      try { def.mount(ctx); } catch (e: unknown) {
        setHtml(bd, `<div class="bzhm-wb-state"><div class="bzhm-wb-state-s">${escapeHtml(e instanceof Error ? e.message : String(e))}</div></div>`);
      }
      this.expandCleanups = mounted.cleanups;
      this.expandTimers = mounted.timers;
    }

    layer.addEventListener('click', (e) => {
      if ((e.target as HTMLElement).closest('[data-expand-close]')) this.closeExpand();
    });
    document.addEventListener('keydown', this.onDocKeyBound);
  }

  private closeExpand(): void {
    for (const t of this.expandTimers) window.clearInterval(t);
    this.expandTimers = [];
    for (const fn of this.expandCleanups) {
      try { fn(); } catch { /* 忽略 */ }
    }
    this.expandCleanups = [];
    this.expandLayer?.remove();
    this.expandLayer = null;
    document.removeEventListener('keydown', this.onDocKeyBound);
  }

  /* ---------------- 组件库画廊 ---------------- */

  openPicker(): void {
    if (this.pickerLayer) return;
    const layer = createDiv({ cls: 'bzhm-wb-pick-layer' });
    setHtml(layer, `
      <div class="bzhm-wb-pick-scrim" data-pick-close></div>
      <div class="bzhm-wb-pick" role="dialog" aria-modal="true" aria-label="${escapeHtml('组件库')}">
        <header class="bzhm-wb-pick-hd">
          <b>${escapeHtml('组件库')}</b>
          <input class="bzhm-wb-pick-search" data-pick-search type="search" placeholder="${escapeHtml('搜索组件')}" aria-label="${escapeHtml('搜索组件')}">
          <button type="button" class="bzhm-wb-pick-x" data-pick-close title="关闭" aria-label="关闭">×</button>
        </header>
        <div class="bzhm-wb-pick-body">
          <nav class="bzhm-wb-pick-nav" data-pick-nav></nav>
          <div class="bzhm-wb-pick-main"><div class="bzhm-wb-pick-grid" data-pick-grid></div></div>
        </div>
      </div>`);
    document.body.appendChild(layer);
    this.pickerLayer = layer;

    layer.addEventListener('click', (e) => {
      const target = e.target as HTMLElement;
      if (target.closest('[data-pick-close]')) { this.closePicker(); return; }
      const filter = target.closest<HTMLElement>('[data-pick-filter]');
      if (filter) {
        this.pickerDomain = filter.dataset.pickFilter || 'all';
        this.renderPicker();
        return;
      }
      const add = target.closest<HTMLElement>('[data-pick-add]');
      if (add) this.addWidget(add.dataset.pickAdd || '');
    });
    layer.addEventListener('input', (e) => {
      const input = (e.target as HTMLElement).closest<HTMLInputElement>('[data-pick-search]');
      if (!input) return;
      this.pickerQuery = input.value.trim().toLowerCase();
      this.renderPicker();
    });
    document.addEventListener('keydown', this.onDocKeyBound);
    this.renderPicker();
  }

  closePicker(): void {
    this.pickerLayer?.remove();
    this.pickerLayer = null;
    document.removeEventListener('keydown', this.onDocKeyBound);
  }

  private addWidget(id: string): void {
    const def = widgetDef(id);
    if (!def) return;
    const res = addItem(this.cfg, id, def, KNOWN_WIDGET_IDS);
    if (!res) return;
    this.commit(res.cfg);
    this.renderPicker();
  }

  private renderPicker(): void {
    const layer = this.pickerLayer;
    if (!layer) return;
    const addedCount = new Map<string, number>();
    for (const it of this.cfg.items) addedCount.set(it.id, (addedCount.get(it.id) ?? 0) + 1);

    const groups = galleryWidgets();
    const nav = layer.querySelector<HTMLElement>('[data-pick-nav]');
    const grid = layer.querySelector<HTMLElement>('[data-pick-grid]');
    if (!nav || !grid) return;

    const tabs: Array<{ key: string; label: string; count: number }> = [
      { key: 'all', label: '全部', count: groups.reduce((n, g) => n + g.defs.length, 0) },
      ...groups.map((g) => ({ key: g.domain, label: DOMAIN_LABEL[g.domain], count: g.defs.length })),
    ];
    setHtml(nav, tabs.map((t) => `
      <button type="button" class="bzhm-wb-pick-tab${this.pickerDomain === t.key ? ' bzhm-is-on' : ''}" data-pick-filter="${t.key}">
        <span>${escapeHtml(t.label)}</span><em>${t.count}</em>
      </button>`).join(''));

    const q = this.pickerQuery;
    const visible: Array<{ def: WorkbenchWidgetDef; added: number }> = [];
    for (const g of groups) {
      for (const def of g.defs) {
        if (this.pickerDomain !== 'all' && def.domain !== this.pickerDomain) continue;
        if (q) {
          const hay = `${def.name} ${def.desc} ${DOMAIN_LABEL[def.domain]}`.toLowerCase();
          if (!hay.includes(q)) continue;
        }
        visible.push({ def, added: addedCount.get(def.id) ?? 0 });
      }
    }

    if (!visible.length) {
      setHtml(grid, `<div class="bzhm-wb-pick-empty">${escapeHtml('没有匹配的组件')}</div>`);
      return;
    }
    const full = this.cfg.items.length >= MAX_ITEMS;
    setHtml(grid, visible.map(({ def, added }) => {
      const dom = DOMAIN_LABEL[def.domain];
      const badge = added > 0
        ? `<span class="bzhm-wb-pick-added">${escapeHtml(`已添加 ${added}`)}</span>`
        : `<button type="button" class="bzhm-wb-pick-plus" data-pick-add="${def.id}" aria-label="${escapeHtml(`添加 ${def.name}`)}"${full ? ' disabled' : ''}>＋</button>`;
      return `
        <div class="bzhm-wb-pick-card" data-domain="${def.domain}">
          <div class="bzhm-wb-pick-thumb">
            <span class="bzhm-wb-pick-glyph"><span class="bzhm-wb-dot"></span></span>
            <span class="bzhm-wb-pick-size">${def.w}×${def.h}</span>
          </div>
          <div class="bzhm-wb-pick-info">
            <span class="bzhm-wb-pick-name">${escapeHtml(def.name)}</span>
            <span class="bzhm-wb-pick-desc">${escapeHtml(def.desc)}</span>
            <div class="bzhm-wb-pick-bot">
              <span class="bzhm-wb-pick-domain">${escapeHtml(dom)}</span>
              ${badge}
            </div>
          </div>
        </div>`;
    }).join(''));
  }

  private onDocKey(e: KeyboardEvent): void {
    if (e.key !== 'Escape') return;
    if (this.pickerLayer) { this.closePicker(); return; }
    if (this.expandLayer) this.closeExpand();
  }
}
