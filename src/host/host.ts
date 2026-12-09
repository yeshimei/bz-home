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
import type { CopyData } from '../main';
import type { BzHomeEntry } from '../registry';
import { t } from '../i18n';
import type { Panel } from '../panel';
import { brandHtml, entryGlyphHtml, formIconHtml } from '../panel';
import { HomeView } from './view';

/**
 * 标签头拖拽守卫：模块级只装一次 window 捕获监听，多份副本共用一套；
 * 认 header 用 WeakMap（键是标签头元素，属主是对应 HostManager），副本销毁即摘引用。
 */
const tabGuardOwners = new WeakMap<HTMLElement, HostManager>();
let tabGuardInstalled = false;

function installTabGuard(): void {
  if (tabGuardInstalled) return;
  tabGuardInstalled = true;
  const headerOf = (target: EventTarget | null): HTMLElement | null => {
    const el = target as Element | null;
    if (!el || typeof el.closest !== 'function') return null;
    const header = el.closest('.workspace-tab-header[data-bz-home-tab="1"]') as HTMLElement | null;
    return header && tabGuardOwners.has(header) ? header : null;
  };
  const ownerOf = (el: HTMLElement): HostManager | undefined => tabGuardOwners.get(el);
  const isCloseButton = (target: EventTarget | null): boolean => {
    const el = target as Element | null;
    return !!el && typeof el.closest === 'function'
      && !!el.closest('.workspace-tab-header-inner-close-button');
  };
  const pointerdown = (e: PointerEvent): void => {
    if (e.button !== 0) return;
    const header = headerOf(e.target);
    if (!header || isCloseButton(e.target)) return;
    const owner = ownerOf(header);
    if (!owner || owner.disposed) return;
    e.stopPropagation();
    owner.beginDrag(e, true);
  };
  const mousedown = (e: MouseEvent): void => {
    if (e.button !== 0) return;
    const header = headerOf(e.target);
    if (!header || isCloseButton(e.target)) return;
    const owner = ownerOf(header);
    if (!owner || owner.disposed) return;
    e.preventDefault();
    e.stopPropagation();
  };
  const dragstart = (e: DragEvent): void => {
    const header = headerOf(e.target);
    if (!header) return;
    const owner = ownerOf(header);
    if (!owner || owner.disposed) return;
    e.preventDefault();
    e.stopPropagation();
  };
  window.addEventListener('pointerdown', pointerdown, true);
  window.addEventListener('mousedown', mousedown, true);
  window.addEventListener('dragstart', dragstart, true);
}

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

