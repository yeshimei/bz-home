/**
 * 宿主管理器：把同一份入口面板（.bz-home-host）停靠到 Obsidian 各处。
 *
 * 形态：
 *  - float      自由浮窗（可拖动、可缩放、位置记忆）
 *  - left/right 原生侧边栏页（ItemView leaf，可被原生拖出来）
 *  - tab        原生标签页（ItemView leaf）
 *  - dock       底部工具条（macOS Dock 式）
 *  - island     顶部灵动岛
 *  - edge-left / edge-right  侧栏关闭时的贴边自动显隐
 *  - ribbon     左侧图标区
 *  - status     状态栏
 *  - header     标签页右上角操作图标区
 *
 * 拖动入口是面板顶部整条 12px（.bzhm-grip）：拖动时逐区高亮，松手就搬家；
 * 搬家只移动同一个 DOM 节点，不重建内容。
 */
import type { WorkspaceLeaf } from 'obsidian';
import { Notice, Platform, setIcon } from 'obsidian';
import type BzHomePlugin from '../main';
import type { BzHomeEntry } from '../registry';
import type { Panel } from '../panel';
import { HomeView } from './view';

export type HostKind =
  | 'float' | 'left' | 'right' | 'tab'
  | 'bottom' | 'island' | 'edge-left' | 'edge-right'
  | 'ribbon' | 'statusbar' | 'header';

export const KIND_NAME: Record<HostKind, string> = {
  float: '浮窗',
  left: '左栏页',
  right: '右栏页',
  tab: '标签页',
  bottom: '底栏',
  island: '灵动岛',
  'edge-left': '左贴边',
  'edge-right': '右贴边',
  ribbon: '图标区',
  statusbar: '状态栏',
  header: '页眉图标',
};

/** 多份浮窗叠在一起时，最近碰过的那份在最上面；上限压在原生弹窗 50 之下 */
let floatZ = 20;

/** 旧版 data.json 里的形态 id（dock / status）→ 现行 id，读到时静默迁移 */
const LEGACY_KIND: Record<string, HostKind> = {
  dock: 'bottom',
  status: 'statusbar',
};

interface HostData {
  kind?: HostKind;
  float?: { x: number; y: number } | null;
  floatSize?: { w: number; h: number } | null;
}

interface DropZone {
  kind: HostKind;
  rect?: DOMRect;
}

export class HostManager {
  kind: HostKind = 'float';
  private plugin: BzHomePlugin;
  private panel: Panel;
  private copyId: string;
  private floatPos: { x: number; y: number } | null = null;
  private floatSize: { w: number; h: number } | null = null;
  private floatResizeObserver: ResizeObserver | null = null;
  private floatLayer: HTMLElement | null = null;
  private shelf: HTMLElement | null = null;
  private ghost: HTMLElement | null = null;
  private drag: {
    pointerId: number;
    startX: number;
    startY: number;
    origin: { x: number; y: number };
    moved: boolean;
    fromFloat: boolean;
    fromCompact: boolean;
    fromTabHeader: boolean;
    root: HTMLElement;
  } | null = null;
  /** 标签头 → 它所属的 leaf，window 级拦截时用来认「这块标签是不是我们自己的」 */
  private tabHeaderLeaves = new WeakMap<HTMLElement, WorkspaceLeaf>();
  /** 原生标签拖拽拦截器：只要装一次，dispose 时摘掉 */
  private tabDragGuard: {
    pointerdown: (e: PointerEvent) => void;
    mousedown: (e: MouseEvent) => void;
    dragstart: (e: DragEvent) => void;
  } | null = null;
  private zone: DropZone | null = null;
  /** 缩略形态点击兼作拖动：拖完的 click 要吞掉，别又展开浮窗 */
  private suppressClickUntil = 0;
  private bottomEl: HTMLElement | null = null;
  private islandEl: HTMLElement | null = null;
  private edgeEl: HTMLElement | null = null;
  private edgeCloseTimer = 0;
  private ribbonEl: HTMLElement | null = null;
  private statusbarEl: HTMLElement | null = null;
  private headerViews = new Set<unknown>();
  private headerActions: HTMLElement[] = [];
  private saveTimer: number | null = null;
  private escHandler: ((e: KeyboardEvent) => void) | null = null;

  constructor(plugin: BzHomePlugin, panel: Panel, copyId: string) {
    this.plugin = plugin;
    this.panel = panel;
    this.copyId = copyId;
    // 新建副本时 restore() 还没跑，先把持久化的位置/尺寸接住；否则 showFloat 的 persist 会把它写回 null
    const data = plugin.getCopyData(copyId) as HostData;
    if (data?.float && Number.isFinite(data.float.x) && Number.isFinite(data.float.y)) {
      this.floatPos = { x: data.float.x, y: data.float.y };
    }
    if (data?.floatSize && Number.isFinite(data.floatSize.w) && Number.isFinite(data.floatSize.h)
      && data.floatSize.w >= 300 && data.floatSize.h >= 260) {
      this.floatSize = { w: data.floatSize.w, h: data.floatSize.h };
    }
    const raw = String(data?.kind || '');
    this.kind = (LEGACY_KIND[raw] ?? (raw || 'float')) as HostKind;
  }

  private get viewType(): string {
    return this.plugin.viewTypeOf(this.copyId);
  }

  /** 哪份面板被碰过，命令面板的 place/open 就作用于哪份 */
  private markActive(): void {
    this.plugin.setActiveCopy(this.copyId);
  }

  private raiseFloat(): void {
    if (!this.floatLayer?.isConnected) return;
    if (floatZ >= 44) floatZ = 20;
    this.floatLayer.style.zIndex = String(++floatZ);
  }

  private get app(): any {
    return this.plugin.app;
  }

  /* ==================== 生命周期 ==================== */

  /** 启动恢复：只挂常驻形态（底栏 / 灵动岛 / 贴边 / 图标入口），内容不自动打开 */
  async restore(): Promise<void> {
    const data = this.plugin.getCopyData(this.copyId) as HostData;
    if (data?.float && Number.isFinite(data.float.x) && Number.isFinite(data.float.y)) {
      this.floatPos = { x: data.float.x, y: data.float.y };
    }
    if (data?.floatSize && Number.isFinite(data.floatSize.w) && Number.isFinite(data.floatSize.h)
      && data.floatSize.w >= 300 && data.floatSize.h >= 260) {
      this.floatSize = { w: data.floatSize.w, h: data.floatSize.h };
    }
    const raw = String(data?.kind || '');
    const kind = (LEGACY_KIND[raw] ?? raw) as HostKind | '';
    if (!kind) return;
    // 桌面存的 ribbon / 底栏 / 贴边，在移动端没有落脚点；下次打开直接给浮窗
    if (Platform.isMobile && !['float', 'left', 'right', 'tab'].includes(kind)) {
      this.kind = 'float';
      return;
    }
    this.kind = kind as HostKind;
    if (kind === 'bottom') this.mountBottom();
    else if (kind === 'island') this.mountIsland();
    else if (kind === 'edge-left') this.mountEdge('left');
    else if (kind === 'edge-right') this.mountEdge('right');
    else if (kind === 'ribbon') this.mountRibbonEntry();
    else if (kind === 'statusbar') this.mountStatusbarEntry();
    else if (kind === 'header') this.mountHeaderEntry();
  }

  /** 命令入口：按上次形态打开；已显示就收起 */
  open(): void {
    const root = this.panel.get();
    if (root && this.isVisible() && this.ownerOf(root) !== null) {
      this.close();
      return;
    }
    switch (this.kind) {
      case 'left':
      case 'right':
        void this.openSide(this.kind);
        return;
      case 'tab':
        void this.openTab();
        return;
      case 'edge-left':
      case 'edge-right':
        this.openEdge();
        return;
      case 'bottom':
      case 'island':
      case 'ribbon':
      case 'statusbar':
      case 'header':
      case 'float':
      default:
        this.showFloat();
    }
  }

  /** 关闭当前宿主（浮窗隐藏 / 关闭我们自己的 leaf / 收起缩略形态） */
  close(): void {
    const root = this.panel.get();
    if (!root) return;
    const owner = this.ownerOf(root);
    if (owner === 'float') {
      this.hideFloat();
      return;
    }
    if (owner === 'left' || owner === 'right' || owner === 'tab') {
      const leaf = this.hostLeaf(root);
      if (leaf) leaf.detach();
      else this.hidePanel();
      return;
    }
    if (owner === 'edge-left' || owner === 'edge-right') {
      this.edgeEl?.classList.remove('bz-home-edge--open');
      this.hidePanel();
      return;
    }
    this.hidePanel();
  }

  isVisible(): boolean {
    const root = this.panel.get();
    if (!root?.isConnected) return false;
    if (this.floatLayer && root.closest('.bz-home-float-layer')) {
      return this.floatLayer.style.display !== 'none';
    }
    return true;
  }

  /* ==================== 浮窗 ==================== */

  showFloat(): void {
    this.markActive();
    this.clearPeripheral('bottom', 'island', 'edge');
    this.detachAllLeaves();
    const root = this.panel.ensure();
    const layer = this.ensureFloatLayer();
    layer.appendChild(root);
    layer.style.display = '';
    root.classList.add('bz-home-host--float');
    root.classList.remove('bz-home-host--embedded', 'bz-home-host--edge');
    if (this.floatSize) this.applyFloatSize(root, this.displayFloatSize());
    if (this.floatPos) this.applyFloatPos(root, this.clampFloatPos(root, this.floatPos));
    else {
      root.classList.remove('bz-home-host--positioned');
      root.style.left = '';
      root.style.top = '';
    }
    this.raiseFloat();
    this.observeFloatResize(root);
    this.panel.setHost('float', KIND_NAME.float);
    this.kind = 'float';
    this.persist();
    this.installGrip(root);
    this.installEsc();
    this.plugin.refreshCompanionStates();
    this.panel.render();
  }

  private hideFloat(): void {
    if (this.floatLayer) this.floatLayer.style.display = 'none';
    this.removeEsc();
  }

  private ensureFloatLayer(): HTMLElement {
    if (this.floatLayer?.isConnected) return this.floatLayer;
    const layer = document.createElement('div');
    layer.className = 'bz-home-float-layer';
    document.body.appendChild(layer);
    this.floatLayer = layer;
    return layer;
  }

  private applyFloatPos(root: HTMLElement, pos: { x: number; y: number }): void {
    root.classList.add('bz-home-host--positioned');
    root.style.left = `${Math.round(pos.x)}px`;
    root.style.top = `${Math.round(pos.y)}px`;
  }

  /** 离开浮窗时清掉记忆尺寸：侧栏 / 标签页 / 贴边都有各自的 100% 宽度，不能带着 880 进去 */
  private clearFloatSize(root: HTMLElement): void {
    const panel = root.querySelector<HTMLElement>('.bzhm-panel');
    if (!panel) return;
    panel.style.width = '';
    panel.style.height = '';
  }

  /** 浮窗尺寸按视口收一下：桌面存的是 880×680，手机 390 宽不能照搬 */
  private displayFloatSize(): { w: number; h: number } {
    const saved = this.floatSize ?? { w: 880, h: 680 };
    const maxW = Math.max(300, window.innerWidth - 16);
    const maxH = Math.max(260, window.innerHeight - 16);
    return { w: Math.min(saved.w, maxW), h: Math.min(saved.h, maxH) };
  }

  /** 记浮窗尺寸：resize 手柄作用在 .bzhm-panel 上，内联样式也落它 */
  private applyFloatSize(root: HTMLElement, size: { w: number; h: number }): void {
    const panel = root.querySelector<HTMLElement>('.bzhm-panel');
    if (!panel) return;
    panel.style.width = `${Math.round(size.w)}px`;
    panel.style.height = `${Math.round(size.h)}px`;
  }