/** 形态名的显示文案：KIND_NAME 存中文原键，语言切换时按当前语言取 */
export function kindLabel(kind: HostKind): string {
  return t(KIND_NAME[kind] || '浮窗');
}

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
  /** 拖动引导：已成功拖过一次后永久收起（字段待主代理补进 CopyData） */
  gripHintDone?: boolean;
  /** 引导期内已打开次数（前 3 次常显 grip） */
  gripOpens?: number;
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
    size: { w: number; h: number };
    moved: boolean;
    fromFloat: boolean;
    fromCompact: boolean;
    fromTabHeader: boolean;
    root: HTMLElement;
    /** 缩略形态触发物的矩形：转浮窗前判断是否真的拖出了触发物 */
    sourceRect: DOMRect | null;
  } | null = null;
  /** 标签头 → 它所属的 leaf，window 级拦截时用来认「这块标签是不是我们自己的」 */
  private tabHeaderLeaves = new WeakMap<HTMLElement, WorkspaceLeaf>();
  private tabHeaders = new Set<HTMLElement>();
  /** 模块级守卫回调要判断副本是否已销毁，故对外可见 */
  disposed = false;
  /** 拖动矩形缓存：起手量一次，resize 失效；move 不再逐次 getBoundingClientRect */
  private dragRects: {
    vw: number;
    vh: number;
    status: DOMRect | null;
    left: DOMRect | null;
    right: DOMRect | null;
    leftPane: DOMRect | null;
    rightPane: DOMRect | null;
    ribbon: DOMRect | null;
    tabbar: DOMRect | null;
    /** 主区域当前视图的页眉（view header）；view.addAction 的图标就长在它右端 */
    header: DOMRect | null;
  } | null = null;
  /** pointermove 用 rAF 合并：只处理最后一帧坐标 */
  private dragRaf = 0;
  private pendingMove: { x: number; y: number } | null = null;
  /** 缩略形态拖到空白处的「浮窗 · 松手」提示胶囊 */
  private blankHintEl: HTMLElement | null = null;
  private zone: DropZone | null = null;
  private dropEl: HTMLElement | null = null;
  private dropWashEl: HTMLElement | null = null;
  private dropHintEl: HTMLElement | null = null;
  /** 浮窗拖动时跟着指针的纸片（原型 demo 里那张 84 层的纸） */
  private dragPaper: HTMLElement | null = null;
  private dragPaperRect: { x: number; y: number; w: number; h: number } | null = null;
  /** 纸片当前宽高/圆角：宽高只在落点切换时写，move 帧只动 transform */
  private paperMetrics: { w: number; h: number; radius: string } | null = null;
  /** 首次拖动引导：提示条 2 秒后收起的定时器 */
  private gripHintTimer = 0;
  /** 弹层离场动画定时器：先加 --leaving 再摘 DOM */
  private popLeaveTimer = 0;
  /** 缩略形态点击兼作拖动：拖完的 click 要吞掉，别又展开浮窗 */
  private suppressClickUntil = 0;
  private bottomEl: HTMLElement | null = null;
  private bottomItemsEl: HTMLElement | null = null;
  private bottomHomeEl: HTMLElement | null = null;
  private islandEl: HTMLElement | null = null;
  private islandSubEl: HTMLElement | null = null;
  private statusbarLabelEl: HTMLElement | null = null;
  private edgeEl: HTMLElement | null = null;
  private edgeCloseTimer = 0;
  private ribbonEl: HTMLElement | null = null;
  private statusbarEl: HTMLElement | null = null;
  private headerViews = new Set<unknown>();
  private headerActions: HTMLElement[] = [];
  private saveTimer: number | null = null;
  private escHandler: ((e: KeyboardEvent) => void) | null = null;
  private resizeHandler: (() => void) | null = null;
  /** 缩略形态（底栏 / 岛 / 图标区 / 状态栏 / 页眉）点开时挂在触发物旁的完整面板 */
  private popEl: HTMLElement | null = null;
  private popKind: HostKind | null = null;
  private popOutside: ((e: PointerEvent) => void) | null = null;
  /** 换形态纸片：连点两下时后一次作废前一次 */
  private morphToken = 0;
  private morphEl: HTMLElement | null = null;

  constructor(plugin: BzHomePlugin, panel: Panel, copyId: string) {
    this.plugin = plugin;
    this.panel = panel;
    this.copyId = copyId;
    // 新建副本时 restore() 还没跑，先把持久化的位置/尺寸接住；否则 showFloat 的 persist 会把它写回 null
    const data = plugin.getCopyData(copyId) as HostData;
    if (plugin.restoreFloat) {
      if (data?.float && Number.isFinite(data.float.x) && Number.isFinite(data.float.y)) {
        this.floatPos = { x: data.float.x, y: data.float.y };
      }
      if (data?.floatSize && Number.isFinite(data.floatSize.w) && Number.isFinite(data.floatSize.h)
        && data.floatSize.w >= 300 && data.floatSize.h >= 260) {
        this.floatSize = { w: data.floatSize.w, h: data.floatSize.h };
      }
    }
    const raw = String(data?.kind || '');
    this.kind = (LEGACY_KIND[raw] ?? (raw || 'float')) as HostKind;
    // 底栏按数量降档、72% 上限都跟视口宽度有关；窗口变了要重新排，拖动矩形缓存一并失效
    this.resizeHandler = () => {
      this.dragRects = null;
      this.refreshChrome();
      // 视口变小（缩放 / 窗口收窄）时，开着的浮窗要跟着回到视口内，头和 resize 把手不能飞出去
      if (this.kind === 'float') {
        const root = this.panel.get();
        if (root && this.isVisible()) {
          this.applyFloatSize(root, this.displayFloatSize());
          if (this.floatPos) this.applyFloatPos(root, this.clampFloatPos(root, this.floatPos));
        }
      }
    };
    window.addEventListener('resize', this.resizeHandler);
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
    if (this.plugin.restoreFloat) {
      if (data?.float && Number.isFinite(data.float.x) && Number.isFinite(data.float.y)) {
        this.floatPos = { x: data.float.x, y: data.float.y };
      }
      if (data?.floatSize && Number.isFinite(data.floatSize.w) && Number.isFinite(data.floatSize.h)
        && data.floatSize.w >= 300 && data.floatSize.h >= 260) {
        this.floatSize = { w: data.floatSize.w, h: data.floatSize.h };
      }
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
    // 重启后常驻触发物也轻轻起一次（原型里的 dockRise / islandDrop / railIn / spotPulse）
    if (!['float', 'left', 'right', 'tab'].includes(kind)) this.enter(kind as HostKind);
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
        this.showPop(this.kind);
        return;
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
    if (owner && (owner === 'bottom' || owner === 'island' || owner === 'ribbon' || owner === 'statusbar' || owner === 'header')) {
      this.hidePop();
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
    this.hidePop();
    this.clearPeripheral('bottom', 'island', 'edge', 'ribbon', 'statusbar', 'header');
    this.detachAllLeaves();
    const root = this.panel.ensure();
    const layer = this.ensureFloatLayer();
    layer.appendChild(root);
    if (!root.querySelector('.bz-home-resize')) {
      const corner = document.createElement('i');
      corner.className = 'bz-home-resize';
      root.appendChild(corner);
    }
    layer.style.display = '';
    root.classList.add('bz-home-host--float');
    root.classList.remove('bz-home-host--embedded', 'bz-home-host--edge', 'bz-home-host--pop');
    // 首开也按视口收敛：小视口下标题、关闭/设置钮与右下 resize 把手都必须留在视口内
    this.applyFloatSize(root, this.displayFloatSize());
    // 移动端整屏，桌面留下的坐标不能再用（否则会把面板推出屏幕）
    if (!Platform.isMobile && this.floatPos) this.applyFloatPos(root, this.clampFloatPos(root, this.floatPos));
    else {
      root.classList.remove('bz-home-host--positioned');
      root.style.left = '';
      root.style.top = '';
    }
    this.raiseFloat();
    this.observeFloatResize(root);
    this.panel.setHost('float', kindLabel('float'));
    this.kind = 'float';
    this.persist();
    this.installGrip(root);
    this.installEsc();
    this.plugin.refreshCompanionStates();
    this.panel.render();
    this.armGripHint();
    this.enter('float');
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

  /** 浮窗尺寸按视口收一下：桌面存的是 840×600（与原型一致），手机 390 宽不能照搬；
      首开预设取插件 sizePreset（840 / 720 / 跟随上次），再用视口夹住。 */
  private displayFloatSize(): { w: number; h: number } {
    // 移动端浮窗就是整屏：别把桌面存的 840×600 或内联尺寸带进来
    if (Platform.isMobile) return { w: window.innerWidth, h: window.innerHeight };
    const preset = this.plugin.sizePreset;
    const base = preset === '720'
      ? (this.floatSize ?? { w: 720, h: 520 })
      : (this.floatSize ?? { w: 840, h: 600 });
    // 留出关闭/设置钮与右下 resize 把手的余量：左右各 24，上下 72
    const maxW = Math.max(300, window.innerWidth - 48);
    const maxH = Math.max(260, window.innerHeight - 72);
    return { w: Math.min(base.w, maxW), h: Math.min(base.h, maxH) };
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
    const w = r.width || 840;
    const h = r.height || 600;
    const maxX = Math.max(8, window.innerWidth - w - 8);
    const maxY = Math.max(8, window.innerHeight - h - 8);
    return {
      x: Math.min(Math.max(8, pos.x), maxX),
      y: Math.min(Math.max(8, pos.y), maxY),
    };
  }

  /* ==================== 原生侧栏 / 标签页 ==================== */

  async openSide(side: 'left' | 'right'): Promise<void> {
    this.hidePop();
    this.clearPeripheral('bottom', 'island', 'edge', 'ribbon', 'statusbar', 'header');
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
    this.hidePop();
    this.clearPeripheral('bottom', 'island', 'edge', 'ribbon', 'statusbar', 'header');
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
    this.panel.setHost('tab', kindLabel('tab'));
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
    this.hidePop();
    const root = this.panel.ensure();
    if (root.parentElement !== view.contentEl) view.contentEl.appendChild(root);
    root.classList.add('bz-home-host--embedded');
    root.classList.remove('bz-home-host--float', 'bz-home-host--positioned', 'bz-home-host--edge', 'bz-home-host--pop');
    root.style.left = '';
    root.style.top = '';
    this.clearFloatSize(root);
    this.hideFloat();
    this.installGrip(root);
    const leaf = (view as unknown as { leaf?: WorkspaceLeaf }).leaf;
    this.kind = leaf ? (this.sideOf(leaf) ?? 'tab') : 'tab';
    const isTab = this.kind === 'tab';
    // 标签页与侧栏页的容器留白不同：标签页照着原型 .pane--tab 的 24/36/18 与 960 居中
    view.contentEl.classList.toggle('bz-home-view-content--tab', isTab);
    view.contentEl.classList.toggle('bz-home-view-content--side', !isTab);
    if (leaf) this.bindTabHeader(leaf);
    this.panel.setHost(this.kind, kindLabel(this.kind));
    this.plugin.refreshCompanionStates();
    this.panel.render();
    this.armGripHint();
    this.enter(this.kind);
    if (leaf && isTab) this.glowTabHeader(leaf);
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
    if (this.bottomEl?.isConnected) {
      this.syncBottomItems();
      return;
    }
    const dock = document.createElement('div');
    dock.className = 'bz-home-bottom';
    const grip = document.createElement('button');
    grip.type = 'button';
    grip.className = 'bz-home-bottom-grip';
    grip.title = t('拖动换形态');
    grip.setAttribute('aria-label', t('拖动换形态'));
    grip.innerHTML = formIconHtml('grip', 14);
    this.bindCompactDrag(grip);
    const items = document.createElement('div');
    items.className = 'bz-home-bottom-items';
    const div = document.createElement('i');
    div.className = 'bz-home-bottom-div';
    const home = document.createElement('button');
    home.type = 'button';
    home.className = 'bz-home-bottom-home bz-home-pop-trigger';
    home.title = t('入口');
    home.setAttribute('aria-label', t('入口'));
    home.innerHTML = `<span class="bz-home-bottom-brand">${brandHtml(15)}</span><span class="bz-home-bottom-txt">${t('入口')}</span>`
      + '<span class="bz-home-tdots"><i></i><i></i><i></i></span>';
    home.addEventListener('click', (ev) => {
      ev.stopPropagation();
      if (!this.clickAllowed()) return;
      this.togglePop('bottom');
    });
    dock.append(grip, items, div, home);
    document.body.appendChild(dock);
    this.bottomEl = dock;
    this.bottomItemsEl = items;
    this.bottomHomeEl = home;
    this.kind = 'bottom';
    this.syncBottomItems();
    this.persist();
  }

  /**
   * 底栏入口封顶：可见入口最多 12 个；≤7 用 40px、8–12 用 34px，
   * 空间不够再 2px 一档往下让，但不低于 28px；第 13 个起全部进末尾「⋯」，点开完整面板。
   */
  private syncBottomItems(): void {
    const dock = this.bottomEl;
    const items = this.bottomItemsEl;
    if (!dock || !items || !dock.isConnected) return;
    const entries = this.plugin.entriesFor(this.copyId);
    const count = entries.length;
    const limit = Math.min(count, 12);
    const maxWidth = Math.max(240, Math.floor(window.innerWidth * 0.72));
    dock.style.maxWidth = `${maxWidth}px`;

    const gripW = 20;
    const homeW = this.bottomHomeEl?.offsetWidth || 82;
    const fixed = 18 + 5 * 3 + 9 + gripW + homeW; // padding + dock gap + 分隔线 + 把手 + 入口
    const fitFor = (size: number): number => Math.max(1, Math.floor((maxWidth - fixed + 4) / (size + 4)));
    let size = count <= 7 ? 40 : 34;
    let fit = fitFor(size);
    while (fit < limit && size > 28) {
      size -= 2;
      fit = fitFor(size);
    }
    dock.style.setProperty('--bz-dock-item', `${size}px`);

    items.innerHTML = '';
    for (const e of entries.slice(0, limit)) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'bz-home-bottom-item';
      btn.dataset.tip = e.name;
      btn.setAttribute('aria-label', e.name);
      if (e.color) btn.style.color = e.color;
      btn.innerHTML = entryGlyphHtml(e, Math.max(12, Math.round(size * 0.5)));
      this.mountLucide(btn);
      btn.addEventListener('click', (ev) => {
        ev.stopPropagation();
        this.runEntry(e);
      });
      items.appendChild(btn);
    }
    if (limit < count) {
      const more = document.createElement('button');
      more.type = 'button';
      more.className = 'bz-home-bottom-item bz-home-bottom-more';
      more.dataset.tip = t('还有 {n} 个入口 · 点开完整面板', { n: count - limit });
      more.setAttribute('aria-label', t('还有 {n} 个入口', { n: count - limit }));
      more.textContent = '⋯';
      more.addEventListener('click', (ev) => {
        ev.stopPropagation();
        if (!this.clickAllowed()) return;
        this.showPop('bottom');
      });
      items.appendChild(more);
    }
  }

  /** 入口增删 / 时间线变动后，缩略形态上的计数与底栏排布跟着刷新 */
  refreshChrome(): void {
    if (this.kind === 'bottom') this.syncBottomItems();
    if (this.kind === 'island' && this.islandSubEl) {
      const hot = this.plugin.hotCount(this.copyId);
      this.islandSubEl.textContent = hot > 0 ? t('{n} 个域有动静', { n: hot }) : t('今天还没有动静');
    }
    if (this.kind === 'statusbar' && this.statusbarLabelEl) {
      this.statusbarLabelEl.textContent = t('入口 {n}', { n: this.plugin.entriesFor(this.copyId).length });
    }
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
    island.className = 'bz-home-island bz-home-pop-trigger';
    island.title = t('入口');
    island.setAttribute('role', 'button');
    island.setAttribute('aria-label', t('入口'));
    const dots = document.createElement('span');
    dots.className = 'bz-home-tdots bz-home-island-dots';
    for (let i = 0; i < 3; i += 1) dots.appendChild(document.createElement('i'));
    const time = document.createElement('span');
    time.className = 'bz-home-island-time';
    const now = new Date();
    time.textContent = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    const sub = document.createElement('span');
    sub.className = 'bz-home-island-sub';
    const hot = this.plugin.hotCount(this.copyId);
    sub.textContent = hot > 0 ? t('{n} 个域有动静', { n: hot }) : t('今天还没有动静');
    island.append(dots, time, sub);
    this.islandSubEl = sub;
    island.addEventListener('click', () => {
      if (!this.clickAllowed()) return;
      this.togglePop('island');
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
    rail.setAttribute('aria-label', t('入口（拖动换形态）'));
    rail.title = t('入口 · 拖动换形态');
    const dots = document.createElement('span');
    dots.className = 'bz-home-edge-dots';
    for (let i = 0; i < 3; i += 1) {
      const dot = document.createElement('i');
      dots.appendChild(dot);
    }
    const cap = document.createElement('span');
    cap.className = 'bz-home-edge-cap';
    cap.innerHTML = formIconHtml(side === 'left' ? 'chevRight' : 'chevLeft', 10);
    rail.append(dots, cap);
    const panel = document.createElement('div');
    panel.className = 'bz-home-edge-panel bzhm-noscroll';
    edge.append(rail, panel);
    document.body.appendChild(edge);
    this.edgeEl = edge;

    const open = (): void => {
      window.clearTimeout(this.edgeCloseTimer);
      if (edge.classList.contains('bz-home-edge--open')) return;
      this.hidePop();
      edge.classList.add('bz-home-edge--open');
      const root = this.panel.ensure();
      if (root.parentElement !== panel) {
        root.classList.add('bz-home-host--edge');
        root.classList.remove('bz-home-host--float', 'bz-home-host--positioned', 'bz-home-host--pop');
        root.style.left = '';
        root.style.top = '';
        this.clearFloatSize(root);
        panel.appendChild(root);
        this.hideFloat();
        this.installGrip(root);
        this.installEsc();
        this.panel.setHost(side === 'left' ? 'edge-left' : 'edge-right', kindLabel(side === 'left' ? 'edge-left' : 'edge-right'));
        this.plugin.refreshCompanionStates();
        this.panel.render();
      }
    };
    const scheduleClose = (): void => {
      window.clearTimeout(this.edgeCloseTimer);
      this.edgeCloseTimer = window.setTimeout(() => edge.classList.remove('bz-home-edge--open'), 620);
    };
    if (this.plugin.hoverExpand) rail.addEventListener('mouseenter', open);
    rail.addEventListener('click', () => {
      if (!this.clickAllowed()) return;
      // 悬停已经展开时，这一下点击不该反手收起（鼠标移开才收）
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
    this.hidePop();
    edge.classList.add('bz-home-edge--open');
    const panel = edge.querySelector('.bz-home-edge-panel') as HTMLElement | null;
    if (!panel) return;
    const root = this.panel.ensure();
    if (root.parentElement !== panel) {
      root.classList.add('bz-home-host--edge');
      root.classList.remove('bz-home-host--float', 'bz-home-host--positioned', 'bz-home-host--pop');
      root.style.left = '';
      root.style.top = '';
      this.clearFloatSize(root);
      panel.appendChild(root);
      this.installGrip(root);
      this.panel.setHost(this.kind === 'edge-right' ? 'edge-right' : 'edge-left', kindLabel(this.kind === 'edge-right' ? 'edge-right' : 'edge-left'));
      this.plugin.refreshCompanionStates();
      this.panel.render();
    }
    this.installEsc();
  }

  /* ==================== 图标入口（ribbon / 状态栏 / 右上角） ==================== */

  mountRibbonEntry(): void {
    this.markActive();
    this.detachAllLeaves();
    this.clearPeripheral('bottom', 'island', 'edge', 'statusbar', 'header');
    this.hideFloat();
    this.hidePanel();
    if (!this.ribbonEl) {
      this.ribbonEl = this.plugin.addRibbonIcon('layout-grid', t('入口'), () => {
        if (!this.clickAllowed()) return;
        this.togglePop('ribbon');
      });
      this.ribbonEl.classList.add('bz-home-ribbon', 'bz-home-pop-trigger');
      this.ribbonEl.innerHTML = brandHtml(18);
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
      el.addClass('bz-home-statusbar', 'bz-home-pop-trigger');
      const ic = el.createSpan({ cls: 'bz-home-statusbar-ic' });
      ic.innerHTML = brandHtml(13);
      const label = el.createSpan({ text: t('入口 {n}', { n: this.plugin.entriesFor(this.copyId).length }), cls: 'bz-home-statusbar-label' });
      this.statusbarLabelEl = label;
      el.title = t('入口（拖动换形态）');
      el.addEventListener('click', () => {
        if (!this.clickAllowed()) return;
        this.togglePop('statusbar');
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
    const el = view.addAction('layout-grid', t('入口'), () => {
      if (!this.clickAllowed()) return;
      this.togglePop('header');
    });
    if (el) {
      el.classList.add('bz-home-header-action', 'bz-home-pop-trigger');
      el.innerHTML = brandHtml(18);
      // 原型 .tact-entry 在最右、… 之后
      if (el.parentElement) el.parentElement.appendChild(el);
      this.headerActions.push(el);
      this.bindCompactDrag(el);
      el.setAttribute('title', t('入口（拖动换形态）'));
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
      console.error('[bz-home] entry failed', entry.id, e);
    }
    if (!ok) new Notice(t('「{name}」暂时不可用', { name: entry.name }));
    this.dismissForNavigation();
  }

  /** 打开内容后让出位置：浮窗/贴边收起；侧栏页、标签页留着，内容在新标签里打开 */
  private dismissForNavigation(): void {
    const root = this.panel.get();
    if (!root) return;
    const owner = this.ownerOf(root);
    if (owner === 'float') this.hideFloat();
    else if (owner === 'bottom' || owner === 'island' || owner === 'ribbon' || owner === 'statusbar' || owner === 'header') {
      this.hidePop();
    }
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
      } else if (kind === 'ribbon') {
        this.removeRibbonAction();
        if (this.ribbonEl) {
          this.ribbonEl.remove();
          this.ribbonEl = null;
        }
      } else if (kind === 'statusbar' && this.statusbarEl) {
        this.statusbarEl.remove();
        this.statusbarEl = null;
        this.statusbarLabelEl = null;
      } else if (kind === 'header') {
        for (const el of this.headerActions) el.remove();
        this.headerActions = [];
        this.headerViews.clear();
      }
    }
  }

  /**
   * 图标区停靠后把这枚还给原生栏（原型改动 05）。
   * addRibbonIcon 返回的只是元素，直接 remove 只是 DOM 没了，action 还留在 leftRibbon.items 里，
   * 重载后会重新长出来；必须调内部 removeRibbonAction(pluginId:title) 才算真移除。
   */
  private removeRibbonAction(): void {
    const left = (this.app.workspace as unknown as {
      leftRibbon?: { removeRibbonAction?: (id: string) => void };
    })?.leftRibbon;
    if (!left?.removeRibbonAction) return;
    try {
      left.removeRibbonAction(`${this.plugin.manifest.id}:${t('入口')}`);
    } catch {
      /* 内部 API 变动时静默：至少 DOM 已经摘掉 */
    }
  }

  /** 面板根当前挂在哪种宿主里 */
  private ownerOf(root: HTMLElement): HostKind | null {
    if (root.closest('.bz-home-pop-layer')) return this.popKind ?? this.kind;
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
      // 纸感设置层 / 添加层开着时同理：Esc 只关当前这一层，面板留在原地
      if (document.querySelector('.bzhm-mdl-layer')) return;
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
    this.tabHeaders.add(el);
    tabGuardOwners.set(el, this);
    installTabGuard();
    if (el.dataset.bzDragBound === '1') return;
    el.dataset.bzDragBound = '1';
    el.dataset.bzHomeTab = '1';
    el.setAttribute('title', t('拖动标签换形态'));
    // 双保险：有些版本会重新把标签头设成可拖，窗口级 dragstart 拦截仍兜底
    el.setAttribute('draggable', 'false');
  }

  /** 缩略形态：整个入口都能拖，点一下仍是原来的展开/打开行为 */
  private bindCompactDrag(el: HTMLElement | null | undefined): void {
    if (!el || el.dataset.bzCompactDrag === '1') return;
    el.dataset.bzCompactDrag = '1';
    el.classList.add('bz-home-draggable');
    el.setAttribute('draggable', 'false');
    if (!el.getAttribute('title')) el.setAttribute('title', t('入口（拖动换形态）'));
    // 捕获阶段先拿 pointerdown：页眉图标由 Obsidian 的 addAction 创建，
    // 它自己的点击监听在冒泡阶段，不会影响这里的拖动起手。
    el.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      try {
        el.setPointerCapture?.(e.pointerId);
      } catch {
        /* 合成事件 / 指针已释放：window 监听仍能完成拖动 */
      }
      this.beginDrag(e, false, true);
    }, { capture: true });
  }

  /** 拖完缩略形态后，浏览器还会补一个 click；这个窗口内吞掉 */
  private clickAllowed(): boolean {
    return Date.now() >= this.suppressClickUntil;
  }

  /** 面板图标表之外的入口图标仍用 Obsidian 自带的 Lucide */
  private mountLucide(el: HTMLElement): void {
    for (const node of Array.from(el.querySelectorAll<HTMLElement>('[data-bz-lucide]'))) {
      setIcon(node, node.dataset.bzLucide || 'box');
    }
  }

  /* ==================== 缩略形态：触发物旁弹出完整面板 ==================== */

  private isPopOpen(): boolean {
    return !!this.popEl?.isConnected;
  }

  private showPop(kind: HostKind): void {
    this.markActive();
    this.hidePop();
    this.hideFloat();
    this.detachAllLeaves();
    if (kind === 'bottom' && !this.bottomEl?.isConnected) this.mountBottom();
    else if (kind === 'island' && !this.islandEl?.isConnected) this.mountIsland();
    else if (kind === 'ribbon' && !this.ribbonEl?.isConnected) this.mountRibbonEntry();
    else if (kind === 'statusbar' && !this.statusbarEl?.isConnected) this.mountStatusbarEntry();
    else if (kind === 'header' && this.headerActions.length === 0) this.mountHeaderEntry();

    const layer = document.createElement('div');
    layer.className = `bz-home-pop-layer bz-home-pop-layer--${kind} bzhm-noscroll`;
    const root = this.panel.ensure();
    layer.appendChild(root);
    document.body.appendChild(layer);
    root.classList.add('bz-home-host--pop');
    root.classList.remove('bz-home-host--float', 'bz-home-host--embedded', 'bz-home-host--edge', 'bz-home-host--positioned');
    root.style.left = '';
    root.style.top = '';
    this.clearFloatSize(root);
    this.panel.setHost(kind, kindLabel(kind));
    this.kind = kind;
    this.popEl = layer;
    this.popKind = kind;
    this.persist();
    this.installGrip(root);
    this.installEsc();
    this.plugin.refreshCompanionStates();
    this.panel.render();
    this.armGripHint();
    this.bindPopOutside();
  }

  private hidePop(): void {
    if (this.popOutside) {
      document.removeEventListener('pointerdown', this.popOutside, true);
      this.popOutside = null;
    }
    // 上一轮离场还没走完：先把旧层摘掉，避免残影叠在新层上
    if (this.popLeaveTimer) {
      window.clearTimeout(this.popLeaveTimer);
      this.popLeaveTimer = 0;
      this.popEl?.remove();
    }
    const layer = this.popEl;
    if (!layer) return;
    const root = this.panel.get();
    const animate = !!root && root.classList.contains('bz-home-host--pop')
      && this.plugin.effectiveMotion !== 'off';
    this.popEl = null;
    this.popKind = null;
    this.removeEsc();
    if (!animate) {
      layer.remove();
      this.hidePanel();
      return;
    }
    // 先加 --leaving 播离场淡入反向，动画结束再摘 DOM、把面板收回寄存抽屉
    root.classList.add('bz-home-host--pop--leaving');
    this.popLeaveTimer = window.setTimeout(() => {
      this.popLeaveTimer = 0;
      layer.remove();
      root.classList.remove('bz-home-host--pop', 'bz-home-host--pop--leaving');
      this.hidePanel();
    }, 160);
  }

  private togglePop(kind: HostKind): void {
    if (this.isPopOpen()) {
      this.hidePop();
      return;
    }
    this.showPop(kind);
  }

  private bindPopOutside(): void {
    if (this.popOutside) return;
    this.popOutside = (e: PointerEvent): void => {
      if (!this.popEl?.isConnected) return;
      const target = e.target as Element | null;
      if (!target) return;
      if (this.popEl.contains(target)) return;
      if (target.closest('.bzhm-fmenu')) return;
      if (target.closest('.bz-home-pop-trigger')) return;
      this.hidePop();
    };
    document.addEventListener('pointerdown', this.popOutside, true);
  }

  /** 直接打开（没有旧面板可量）时按落点方向入场；换形态走纸片，不走这里。
   *  与原型一致：左/右/标签页动的是「页」，底栏/岛/贴边/三枚小图标动的是触发物本身，
   *  浮窗与弹层直接出现（原型里它们的入场靠纸片 ghost）。 */
  private enter(kind: HostKind): void {
    const root = this.panel.get();
    if (root) {
      for (const cls of Array.from(root.classList)) {
        if (cls.startsWith('bz-home-host--enter-')) root.classList.remove(cls);
      }
    }
    this.settleNote(kind);
    if (kind === 'bottom' || kind === 'island' || kind === 'edge-left' || kind === 'edge-right'
      || kind === 'ribbon' || kind === 'statusbar' || kind === 'header') {
      this.enterTrigger(kind);
      return;
    }
    if (kind === 'float' || !root) return;
    void root.offsetWidth;
    root.classList.add(`bz-home-host--enter-${kind}`);
  }

  /** 原型里正文会跟着形态变一下：左/右栏页推 12px，其余形态轻微下沉一次 */
  private settleNote(kind: HostKind): void {
    if (kind === 'tab') return;
    const leaf = this.mainLeaf();
    const view = leaf?.view as unknown as { getViewType?: () => string; contentEl?: HTMLElement } | null;
    if (!view || view.getViewType?.() !== 'markdown' || !view.contentEl) return;
    const el = view.contentEl;
    const cls = kind === 'left' ? 'bz-home-note-settle-r'
      : kind === 'right' ? 'bz-home-note-settle-l'
        : 'bz-home-note-sink';
    el.classList.remove('bz-home-note-sink', 'bz-home-note-settle-l', 'bz-home-note-settle-r');
    void el.offsetWidth;
    el.classList.add(cls);
    const done = (): void => { el.classList.remove(cls); };
    el.addEventListener('animationend', done, { once: true });
  }

  /** 触发物自己的入场：dockRise / islandDrop / railInL·R / spotPulse(.62s) */
  private enterTrigger(kind: HostKind): void {
    let el: HTMLElement | null = null;
    if (kind === 'bottom') el = this.bottomEl;
    else if (kind === 'island') el = this.islandEl;
    else if (kind === 'edge-left' || kind === 'edge-right') {
      el = this.edgeEl?.querySelector<HTMLElement>('.bz-home-edge-rail') ?? null;
    } else if (kind === 'ribbon') el = this.ribbonEl;
    else if (kind === 'statusbar') el = this.statusbarEl;
    else if (kind === 'header') el = this.headerActions[this.headerActions.length - 1] ?? null;
    if (!el) return;
    const cls = `bz-home-trigger-enter--${kind}`;
    el.classList.remove(cls);
    void el.offsetWidth;
    el.classList.add(cls);
    const done = (): void => { el?.classList.remove(cls); };
    el.addEventListener('animationend', done, { once: true });
  }

  /** 标签页进场时给标签头一道紫色内发光（原型 tabGlow） */
  private glowTabHeader(leaf: WorkspaceLeaf): void {
    // 视图 onOpen 时标签头可能还没换成本 leaf 的；等两帧再取一次，取不到就 120ms 兜底
    const run = () => {
      const el = (leaf as unknown as { tabHeaderEl?: HTMLElement }).tabHeaderEl;
      if (!el || !el.isConnected) return;
      el.classList.remove('bz-home-tab-glow');
      void el.offsetWidth;
      el.classList.add('bz-home-tab-glow');
      window.setTimeout(() => el.classList.remove('bz-home-tab-glow'), 760);
    };
    requestAnimationFrame(() => requestAnimationFrame(run));
    window.setTimeout(run, 120);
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

  /* ---------- 首次拖动引导 ---------- */

  private get hintData(): HostData {
    return this.plugin.getCopyData(this.copyId) as HostData;
  }

  /** 前 3 次打开：grip 常显 60%，下方浮一条 2 秒提示；成功拖过一次后永久收起 */
  private armGripHint(): void {
    if (Platform.isMobile || this.disposed) return;
    /* 侧栏 / 标签页里的面板很窄，浮条会压住头行；这些形态靠 grip 的 title 提示即可 */
    if (this.kind !== 'float') return;
    if (this.hintData.gripHintDone) return;
    const root = this.panel.get();
    if (!root) return;
    const opens = (this.hintData.gripOpens ?? 0) + 1;
    if (opens > 3) return;
    this.plugin.patchCopy(this.copyId, { gripOpens: opens } as Partial<CopyData>);
    this.ensureGripTip(root);
    root.classList.add('bz-home-grip-hint', 'bz-home-grip-hint-tip');
    if (this.gripHintTimer) window.clearTimeout(this.gripHintTimer);
    this.gripHintTimer = window.setTimeout(() => {
      this.gripHintTimer = 0;
      root.classList.remove('bz-home-grip-hint-tip');
    }, 2000);
  }

  private ensureGripTip(root: HTMLElement): HTMLElement {
    let tip = root.querySelector<HTMLElement>('.bz-home-grip-tip');
    if (!tip) {
      tip = document.createElement('div');
      tip.className = 'bz-home-grip-tip';
      tip.textContent = t('拖住这里，停靠到任意位置');
      root.appendChild(tip);
    }
    return tip;
  }

  /** 成功停靠一次后收起引导；状态写进副本数据 */
  private markGripHintDone(): void {
    if (this.hintData.gripHintDone) return;
    this.plugin.patchCopy(this.copyId, { gripHintDone: true } as Partial<CopyData>);
    const root = this.panel.get();
    root?.classList.remove('bz-home-grip-hint', 'bz-home-grip-hint-tip');
  }

  /** 设置页「再看一次引导」入口：重置状态并立刻把提示显示一次 */
  replayGripHint(): void {
    this.plugin.patchCopy(this.copyId, { gripHintDone: false, gripOpens: 0 } as Partial<CopyData>);
    const root = this.panel.get();
    if (!root || Platform.isMobile) return;
    this.ensureGripTip(root);
    root.classList.add('bz-home-grip-hint', 'bz-home-grip-hint-tip');
    if (this.gripHintTimer) window.clearTimeout(this.gripHintTimer);
    this.gripHintTimer = window.setTimeout(() => {
      this.gripHintTimer = 0;
      root.classList.remove('bz-home-grip-hint-tip');
    }, 2000);
  }

  beginDrag(e: PointerEvent, fromTabHeader = false, fromCompact = false): void {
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
    const sourceEl = fromCompact ? (e.currentTarget as HTMLElement | null) : null;
    const sourceRect = sourceEl?.getBoundingClientRect() ?? null;
    const fromFloat = !fromCompact && !!root.closest('.bz-home-float-layer');
    this.drag = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      origin: { x: rect.left, y: rect.top },
      size: { w: rect.width, h: rect.height },
      moved: false,
      fromFloat,
      fromCompact,
      fromTabHeader,
      root,
      sourceRect,
    };
    // 起手清空上一帧缓存：矩形重新量，rAF 挂账清零，空白提示收回
    this.dragRects = null;
    this.pendingMove = null;
    if (this.dragRaf) { cancelAnimationFrame(this.dragRaf); this.dragRaf = 0; }
    this.clearBlankHint();
    if (fromFloat) {
      // 原型：浮窗原地淡下去，一张纸片跟着指针；松手落在别处就是换位置，落在落点就停靠
      root.classList.add('bz-home-host--dragging', 'bz-home-host--drag-ghost');
      this.showDragPaper(rect);
    } else {
      root.classList.add('bz-home-host--dragging-out');
    }
    const move = (ev: PointerEvent): void => this.queueMove(ev);
    const up = (ev: PointerEvent): void => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
      if (this.dragRaf) { cancelAnimationFrame(this.dragRaf); this.dragRaf = 0; }
      this.pendingMove = null;
      void this.onDragEnd(ev);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
  }

  /** pointermove 高频回调：只挂最后一帧坐标，rAF 里合并跑落点判定与纸片位移 */
  private queueMove(e: PointerEvent): void {
    this.pendingMove = { x: e.clientX, y: e.clientY };
    if (this.dragRaf) return;
    this.dragRaf = requestAnimationFrame(() => {
      this.dragRaf = 0;
      const p = this.pendingMove;
      this.pendingMove = null;
      if (p) this.onDragMove(p.x, p.y);
    });
  }

  private onDragMove(x: number, y: number): void {
    const st = this.drag;
    if (!st) return;
    const dx = x - st.startX;
    const dy = y - st.startY;
    // 触发阈值 8px：手抖几像素不进入拖动
    if (!st.moved && Math.hypot(dx, dy) < 8) return;
    st.moved = true;
    if (st.fromFloat) {
      const px = Math.max(8, Math.min(window.innerWidth - 80, st.origin.x + dx));
      const py = Math.max(8, Math.min(window.innerHeight - 60, st.origin.y + dy));
      const zoneNow = this.hitTest(x, y);
      // 指到有形状的落点，纸片先替目标占位；否则纸片就是浮窗的新位置
      if (zoneNow?.rect && zoneNow.rect.height >= 200) {
        const r = zoneNow.rect;
        const radius = zoneNow.kind === 'left' || zoneNow.kind === 'right' ? '0px' : '18px';
        this.positionDragPaper(r.left, r.top, r.width, r.height, radius);
      } else {
        this.positionDragPaper(px, py, st.size.w, st.size.h, '18px');
      }
    } else {
      this.showGhost(x, y);
      // 缩略形态拖到空白处：只有真正拖出触发物 24px 以上才提示可转浮窗
      if (this.outsideSource(x, y) >= 24) this.showBlankHint(x, y);
      else this.clearBlankHint();
    }
    const zone = this.hitTest(x, y);
    if (zone?.kind !== this.zone?.kind) this.setZone(zone, x, y);
    else if (zone) this.positionHint(x, y);
  }

  /** 指针离触发物矩形的距离（px）；量不到矩形就退回离起手点的距离 */
  private outsideSource(x: number, y: number): number {
    const st = this.drag;
    const r = st?.sourceRect;
    if (!r) return st ? Math.hypot(x - st.startX, y - st.startY) : 0;
    const ox = x < r.left ? r.left - x : x > r.right ? x - r.right : 0;
    const oy = y < r.top ? r.top - y : y > r.bottom ? y - r.bottom : 0;
    return Math.hypot(ox, oy);
  }

  /** 浮窗拖动时的纸片：和换形态的那张同一套皮（.bz-home-motion-ghost） */
  private showDragPaper(rect: DOMRect): void {
    this.clearDragPaper();
    const paper = document.createElement('div');
    paper.className = 'bz-home-motion-ghost';
    paper.style.left = '0px';
    paper.style.top = '0px';
    paper.style.transformOrigin = 'top left';
    paper.style.willChange = 'transform';
    paper.innerHTML = `<span class="bz-home-mg-grip"></span><span class="bz-home-mg-brand">${brandHtml(18)}</span>`
      + `<span class="bz-home-mg-label">${this.ghostLabel()}</span>`;
    document.body.appendChild(paper);
    this.dragPaper = paper;
    const panelEl = this.panel.get()?.querySelector<HTMLElement>('.bzhm-panel');
    const radius = panelEl ? getComputedStyle(panelEl).borderRadius : '18px';
    this.positionDragPaper(rect.left, rect.top, rect.width, rect.height, radius);
  }

  /**
   * 纸片位移：固定在 0,0，宽高/圆角只在落点切换时写一次，move 帧只动 transform。
   * transform-origin 固定 top left，translate3d 跟手，不走 left/top 布局属性。
   */
  private positionDragPaper(x: number, y: number, w: number, h: number, radius: string): void {
    const paper = this.dragPaper;
    if (!paper) return;
    const m = this.paperMetrics;
    if (!m || Math.abs(m.w - w) > 1 || Math.abs(m.h - h) > 1 || m.radius !== radius) {
      paper.style.width = `${Math.round(w)}px`;
      paper.style.height = `${Math.round(h)}px`;
      paper.style.borderRadius = radius;
      this.paperMetrics = { w, h, radius };
    }
    paper.style.transform = `translate3d(${Math.round(x)}px, ${Math.round(y)}px, 0)`;
    this.dragPaperRect = { x, y, w, h };
  }

  private clearDragPaper(): void {
    this.dragPaper?.remove();
    this.dragPaper = null;
    this.dragPaperRect = null;
    this.paperMetrics = null;
  }

  private fadeDragPaper(): void {
    const paper = this.dragPaper;
    if (!paper) return;
    this.dragPaper = null;
    if (this.plugin.effectiveMotion === 'off') {
      paper.remove();
      return;
    }
    paper.style.transition = 'opacity var(--bzhm-dur-1, 120ms) ease';
    paper.style.opacity = '0';
    window.setTimeout(() => paper.remove(), 320);
  }

  private async onDragEnd(e: PointerEvent): Promise<void> {
    const st = this.drag;
    this.drag = null;
    if (!st) return;
    const zone = this.zone;
    const endX = e.clientX;
    const endY = e.clientY;
    this.clearGhost();
    this.clearBlankHint();
    this.clearZone();
    st.root.classList.remove('bz-home-host--dragging', 'bz-home-host--dragging-out', 'bz-home-host--drag-ghost');
    if (!st.moved) {
      this.clearDragPaper();
      return; // 单击横杠不搬家
    }
    if (st.fromCompact) this.suppressClickUntil = Date.now() + 350;
    if (st.fromFloat) {
      const paper = this.dragPaperRect;
      if (zone) {
        // 纸片已经替目标占好位，直接长出真面板，纸片淡出（原型 demo 的落地）
        await this.migrate(zone.kind, true);
        this.markGripHintDone();
        this.fadeDragPaper();
        return;
      }
      this.clearDragPaper();
      if (paper) {
        const x = Math.max(8, Math.min(window.innerWidth - 80, paper.x));
        const y = Math.max(8, Math.min(window.innerHeight - 60, paper.y));
        this.floatPos = { x, y };
        this.applyFloatPos(st.root, this.floatPos);
      }
      this.persist();
      return;
    }
    if (!zone) {
      // 缩略形态：只有真正拖出触发物 24px 以上、落到空白处才转浮窗；否则保持原形态并轻提示
      if (this.outsideSourceAt(st, endX, endY) >= 24) {
        this.showFloat();
        this.markGripHintDone();
      } else {
        new Notice(t('已保持原形态：拖住面板，停到底栏、侧栏等落点'));
      }
      return;
    }
    await this.migrate(zone.kind);
    this.markGripHintDone();
  }

  /** 松手点离触发物矩形的距离（与拖动中同一口径） */
  private outsideSourceAt(st: NonNullable<HostManager['drag']>, x: number, y: number): number {
    const r = st.sourceRect;
    if (!r) return Math.hypot(x - st.startX, y - st.startY);
    const ox = x < r.left ? r.left - x : x > r.right ? x - r.right : 0;
    const oy = y < r.top ? r.top - y : y > r.bottom ? y - r.bottom : 0;
    return Math.hypot(ox, oy);
  }

  /** 空白处的「浮窗 · 松手」落点胶囊：只在缩略形态拖出触发物后出现 */
  private showBlankHint(x: number, y: number): void {
    if (this.blankHintEl?.isConnected) {
      this.positionHintEl(this.blankHintEl, x, y);
      return;
    }
    const hint = document.createElement('div');
    hint.className = 'bz-home-drop-hint bz-home-blank-hint';
    hint.appendChild(this.dropPill('float', false, false));
    document.body.appendChild(hint);
    this.blankHintEl = hint;
    this.positionHintEl(hint, x, y);
  }

  private clearBlankHint(): void {
    this.blankHintEl?.remove();
    this.blankHintEl = null;
  }

  private positionHintEl(el: HTMLElement, x: number, y: number): void {
    el.style.left = `${x}px`;
    el.style.top = `${y - 34}px`;
    el.style.transform = 'translate(-50%, -100%)';
  }

  /** 起手量一次各落点矩形与视口尺寸；resize 时缓存失效，move 帧不再逐次 getBoundingClientRect */
  private ensureDragRects(): NonNullable<HostManager['dragRects']> {
    if (this.dragRects) return this.dragRects;
    const q = (sel: string): HTMLElement | null => document.querySelector(sel) as HTMLElement | null;
    const rectOf = (el: HTMLElement | null): DOMRect | null => {
      if (!el || !el.isConnected) return null;
      const r = el.getBoundingClientRect();
      if (r.width < 2 || r.height < 2) return null;
      return r;
    };
    this.dragRects = {
      vw: window.innerWidth,
      vh: window.innerHeight,
      status: rectOf(q('.status-bar')),
      left: rectOf(q('.workspace-split.mod-left-split')),
      right: rectOf(q('.workspace-split.mod-right-split')),
      leftPane: rectOf(q('.workspace-split.mod-left-split .workspace-tab-container')),
      rightPane: rectOf(q('.workspace-split.mod-right-split .workspace-tab-container')),
      ribbon: rectOf(q('.workspace-ribbon.mod-left')),
      tabbar: rectOf(q('.workspace-split.mod-root .workspace-tab-header-container'))
        ?? rectOf(q('.workspace-tab-header-container')),
      // 页眉操作图标不在标签条里：ItemView.addAction 把图标加在 view-header 右端。
      // 只量当前激活的主区域 leaf，侧栏搜索页/书签页的页眉不算这个落点。
      header: rectOf(q('.workspace-split.mod-root .workspace-leaf.mod-active .view-header'))
        ?? rectOf(q('.workspace-leaf.mod-active .view-header')),
    };
    return this.dragRects;
  }

  /** 拖动落点判定（按缓存可见区域，不靠 elementFromPoint：浮窗自身会挡住指针） */
  private hitTest(x: number, y: number): DropZone | null {
    const c = this.ensureDragRects();
    const within = (r: DOMRect | null): boolean => !!r && x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;

    if (within(c.status)) return { kind: 'statusbar', rect: c.status! };

    // 窗口最顶边 = 灵动岛（先于标签条：标签条也贴着顶边）
    if (y <= 4) return { kind: 'island' };

    const leftOpen = !!c.left && c.left.width > 40;
    const rightOpen = !!c.right && c.right.width > 40;

    // 侧栏关着时，窗口最左/最右 6px 是吸附区；再往里才是图标区
    if (x <= 6 && !leftOpen) return { kind: 'edge-left' };
    if (x >= c.vw - 6 && !rightOpen) return { kind: 'edge-right' };

    if (within(c.ribbon) && c.ribbon!.width > 8) return { kind: 'ribbon', rect: c.ribbon! };

    // 落点对齐侧栏可放面板的那块（标签条以下、状态栏以上），和原型 dz 的 36.8 / 26.8 同口径
    if (within(c.leftPane) && leftOpen) return { kind: 'left', rect: c.leftPane! };
    if (within(c.rightPane) && rightOpen) return { kind: 'right', rect: c.rightPane! };

    // 页眉图标落点：主区域当前视图页眉的右端（view.addAction 那一排图标）。
    // 这条要先于标签条：页眉在标签条下面，是独立的一条，旧逻辑只认标签条右端，
    // 拖到图标上会落到浮窗，用户看到的就是「页眉拖不过去」。
    if (within(c.header)) {
      const head = c.header!;
      if (x >= head.right - 200) return { kind: 'header', rect: head };
      return { kind: 'tab', rect: head };
    }

    if (within(c.tabbar)) {
      // 标签条右端那一段 = 右上角图标区；其余 = 标签页
      if (c.tabbar && x >= c.tabbar.right - 140) return { kind: 'header', rect: c.tabbar };
      return { kind: 'tab', rect: c.tabbar ?? undefined };
    }

    if (y >= c.vh - 72) return { kind: 'bottom' };

    return { kind: 'float' };
  }

  private setZone(zone: DropZone | null, x: number, y: number): void {
    this.clearZone();
    // 指针不在任何落点时 hitTest 给 float：那是「不动」，不是一种落点
    this.zone = zone && zone.kind !== 'float' ? zone : null;
    if (!this.zone) return;
    this.clearBlankHint();
    zone = this.zone;
    // 整窗压一层淡墨，落点才像从工作区里浮出来（原型 .dl-wash）
    const wash = document.createElement('div');
    wash.className = 'bz-home-drop-wash';
    document.body.appendChild(wash);
    this.dropWashEl = wash;
    requestAnimationFrame(() => wash.classList.add('on'));
    if (zone.rect) {
      const r = zone.rect;
      const layer = document.createElement('div');
      layer.className = 'bz-home-drop-zone';
      layer.style.left = `${r.left}px`;
      layer.style.top = `${r.top}px`;
      layer.style.width = `${r.width}px`;
      layer.style.height = `${r.height}px`;
      // 侧栏落点贴着窗口边，方角；其余落点跟面板圆角
      if (zone.kind === 'left' || zone.kind === 'right') layer.style.borderRadius = '0';
      const fill = document.createElement('div');
      fill.className = 'bz-home-drop-fill';
      const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      svg.setAttribute('class', 'bz-home-drop-svg');
      svg.setAttribute('viewBox', `0 0 ${Math.max(2, Math.round(r.width))} ${Math.max(2, Math.round(r.height))}`);
      svg.setAttribute('preserveAspectRatio', 'none');
      svg.setAttribute('aria-hidden', 'true');
      const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      path.setAttribute('d', `M1 1 H${Math.max(2, Math.round(r.width) - 1)} V${Math.max(2, Math.round(r.height) - 1)} H1 Z`);
      svg.appendChild(path);
      layer.append(fill, svg);
      // 高栏位（侧栏）把胶囊放在正中；标签条这类薄条不塞，胶囊跟着指针走
      const narrow = r.width < 120 || r.height < 64;
      if (r.height >= 200) layer.appendChild(this.dropPill(zone.kind, true, narrow));
      document.body.appendChild(layer);
      this.dropEl = layer;
      requestAnimationFrame(() => layer.classList.add('on'));
    }
    if (!zone.rect || zone.rect.height < 200) {
      const hint = document.createElement('div');
      hint.className = 'bz-home-drop-hint';
      const narrow = !!zone.rect && (zone.rect.width < 120 || zone.rect.height < 64);
      hint.appendChild(this.dropPill(zone.kind, false, narrow));
      document.body.appendChild(hint);
      this.dropHintEl = hint;
      this.positionHint(x, y);
    }
  }

  private dropPill(kind: HostKind, centered: boolean, dot = false): HTMLElement {
    const pill = document.createElement('div');
    pill.className = `bz-home-drop-pill${centered ? ' bz-home-drop-pill--center' : ''}${dot ? ' bz-home-drop-pill--dot' : ''}`;
    const ic = document.createElement('span');
    ic.className = 'bz-home-drop-ic';
    ic.innerHTML = formIconHtml(kind, dot ? 15 : 14);
    pill.appendChild(ic);
    if (dot) return pill;
    const txt = document.createElement('span');
    txt.className = 'bz-home-drop-txt';
    const name = document.createElement('span');
    name.className = 'bz-home-drop-name';
    name.textContent = kindLabel(kind);
    const sub = document.createElement('span');
    sub.className = 'bz-home-drop-sub';
    sub.textContent = t('松手停靠');
    txt.append(name, sub);
    pill.appendChild(txt);
    return pill;
  }

  private positionHint(x: number, y: number): void {
    const hint = this.dropHintEl;
    if (!hint) return;
    const zone = this.zone;
    if (!zone) return;
    if (zone.kind === 'bottom') {
      hint.style.left = '50%';
      hint.style.top = `${window.innerHeight - 116}px`;
      hint.style.transform = 'translate(-50%, -100%)';
    } else if (zone.kind === 'island') {
      hint.style.left = '50%';
      hint.style.top = '16px';
      hint.style.transform = 'translate(-50%, 0)';
    } else if (zone.kind === 'edge-left') {
      hint.style.left = '18px';
      hint.style.top = '50%';
      hint.style.transform = 'translate(0, -50%)';
    } else if (zone.kind === 'edge-right') {
      hint.style.left = `${window.innerWidth - 18}px`;
      hint.style.top = '50%';
      hint.style.transform = 'translate(-100%, -50%)';
    } else {
      hint.style.left = `${x}px`;
      hint.style.top = `${y - 34}px`;
      hint.style.transform = 'translate(-50%, -100%)';
    }
  }

  private clearZone(): void {
    this.zone = null;
    this.dropEl?.remove();
    this.dropEl = null;
    this.dropWashEl?.remove();
    this.dropWashEl = null;
    this.dropHintEl?.remove();
    this.dropHintEl = null;
    for (const el of document.querySelectorAll('.bz-home-drop-target')) {
      el.classList.remove('bz-home-drop-target');
    }
  }

  /** 拖动纸片/ghost 上的文案：用当前副本名，缺省回退「面板 · 拖到落点停靠」 */
  private ghostLabel(): string {
    const name = this.plugin.copyName(this.copyId);
    return name && name.trim() && name !== '主面板' ? name : t('面板');
  }

  private showGhost(x: number, y: number): void {
    if (!this.ghost) {
      const g = document.createElement('div');
      g.className = 'bz-home-drag-ghost';
      const ic = document.createElement('span');
      ic.className = 'bz-home-drag-ghost-ic';
      setIcon(ic, 'layout-grid');
      const titleEl = document.createElement('span');
      titleEl.className = 'bz-home-drag-ghost-title';
      titleEl.textContent = this.ghostLabel();
      const sub = document.createElement('span');
      sub.className = 'bz-home-drag-ghost-sub';
      sub.textContent = t('拖到落点停靠');
      g.append(ic, titleEl, sub);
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

  private async migrate(kind: HostKind, fromDrop = false): Promise<void> {
    // 原型 setForm 对同一形态直接返回：不重建、不重播入场
    if (kind === this.kind && this.isVisible()) return;
    // 缩略形态（贴边/底栏/岛）没有可见面板，root 可能还不存在；先造出来再搬
    const root = this.panel.ensure();
    if (!root) return;
    const owner = this.ownerOf(root);
    const oldPanel = root.querySelector<HTMLElement>('.bzhm-panel');
    const oldRect = owner && oldPanel ? oldPanel.getBoundingClientRect() : null;
    const oldRadius = oldPanel ? getComputedStyle(oldPanel).borderRadius : '18px';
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
    // 缩略形态的入场动在触发物本身（dockRise / islandDrop / railIn / spotPulse），
    // 面板与弹层自己不做位移——与原型一致。
    if (kind === 'bottom' || kind === 'island' || kind === 'edge-left' || kind === 'edge-right'
      || kind === 'ribbon' || kind === 'statusbar' || kind === 'header') {
      this.enter(kind);
    }
    // 内容已经挂到新宿主后再关旧的原生页：onClose 里 contains(root) 为假，
    // 不会把刚搬走的面板又收回寄存抽屉。
    const nowLeaf = this.hostLeaf(root);
    if (oldLeaf && oldLeaf !== nowLeaf) oldLeaf.detach();
    const newPanel = root.querySelector<HTMLElement>('.bzhm-panel');
    if (!fromDrop && oldRect && oldRect.width > 0 && newPanel) this.playMorph(oldRect, oldRadius, newPanel, kind);
  }

  /* ==================== 换形态动效：纸片 + 微移入场 ==================== */

  private playMorph(from: DOMRect, radius: string, panel: HTMLElement, kind: HostKind): void {
    const token = ++this.morphToken;
    const root = this.panel.get();
    // 直接打开时挂上的入场动画比 --reveal 更具体，先摘掉，否则微移不会播放
    if (root) {
      for (const cls of Array.from(root.classList)) {
        if (cls.startsWith('bz-home-host--enter-')) root.classList.remove(cls);
      }
    }
    panel.classList.add('bzhm-panel--waiting');
    // 减少动效：不纸片、不位移，直接亮出目标面板
    if (this.plugin.effectiveMotion === 'off') {
      panel.classList.remove('bzhm-panel--waiting');
      this.revealPanel(panel, kind);
      return;
    }
    const to = panel.getBoundingClientRect();
    if (to.width < 2 || to.height < 2) {
      panel.classList.remove('bzhm-panel--waiting');
      this.revealPanel(panel, kind);
      return;
    }
    this.morphEl?.remove();
    const ghost = document.createElement('div');
    ghost.className = 'bz-home-motion-ghost';
    // 纸片固定 0,0，宽高取 from 尺寸；只动画 transform: translate + scale，origin 左上
    ghost.style.left = '0px';
    ghost.style.top = '0px';
    ghost.style.width = `${Math.round(from.width)}px`;
    ghost.style.height = `${Math.round(from.height)}px`;
    ghost.style.transformOrigin = 'top left';
    ghost.style.borderRadius = radius;
    ghost.innerHTML = `<span class="bz-home-mg-grip"></span><span class="bz-home-mg-brand">${brandHtml(18)}</span>`
      + `<span class="bz-home-mg-label">${this.ghostLabel()}</span>`;
    document.body.appendChild(ghost);
    this.morphEl = ghost;

    const toRadius = getComputedStyle(panel).borderRadius;
    const sx = from.width > 0 ? to.width / from.width : 1;
    const sy = from.height > 0 ? to.height / from.height : 1;
    // 圆角不进 transform/布局动画：交纸片自身的圆角过渡，与纸片动画并行
    ghost.style.transition = 'border-radius var(--bzhm-dur-3, 320ms) var(--bzhm-ease-out, cubic-bezier(.22,.8,.24,1))';
    ghost.style.borderRadius = toRadius;
    ghost.style.willChange = 'transform';
    const duration = this.plugin.effectiveMotion === 'lite' ? 200 : 320;
    const a = ghost.animate([
      { transform: `translate(${from.left}px, ${from.top}px) scale(1, 1)` },
      { transform: `translate(${to.left}px, ${to.top}px) scale(${sx}, ${sy})` },
    ], { duration, easing: 'cubic-bezier(.22,.8,.24,1)', fill: 'forwards' });
    let landed = false;
    const land = (): void => {
      if (landed || token !== this.morphToken) return;
      landed = true;
      ghost.style.willChange = '';
      ghost.remove();
      if (this.morphEl === ghost) this.morphEl = null;
      panel.classList.remove('bzhm-panel--waiting');
      this.revealPanel(panel, kind);
    };
    a.onfinish = land;
    window.setTimeout(land, duration + 380);
  }

  private revealPanel(panel: HTMLElement, kind: HostKind): void {
    panel.classList.remove('bzhm-panel--waiting');
    // 减少动效：只亮出来，不做方向微移
    if (this.plugin.effectiveMotion === 'off') return;
    const dir: Record<string, [number, number]> = {
      left: [-6, 0], right: [6, 0], tab: [0, 8], bottom: [0, 8], island: [0, -8],
      'edge-left': [-6, 0], 'edge-right': [6, 0], ribbon: [-6, 0], statusbar: [0, 8], header: [0, -8], float: [0, 8],
    };
    const d = dir[kind] || [0, 8];
    panel.style.setProperty('--rx', `${d[0]}px`);
    panel.style.setProperty('--ry', `${d[1]}px`);
    panel.classList.add('bzhm-panel--reveal');
    window.setTimeout(() => {
      panel.classList.remove('bzhm-panel--reveal');
      panel.style.removeProperty('--rx');
      panel.style.removeProperty('--ry');
    }, 340);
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
    this.disposed = true;
    if (this.saveTimer !== null) {
      window.clearTimeout(this.saveTimer);
      this.saveTimer = null;
    }
    if (this.gripHintTimer) window.clearTimeout(this.gripHintTimer);
    if (this.popLeaveTimer) window.clearTimeout(this.popLeaveTimer);
    if (this.dragRaf) cancelAnimationFrame(this.dragRaf);
    this.removeEsc();
    if (this.resizeHandler) {
      window.removeEventListener('resize', this.resizeHandler);
      this.resizeHandler = null;
    }
    for (const el of this.tabHeaders) tabGuardOwners.delete(el);
    this.tabHeaders.clear();
    this.floatResizeObserver?.disconnect();
    this.floatResizeObserver = null;
    this.morphToken += 1;
    this.morphEl?.remove();
    this.morphEl = null;
    this.hidePop();
    this.clearGhost();
    this.clearDragPaper();
    this.clearZone();
    this.clearPeripheral('bottom', 'island', 'edge', 'ribbon', 'statusbar', 'header');
    this.floatLayer?.remove();
    this.floatLayer = null;
    this.shelf?.remove();
    this.shelf = null;
    this.panel.destroy();
  }
}