  /** 用户拖右下角改尺寸后记下来；只在浮窗态且桌面端记，嵌进侧栏/移动端全屏的不算 */
  private observeFloatResize(root: HTMLElement): void {
    this.floatResizeObserver?.disconnect();
    this.floatResizeObserver = null;
    if (typeof ResizeObserver === 'undefined') return;
    const panel = root.querySelector<HTMLElement>('.bzhm-panel');
    if (!panel) return;
    this.floatResizeObserver = new ResizeObserver(() => {
      if (this.kind !== 'float' || !root.closest('.bz-home-float-layer')) return;
      if (window.innerWidth <= 768) return;
      // 用 offsetWidth / offsetHeight 布局尺寸：入场动画带 scale，getBoundingClientRect 会把 760 量成 749
      const w = Math.round(panel.offsetWidth);
      const h = Math.round(panel.offsetHeight);
      if (w < 300 || h < 260) return;
      if (this.floatSize && Math.abs(this.floatSize.w - w) < 1 && Math.abs(this.floatSize.h - h) < 1) return;
      this.floatSize = { w, h };
      this.persist();
    });
    this.floatResizeObserver.observe(panel);
  }

  /** 恢复记忆位置时夹回视口：换过显示器 / 改过缩放后，旧坐标可能整块落在屏幕外 */
  private clampFloatPos(root: HTMLElement, pos: { x: number; y: number }): { x: number; y: number } {
    const r = root.getBoundingClientRect();
    const w = r.width || 880;
    const h = r.height || 680;
    const maxX = Math.max(8, window.innerWidth - w - 8);
    const maxY = Math.max(8, window.innerHeight - h - 8);
    return {
      x: Math.min(Math.max(8, pos.x), maxX),
      y: Math.min(Math.max(8, pos.y), maxY),
    };
  }

  /* ==================== 原生侧栏 / 标签页 ==================== */

  async openSide(side: 'left' | 'right'): Promise<void> {
    this.clearPeripheral('bottom', 'island', 'edge');
    this.detachAllLeaves();
    let leaf = await this.app.workspace.ensureSideLeaf(this.viewType, side, {
      active: true,
      reveal: true,
    });
    if (this.isStaleLeaf(leaf)) {
      leaf.detach();
      leaf = await this.app.workspace.ensureSideLeaf(this.viewType, side, {
        active: true,
        reveal: true,
      });
    }
    await this.ensureView(leaf);
    if (leaf.view instanceof HomeView) this.attachToView(leaf.view);
    this.kind = side;
    this.plugin.refreshCompanionStates();
    this.persist();
  }

  async openTab(): Promise<void> {
    this.clearPeripheral('bottom', 'island', 'edge');
    // 只复用主区域的首页标签；侧栏里那份不算（否则「拖到标签栏」会把面板留在侧栏）
    let existing = (this.app.workspace.getLeavesOfType(this.viewType) as WorkspaceLeaf[])
      .find((l) => this.sideOf(l) === null);
    if (existing && this.isStaleLeaf(existing)) {
      existing.detach();
      existing = undefined;
    }
    const leaf: WorkspaceLeaf = existing ?? this.app.workspace.getLeaf('tab');
    if (existing) this.app.workspace.revealLeaf(existing);
    else await leaf.setViewState({ type: this.viewType, active: true });
    await this.ensureView(leaf);
    if (leaf.view instanceof HomeView) this.attachToView(leaf.view);
    this.detachAllLeaves(leaf);
    this.kind = 'tab';
    this.panel.setHost('tab', KIND_NAME.tab);
    this.plugin.refreshCompanionStates();
    this.persist();
  }

  /** 热重载后旧插件留下的同类型视图：instanceof 不认，得换一个真正属于本轮插件的视图 */
  private isStaleLeaf(leaf: WorkspaceLeaf | null | undefined): boolean {
    if (!leaf) return false;
    const view = leaf.view as { getViewType?: () => string } | null;
    return view?.getViewType?.() === this.viewType && !(view instanceof HomeView);
  }

  private async ensureView(leaf: WorkspaceLeaf): Promise<void> {
    if (!(leaf.view instanceof HomeView)) {
      await leaf.setViewState({ type: this.viewType, active: true });
    }
  }

  /** 视图打开：面板根搬进视图容器 */
  attachToView(view: HomeView): void {
    this.markActive();
    const root = this.panel.ensure();
    if (root.parentElement !== view.contentEl) view.contentEl.appendChild(root);
    root.classList.add('bz-home-host--embedded');
    root.classList.remove('bz-home-host--float', 'bz-home-host--positioned', 'bz-home-host--edge');
    root.style.left = '';
    root.style.top = '';
    this.clearFloatSize(root);
    this.hideFloat();
    this.installGrip(root);
    const leaf = (view as unknown as { leaf?: WorkspaceLeaf }).leaf;
    this.kind = leaf ? (this.sideOf(leaf) ?? 'tab') : 'tab';
    if (leaf) this.bindTabHeader(leaf);
    this.panel.setHost(this.kind, KIND_NAME[this.kind]);
    this.plugin.refreshCompanionStates();
    this.panel.render();
    this.persist();
  }

  /** 视图关闭（用户点 × / 插件卸载）：面板根先寄存，不销毁 */
  detachFromView(view: HomeView): void {
    const root = this.panel.get();
    if (root && view.contentEl.contains(root)) this.hidePanel();
  }

  private sideOf(leaf: WorkspaceLeaf): 'left' | 'right' | null {
    const el = (leaf as unknown as { containerEl?: HTMLElement }).containerEl;
    if (el?.closest('.workspace-split.mod-left-split')) return 'left';
    if (el?.closest('.workspace-split.mod-right-split')) return 'right';
    return null;
  }

  /* ==================== 底部 Dock ==================== */

  mountBottom(): void {
    this.markActive();
    this.detachAllLeaves();
    this.clearPeripheral('island', 'edge', 'ribbon', 'statusbar', 'header');
    this.hideFloat();
    this.hidePanel();
    if (this.bottomEl?.isConnected) return;
    const dock = document.createElement('div');
    dock.className = 'bz-home-bottom';
    const items = document.createElement('div');
    items.className = 'bz-home-bottom-items';
    for (const e of this.plugin.entriesFor(this.copyId).slice(0, 12)) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'bz-home-bottom-item';
      btn.title = e.name;
      btn.setAttribute('aria-label', e.name);
      const ic = document.createElement('span');
      ic.className = 'bz-home-bottom-ic';
      if (e.color) ic.style.color = e.color;
      setIcon(ic, e.icon || 'box');
      btn.appendChild(ic);
      btn.addEventListener('click', (ev) => {
        ev.stopPropagation();
        this.runEntry(e);
      });
      items.appendChild(btn);
    }
    const home = document.createElement('button');
    home.type = 'button';
    home.className = 'bz-home-bottom-item bz-home-bottom-item--home';
    home.title = '入口';
    home.setAttribute('aria-label', '入口');
    const hic = document.createElement('span');
    hic.className = 'bz-home-bottom-ic';
    setIcon(hic, 'layout-grid');
    home.appendChild(hic);
    home.addEventListener('click', (ev) => {
      ev.stopPropagation();
      this.showFloat();
    });
    const grip = document.createElement('button');
    grip.type = 'button';
    grip.className = 'bz-home-bottom-grip';
    grip.title = '拖动换形态';
    grip.setAttribute('aria-label', '拖动换形态');
    setIcon(grip, 'grip-horizontal');
    this.bindCompactDrag(grip);
    dock.append(grip, items, home);
    document.body.appendChild(dock);
    this.bottomEl = dock;
    this.kind = 'bottom';
    this.persist();
  }

  /* ==================== 顶部灵动岛 ==================== */

  mountIsland(): void {
    this.markActive();
    this.detachAllLeaves();
    this.clearPeripheral('bottom', 'edge', 'ribbon', 'statusbar', 'header');
    this.hideFloat();
    this.hidePanel();
    if (this.islandEl?.isConnected) return;
    const island = document.createElement('div');
    island.className = 'bz-home-island';
    island.title = '入口';
    island.setAttribute('role', 'button');
    island.setAttribute('aria-label', '入口');
    const dot = document.createElement('span');
    dot.className = 'bz-home-island-dot';
    const time = document.createElement('span');
    time.className = 'bz-home-island-time';
    const now = new Date();
    time.textContent = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    const sub = document.createElement('span');
    sub.className = 'bz-home-island-sub';
    sub.textContent = `${this.plugin.entriesFor(this.copyId).length} 个入口`;
    island.append(dot, time, sub);
    island.addEventListener('click', () => {
      if (!this.clickAllowed()) return;
      this.showFloat();
    });
    this.bindCompactDrag(island);
    document.body.appendChild(island);
    this.islandEl = island;
    this.kind = 'island';
    this.persist();
  }

  /* ==================== 贴边自动显隐 ==================== */

  mountEdge(side: 'left' | 'right'): void {
    this.markActive();
    this.detachAllLeaves();
    this.clearPeripheral('bottom', 'island', 'ribbon', 'statusbar', 'header');
    this.hideFloat();
    if (this.edgeEl?.isConnected) {
      if (this.kind === `edge-${side}`) return;
      this.clearPeripheral('edge');
    }
    const edge = document.createElement('div');
    edge.className = `bz-home-edge bz-home-edge--${side}`;
    const rail = document.createElement('div');
    rail.className = 'bz-home-edge-rail';
    rail.setAttribute('role', 'button');
    rail.setAttribute('aria-label', '入口（拖动换形态）');
    rail.title = '入口 · 拖动换形态';
    const dots = document.createElement('span');
    dots.className = 'bz-home-edge-dots';
    for (let i = 0; i < 3; i += 1) {
      const dot = document.createElement('i');
      dots.appendChild(dot);
    }
    const cap = document.createElement('span');
    cap.className = 'bz-home-edge-cap';
    setIcon(cap, side === 'left' ? 'chevron-right' : 'chevron-left');
    rail.append(dots, cap);
    const panel = document.createElement('div');
    panel.className = 'bz-home-edge-panel';
    edge.append(rail, panel);
    document.body.appendChild(edge);
    this.edgeEl = edge;

    const open = (): void => {
      window.clearTimeout(this.edgeCloseTimer);
      if (edge.classList.contains('bz-home-edge--open')) return;
      edge.classList.add('bz-home-edge--open');
      const root = this.panel.ensure();
      root.classList.add('bz-home-host--edge');
      root.classList.remove('bz-home-host--float', 'bz-home-host--positioned');
      root.style.left = '';
      root.style.top = '';
      this.clearFloatSize(root);
      panel.appendChild(root);
      this.hideFloat();
      this.installGrip(root);
      this.installEsc();
      this.panel.setHost(side === 'left' ? 'edge-left' : 'edge-right', KIND_NAME[side === 'left' ? 'edge-left' : 'edge-right']);
      this.plugin.refreshCompanionStates();
      this.panel.render();
    };
    const scheduleClose = (): void => {
      window.clearTimeout(this.edgeCloseTimer);
      this.edgeCloseTimer = window.setTimeout(() => edge.classList.remove('bz-home-edge--open'), 620);
    };
    rail.addEventListener('mouseenter', open);
    rail.addEventListener('click', () => {
      if (!this.clickAllowed()) return;
      open();
    });
    this.bindCompactDrag(rail);
    panel.addEventListener('mouseenter', () => window.clearTimeout(this.edgeCloseTimer));
    panel.addEventListener('mouseleave', scheduleClose);
    edge.addEventListener('mouseleave', scheduleClose);
    this.kind = `edge-${side}`;
    this.persist();
  }

  private openEdge(): void {
    const edge = this.edgeEl;
    if (!edge) return;
    edge.classList.add('bz-home-edge--open');
    const panel = edge.querySelector('.bz-home-edge-panel') as HTMLElement | null;
    if (!panel) return;
    const root = this.panel.ensure();
    if (root.parentElement !== panel) {
      root.classList.add('bz-home-host--edge');
      root.classList.remove('bz-home-host--float', 'bz-home-host--positioned');
      root.style.left = '';
      root.style.top = '';
      this.clearFloatSize(root);
      panel.appendChild(root);
    }
    this.installGrip(root);
    this.panel.setHost(this.kind === 'edge-right' ? 'edge-right' : 'edge-left', KIND_NAME[this.kind === 'edge-right' ? 'edge-right' : 'edge-left']);
    this.plugin.refreshCompanionStates();
    this.panel.render();
  }

  /* ==================== 图标入口（ribbon / 状态栏 / 右上角） ==================== */

  mountRibbonEntry(): void {
    this.markActive();
    this.detachAllLeaves();
    this.clearPeripheral('bottom', 'island', 'edge', 'statusbar', 'header');
    this.hideFloat();
    this.hidePanel();
    if (!this.ribbonEl) {
      this.ribbonEl = this.plugin.addRibbonIcon('layout-grid', '入口', () => {
        if (!this.clickAllowed()) return;
        this.showFloat();
      });
      this.ribbonEl.classList.add('bz-home-ribbon');
      this.bindCompactDrag(this.ribbonEl);
    }
    this.kind = 'ribbon';
    this.persist();
  }

  mountStatusbarEntry(): void {
    this.markActive();
    this.detachAllLeaves();
    this.clearPeripheral('bottom', 'island', 'edge', 'ribbon', 'header');
    this.hideFloat();
    this.hidePanel();
    if (!this.statusbarEl) {
      const el = this.plugin.addStatusBarItem();
      el.addClass('bz-home-statusbar');
      const dot = el.createSpan({ cls: 'bz-home-statusbar-dot' });
      dot.setAttr('aria-hidden', 'true');
      el.createSpan({ text: '入口', cls: 'bz-home-statusbar-label' });
      el.title = '入口（拖动换形态）';
      el.addEventListener('click', () => {
        if (!this.clickAllowed()) return;
        this.showFloat();
      });
      this.statusbarEl = el;
      this.bindCompactDrag(el);
    }
    this.kind = 'statusbar';
    this.persist();
  }

  mountHeaderEntry(): void {
    this.markActive();
    this.detachAllLeaves();
    this.clearPeripheral('bottom', 'island', 'edge', 'ribbon', 'statusbar');
    this.hideFloat();
    this.hidePanel();
    this.installHeaderAction();
    this.kind = 'header';
    this.persist();
  }

  /** 在当前激活的主区域视图右上角加一枚操作图标（侧栏 leaf 没有可见页眉，不能选它） */
  installHeaderAction(): void {
    const leaf = this.mainLeaf();
    const view = leaf?.view as unknown as {
      addAction?: (icon: string, title: string, cb: (e: MouseEvent) => void) => HTMLElement;
    } | null;
    if (!view?.addAction || this.headerViews.has(view)) return;
    this.headerViews.add(view);
    const el = view.addAction('layout-grid', '入口', () => {
      if (!this.clickAllowed()) return;
      this.showFloat();
    });
    if (el) {
      el.classList.add('bz-home-header-action');
      this.headerActions.push(el);
      this.bindCompactDrag(el);
    }
  }

  /** 主区域最近的 leaf；activeLeaf 可能是侧栏书签/搜索页，页眉图标在那儿看不见 */
  private mainLeaf(): WorkspaceLeaf | null {
    const active = this.app.workspace.activeLeaf;
    if (active && this.sideOf(active) === null) return active;
    const ws = this.app.workspace as unknown as {
      rootSplit?: unknown;
      getMostRecentLeaf?: (root?: unknown) => WorkspaceLeaf | null;
    };
    const recent = ws.getMostRecentLeaf?.(ws.rootSplit);
    if (recent && this.sideOf(recent) === null) return recent;
    return null;
  }

  /* ==================== 面板动作 ==================== */

  /** 点入口：执行命令 / 回调；浮窗形态下让位 */
  runEntry(entry: BzHomeEntry): void {
    if (entry.target) {
      this.dismissForNavigation();
      void this.plugin.runEntry(entry, this.copyId);
      return;
    }
    let ok = false;
    try {
      if (entry.run) {
        void entry.run();
        ok = true;
      } else if (entry.command) {
        ok = this.app.commands.executeCommandById(entry.command) !== false;
      }
    } catch (e) {
      console.error('[bz-home] 入口执行失败', entry.id, e);
    }
    if (!ok) new Notice(`「${entry.name}」暂时不可用`);
    this.dismissForNavigation();
  }

  /** 打开内容后让出位置：浮窗/贴边收起；侧栏页、标签页留着，内容在新标签里打开 */
  private dismissForNavigation(): void {
    const root = this.panel.get();
    if (!root) return;
    const owner = this.ownerOf(root);
    if (owner === 'float') this.hideFloat();
    else if (owner === 'edge-left' || owner === 'edge-right') {
      this.edgeEl?.classList.remove('bz-home-edge--open');
    }
  }

  /* ==================== 形态切换 / 清理 ==================== */

  /** 关掉所有由本插件创建的原生页（迁移到缩略形态时先收走，避免留下空标签） */
  private detachAllLeaves(except?: WorkspaceLeaf): void {
    for (const leaf of this.app.workspace.getLeavesOfType(this.viewType) as WorkspaceLeaf[]) {
      if (leaf === except) continue;
      leaf.detach();
    }
  }

  private hidePanel(): void {
    const root = this.panel.get();
    if (!root) return;
    const shelf = this.ensureShelf();
    shelf.appendChild(root);
  }

  private ensureShelf(): HTMLElement {
    if (this.shelf?.isConnected) return this.shelf;
    const el = document.createElement('div');
    el.className = 'bz-home-shelf';
    el.style.display = 'none';
    document.body.appendChild(el);
    this.shelf = el;
    return el;
  }

  private clearPeripheral(...kinds: Array<'bottom' | 'island' | 'edge' | 'ribbon' | 'statusbar' | 'header'>): void {
    for (const kind of kinds) {
      if (kind === 'bottom' && this.bottomEl) {
        this.bottomEl.remove();
        this.bottomEl = null;
      } else if (kind === 'island' && this.islandEl) {
        this.islandEl.remove();
        this.islandEl = null;
      } else if (kind === 'edge' && this.edgeEl) {
        this.edgeEl.remove();
        this.edgeEl = null;
      } else if (kind === 'ribbon' && this.ribbonEl) {
        this.ribbonEl.remove();
        this.ribbonEl = null;
      } else if (kind === 'statusbar' && this.statusbarEl) {
        this.statusbarEl.remove();
        this.statusbarEl = null;
      } else if (kind === 'header') {
        for (const el of this.headerActions) el.remove();
        this.headerActions = [];
        this.headerViews.clear();
      }
    }
  }

  /** 面板根当前挂在哪种宿主里 */
  private ownerOf(root: HTMLElement): HostKind | null {
    if (root.closest('.bz-home-float-layer')) return 'float';
    if (root.closest('.bz-home-edge')) {
      return (this.kind === 'edge-right' ? 'edge-right' : 'edge-left') as HostKind;
    }
    const leaf = this.hostLeaf(root);
    if (leaf) return this.sideOf(leaf) ?? 'tab';
    return null;
  }

  private hostLeaf(root: HTMLElement): WorkspaceLeaf | null {
    for (const leaf of this.app.workspace.getLeavesOfType(this.viewType) as WorkspaceLeaf[]) {
      const view = leaf.view as unknown as { contentEl?: HTMLElement };
      if (view?.contentEl?.contains(root)) return leaf;
    }
    return null;
  }

  /* ==================== ESC ==================== */

  private installEsc(): void {
    if (this.escHandler) return;
    this.escHandler = (e: KeyboardEvent): void => {
      if (e.key !== 'Escape') return;
      const root = this.panel.get();
      if (!root) return;
      // 有模态框开着（安装窗 / 别的插件的引导窗）时，Esc 归它，别顺带把面板也关了
      if (document.querySelector('.modal-container')) return;
      this.close();
    };
    document.addEventListener('keydown', this.escHandler, true);
  }

  private removeEsc(): void {
    if (!this.escHandler) return;
    document.removeEventListener('keydown', this.escHandler, true);
    this.escHandler = null;
  }

  /* ==================== 拖动（横杠 → 落点 → 搬家） ==================== */

  /**
   * 原生标签头也当拖动手柄：面板变成标签后，用户第一反应是拖标签本身，
   * 不是拖里面那条 12px 细杠。
   *
   * 这里必须把 Obsidian 自己的标签拖拽挡掉：标签头是 draggable 元素，原生
   * 拖拽一启动（dragstart → workspace.onDragLeaf）浏览器就会发 pointercancel，
   * 我们的 pointermove 链断在第 0.5 米，落点判定压根跑不到——于是拖到屏幕
   * 中间只会被原生拖成主区域标签，拖到功能区也没反应。
   *
   * 拦截点放在 window 的捕获阶段：比标签头自己的 dragstart 监听更早执行，
   * 还能顺手让 mousedown / pointerdown 不再往下传，原生拖拽连起手都不会有。
   */
  private bindTabHeader(leaf: WorkspaceLeaf): void {
    const el = (leaf as unknown as { tabHeaderEl?: HTMLElement }).tabHeaderEl;
    if (!el) return;
    this.tabHeaderLeaves.set(el, leaf);
    this.guardNativeTabDrag();
    if (el.dataset.bzDragBound === '1') return;
    el.dataset.bzDragBound = '1';
    el.dataset.bzHomeTab = '1';
    el.setAttribute('title', '拖动标签换形态');
    // 双保险：有些版本会重新把标签头设成可拖，窗口级 dragstart 拦截仍兜底
    el.setAttribute('draggable', 'false');
  }

  /** 装一次 window 级拦截；点关闭按钮要放行，不能把关闭也吃了 */
  private guardNativeTabDrag(): void {
    if (this.tabDragGuard) return;
    const headerOf = (target: EventTarget | null): HTMLElement | null => {
      const el = target as Element | null;
      if (!el || typeof el.closest !== 'function') return null;
      const header = el.closest('.workspace-tab-header[data-bz-home-tab="1"]') as HTMLElement | null;
      return header && this.tabHeaderLeaves.has(header) ? header : null;
    };
    const isCloseButton = (target: EventTarget | null): boolean => {
      const el = target as Element | null;
      return !!el && typeof el.closest === 'function'
        && !!el.closest('.workspace-tab-header-inner-close-button');
    };
    const pointerdown = (e: PointerEvent): void => {
      if (e.button !== 0) return;
      const header = headerOf(e.target);
      if (!header || isCloseButton(e.target)) return;
      // 拦在 Obsidian 前面：标签头的 pointerdown/mousedown 监听都不再收到
      e.stopPropagation();
      this.beginDrag(e, true);
    };
    const mousedown = (e: MouseEvent): void => {
      if (e.button !== 0) return;
      if (!headerOf(e.target) || isCloseButton(e.target)) return;
      // 标签头默认聚焦/选字会跟我们的拖动打架；click 不受 preventDefault 影响
      e.preventDefault();
      e.stopPropagation();
    };
    const dragstart = (e: DragEvent): void => {
      if (!headerOf(e.target)) return;
      // 核心：原生标签拖拽（workspace.onDragLeaf）到不了标签头
      e.preventDefault();
      e.stopPropagation();
    };
    window.addEventListener('pointerdown', pointerdown, true);
    window.addEventListener('mousedown', mousedown, true);
    window.addEventListener('dragstart', dragstart, true);
    this.tabDragGuard = { pointerdown, mousedown, dragstart };
  }

  /** 缩略形态：整个入口都能拖，点一下仍是原来的展开/打开行为 */
  private bindCompactDrag(el: HTMLElement | null | undefined): void {
    if (!el || el.dataset.bzCompactDrag === '1') return;
    el.dataset.bzCompactDrag = '1';
    el.classList.add('bz-home-draggable');
    el.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      this.beginDrag(e, false, true);
    });
  }

  /** 拖完缩略形态后，浏览器还会补一个 click；这个窗口内吞掉 */
  private clickAllowed(): boolean {
    return Date.now() >= this.suppressClickUntil;
  }

  private installGrip(root: HTMLElement): void {
    if (root.dataset.bzCloseBound !== '1') {
      root.dataset.bzCloseBound = '1';
      root.addEventListener('click', (e) => {
        if ((e.target as Element).closest('[data-home-close]')) this.close();
      });
    }
    if (root.dataset.bzRaiseBound !== '1') {
      root.dataset.bzRaiseBound = '1';
      root.addEventListener('pointerdown', () => {
        this.markActive();
        this.raiseFloat();
      }, true);
    }
    const grip = root.querySelector<HTMLElement>('.bzhm-grip');
    if (!grip || grip.dataset.bzBound === '1') return;
    grip.dataset.bzBound = '1';
    grip.addEventListener('pointerdown', (e) => this.beginDrag(e));
  }

  private beginDrag(e: PointerEvent, fromTabHeader = false, fromCompact = false): void {
    if (e.button !== 0) return;
    const root = this.panel.ensure();
    if (!root) return;
    this.markActive();
    // 标签头还要负责「点击激活」、缩略形态还要负责「点击展开」，pointerdown 不能拦
    if (!fromTabHeader && !fromCompact) {
      e.preventDefault();
      e.stopPropagation();
    }
    const grip = fromTabHeader || fromCompact
      ? null
      : (e.target as Element).closest('.bzhm-grip') as HTMLElement | null;
    try {
      grip?.setPointerCapture?.(e.pointerId);
    } catch {
      /* 合成事件/已释放的指针：没有 capture 也能靠 window 监听完成拖动 */
    }
    const rect = root.getBoundingClientRect();
    const fromFloat = !fromCompact && !!root.closest('.bz-home-float-layer');
    this.drag = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      origin: { x: rect.left, y: rect.top },
      moved: false,
      fromFloat,
      fromCompact,
      fromTabHeader,
      root,
    };
    if (fromFloat) {
      root.classList.add('bz-home-host--positioned', 'bz-home-host--dragging');
      root.style.left = `${Math.round(rect.left)}px`;
      root.style.top = `${Math.round(rect.top)}px`;
    } else {
      root.classList.add('bz-home-host--dragging-out');
    }
    const move = (ev: PointerEvent): void => this.onDragMove(ev);
    const up = (ev: PointerEvent): void => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
      void this.onDragEnd(ev);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
  }

  private onDragMove(e: PointerEvent): void {
    const st = this.drag;
    if (!st) return;
    const dx = e.clientX - st.startX;
    const dy = e.clientY - st.startY;
    if (!st.moved && Math.abs(dx) + Math.abs(dy) < 4) return;
    st.moved = true;
    if (st.fromFloat) {
      const x = Math.max(8, Math.min(window.innerWidth - 80, st.origin.x + dx));
      const y = Math.max(8, Math.min(window.innerHeight - 60, st.origin.y + dy));
      this.floatPos = { x, y };
      this.applyFloatPos(st.root, { x, y });
    } else {
      this.showGhost(e.clientX, e.clientY);
    }
    const zone = this.hitTest(e.clientX, e.clientY);
    if (zone?.kind !== this.zone?.kind) this.setZone(zone, e.clientX, e.clientY);
    else if (zone) this.positionHint(e.clientX, e.clientY);
  }

  private async onDragEnd(e: PointerEvent): Promise<void> {
    const st = this.drag;
    this.drag = null;
    if (!st) return;
    const zone = this.zone;
    this.clearGhost();
    this.clearZone();
    st.root.classList.remove('bz-home-host--dragging', 'bz-home-host--dragging-out');
    if (!st.moved) return; // 单击横杠不搬家
    if (st.fromCompact) this.suppressClickUntil = Date.now() + 350;
    if (!zone || zone.kind === 'float') {
      if (!st.fromFloat) this.showFloat();
      else this.persist();
      return;
    }
    await this.migrate(zone.kind);
  }

  /** 拖动落点判定（按可见区域，不靠 elementFromPoint：浮窗自身会挡住指针） */
  private hitTest(x: number, y: number): DropZone | null {
    const q = (sel: string): HTMLElement | null => document.querySelector(sel) as HTMLElement | null;
    const rectOf = (el: HTMLElement | null): DOMRect | null => {
      if (!el || !el.isConnected) return null;
      const r = el.getBoundingClientRect();
      if (r.width < 2 || r.height < 2) return null;
      return r;
    };
    const within = (r: DOMRect | null): boolean => !!r && x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;

    const status = rectOf(q('.status-bar'));
    if (within(status)) return { kind: 'statusbar', rect: status! };

    // 窗口最顶边 = 灵动岛（先于标签条：标签条也贴着顶边）
    if (y <= 4) return { kind: 'island' };

    const left = rectOf(q('.workspace-split.mod-left-split'));
    const right = rectOf(q('.workspace-split.mod-right-split'));
    const leftOpen = !!left && left.width > 40;
    const rightOpen = !!right && right.width > 40;

    // 侧栏关着时，窗口最左/最右 6px 是吸附区；再往里才是图标区
    if (x <= 6 && !leftOpen) return { kind: 'edge-left' };
    if (x >= window.innerWidth - 6 && !rightOpen) return { kind: 'edge-right' };

    const ribbon = rectOf(q('.workspace-ribbon.mod-left'));
    if (within(ribbon) && ribbon!.width > 8) return { kind: 'ribbon', rect: ribbon! };

    if (within(left) && left!.width > 40) return { kind: 'left', rect: left! };
    if (within(right) && right!.width > 40) return { kind: 'right', rect: right! };

    const tabbar = rectOf(q('.workspace-split.mod-root .workspace-tab-header-container'))
      ?? rectOf(q('.workspace-tab-header-container'));
    if (within(tabbar)) {
      // 标签条右端那一段 = 右上角图标区；其余 = 标签页
      if (tabbar && x >= tabbar.right - 140) return { kind: 'header', rect: tabbar };
      return { kind: 'tab', rect: tabbar ?? undefined };
    }

    if (y >= window.innerHeight - 72) return { kind: 'bottom' };

    return { kind: 'float' };
  }

  private setZone(zone: DropZone | null, x: number, y: number): void {
    this.clearZone();
    this.zone = zone;
    if (!zone) return;
    if (zone.rect) {
      const el = this.zoneElement(zone.kind);
      el?.classList.add('bz-home-drop-target');
    } else {
      let hint = document.querySelector('.bz-home-drop-hint') as HTMLElement | null;
      if (!hint) {
        hint = document.createElement('div');
        hint.className = 'bz-home-drop-hint';
        document.body.appendChild(hint);
      }
      hint.textContent = KIND_NAME[zone.kind];
      hint.dataset.edge = zone.kind;
      hint.style.opacity = '1';
      hint.style.display = 'flex';
    }
    this.positionHint(x, y);
  }

  private positionHint(x: number, y: number): void {
    const hint = document.querySelector('.bz-home-drop-hint') as HTMLElement | null;
    if (!hint || hint.style.display === 'none') return;
    const zone = this.zone;
    if (!zone) return;
    if (zone.kind === 'bottom') {
      hint.style.left = '50%';
      hint.style.top = `${window.innerHeight - 120}px`;
      hint.style.transform = 'translateX(-50%)';
    } else if (zone.kind === 'island') {
      hint.style.left = '50%';
      hint.style.top = '18px';
      hint.style.transform = 'translateX(-50%)';
    } else {
      hint.style.left = `${x}px`;
      hint.style.top = `${y - 36}px`;
      hint.style.transform = 'translate(-50%, 0)';
    }
  }

  private zoneElement(kind: HostKind): HTMLElement | null {
    const q = (sel: string): HTMLElement | null => document.querySelector(sel) as HTMLElement | null;
    switch (kind) {
      case 'left': return q('.workspace-split.mod-left-split');
      case 'right': return q('.workspace-split.mod-right-split');
      case 'tab': return q('.workspace-split.mod-root .workspace-tab-header-container') ?? q('.workspace-tab-header-container');
      case 'ribbon': return q('.workspace-ribbon.mod-left');
      case 'statusbar': return q('.status-bar');
      case 'header': return q('.workspace-split.mod-root .workspace-tab-header-container') ?? q('.workspace-tab-header-container');
      default: return null;
    }
  }

  private clearZone(): void {
    this.zone = null;
    for (const el of document.querySelectorAll('.bz-home-drop-target')) {
      el.classList.remove('bz-home-drop-target');
    }
    const hint = document.querySelector('.bz-home-drop-hint') as HTMLElement | null;
    if (hint) {
      hint.style.display = 'none';
      hint.style.opacity = '0';
    }
  }

  private showGhost(x: number, y: number): void {
    if (!this.ghost) {
      const g = document.createElement('div');
      g.className = 'bz-home-drag-ghost';
      const ic = document.createElement('span');
      ic.className = 'bz-home-drag-ghost-ic';
      setIcon(ic, 'layout-grid');
      const t = document.createElement('span');
      t.className = 'bz-home-drag-ghost-title';
      t.textContent = '入口';
      g.append(ic, t);
      document.body.appendChild(g);
      this.ghost = g;
    }
    this.ghost.style.left = `${x + 14}px`;
    this.ghost.style.top = `${y + 14}px`;
    this.ghost.style.display = 'flex';
  }

  private clearGhost(): void {
    this.ghost?.remove();
    this.ghost = null;
  }

  /* ==================== 迁移 ==================== */

  /** 右栏下拉 / 右键菜单用：公开的形态迁移入口 */
  place(kind: HostKind): Promise<void> {
    // 移动端没有 ribbon/状态栏等原生宿主，命令行切过去会像面板消失；落到浮窗
    if (Platform.isMobile && !['float', 'left', 'right', 'tab'].includes(kind)) kind = 'float';
    return this.migrate(kind);
  }

  private async migrate(kind: HostKind): Promise<void> {
    // 缩略形态（贴边/底栏/岛）没有可见面板，root 可能还不存在；先造出来再搬
    const root = this.panel.ensure();
    if (!root) return;
    const oldLeaf = this.hostLeaf(root);
    switch (kind) {
      case 'left':
      case 'right':
        await this.openSide(kind);
        break;
      case 'tab':
        await this.openTab();
        break;
      case 'bottom':
        this.mountBottom();
        break;
      case 'island':
        this.mountIsland();
        break;
      case 'edge-left':
        this.mountEdge('left');
        break;
      case 'edge-right':
        this.mountEdge('right');
        break;
      case 'ribbon':
        this.mountRibbonEntry();
        break;
      case 'statusbar':
        this.mountStatusbarEntry();
        break;
      case 'header':
        this.mountHeaderEntry();
        break;
      default:
        this.showFloat();
    }
    // 内容已经挂到新宿主后再关旧的原生页：onClose 里 contains(root) 为假，
    // 不会把刚搬走的面板又收回寄存抽屉。
    const nowLeaf = this.hostLeaf(root);
    if (oldLeaf && oldLeaf !== nowLeaf) oldLeaf.detach();
  }

  /* ==================== 持久化 ==================== */

  private persist(): void {
    if (this.saveTimer !== null) window.clearTimeout(this.saveTimer);
    this.saveTimer = window.setTimeout(() => {
      this.saveTimer = null;
      const data: HostData = { kind: this.kind, float: this.floatPos, floatSize: this.floatSize };
      this.plugin.patchCopy(this.copyId, data);
    }, 250);
  }

  /** 切 tab 时把「右上角图标」补到新的激活视图 */
  onActiveLeafChange(): void {
    if (this.kind === 'header') this.installHeaderAction();
  }

  /** 删除整份副本：先关掉它自己的原生页，再摘宿主 */
  destroy(): void {
    for (const leaf of this.app.workspace.getLeavesOfType(this.viewType) as WorkspaceLeaf[]) {
      leaf.detach();
    }
    this.dispose();
  }

  /** 插件卸载：摘掉所有自绘宿主 */
  dispose(): void {
    if (this.saveTimer !== null) {
      window.clearTimeout(this.saveTimer);
      this.saveTimer = null;
    }
    this.removeEsc();
    if (this.tabDragGuard) {
      window.removeEventListener('pointerdown', this.tabDragGuard.pointerdown, true);
      window.removeEventListener('mousedown', this.tabDragGuard.mousedown, true);
      window.removeEventListener('dragstart', this.tabDragGuard.dragstart, true);
      this.tabDragGuard = null;
    }
    this.floatResizeObserver?.disconnect();
    this.floatResizeObserver = null;
    this.clearGhost();
    this.clearZone();
    this.clearPeripheral('bottom', 'island', 'edge', 'ribbon', 'statusbar', 'header');
    this.floatLayer?.remove();
    this.floatLayer = null;
    this.shelf?.remove();
    this.shelf = null;
    this.panel.destroy();
  }
}
