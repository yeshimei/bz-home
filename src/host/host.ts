/**
 * 宿主管理器：把同一份入口面板（.bzhm-host-host）停靠到 Obsidian 各处。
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
import type { App, WorkspaceLeaf } from 'obsidian';
import { Notice, Platform, setIcon } from 'obsidian';
import type BzHomePlugin from '../main';
import type { BzHomeEntry } from '../registry';
import { t } from '../i18n';
import type { Panel } from '../panel';
import { brandHtml, entryGlyphHtml, formIconHtml, hasIcon, iconHtml } from '../panel';
import { IconLinkMenu, IconLinkOverlay } from '../icon-link';
import { MobileKeyboardKeeper } from '../mobile-keyboard';
import { TARGET_COLOR } from '../targets';
import { IslandView } from '../surface/view';
import { HomeView } from './view';
import { setHtml } from '../ui/dom';
import { visiblePages } from '../workbench/model';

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
    const header = el.closest<HTMLElement>('.workspace-tab-header[data-bz-home-tab="1"]');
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
  /** 浮窗上次是不是开着；启动只恢复 true 的浮窗 */
  open?: boolean;
  /** 拖动引导：已成功拖过一次后永久收起（字段待主代理补进 CopyData） */
  gripHintDone?: boolean;
  /** 引导期内已打开次数（前 3 次常显 grip） */
  gripOpens?: number;
  /** 页眉图标在 view-actions 里的位置（拖拽排序后记住） */
  headerIndex?: number;
  /** 状态栏入口在 .status-bar 里的位置 */
  statusIndex?: number;
  /** 图标区入口在左侧 ribbon 里的位置 */
  ribbonIndex?: number;
  /** 图标已固定：不响应拖拽换形态 */
  pinned?: boolean;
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
  /** 移动端软键盘避让：键盘真的挡住聚焦输入框时才把滚动区往上滚一点 */
  private keyboardKeeper: MobileKeyboardKeeper | null = null;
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
  /** 首次拖动引导：提示与横杠常显的清理 */
  private gripHintTimer = 0;
  /** 浮窗横杠感应：默认隐藏，接近只提透明度，贴上才居中放大 */
  private gripState: 'hidden' | 'near' | 'hover' = 'hidden';
  private gripHideTimer = 0;
  private gripMoveHandler: ((e: PointerEvent) => void) | null = null;
  /** 弹层离场动画定时器：先加 --leaving 再摘 DOM */
  private popLeaveTimer = 0;
  /** 长按面板空白处移动浮窗：按住计时与手势状态 */
  private moveHoldTimer = 0;
  private moveArm: {
    root: HTMLElement;
    pointerId: number;
    startX: number;
    startY: number;
    origin: { x: number; y: number };
    size: { w: number; h: number };
    held: boolean;
    moved: boolean;
    last: { x: number; y: number };
  } | null = null;
  /** 长按图标排序（底栏 / 页眉 / 状态栏）的公共手势 */
  private sortArm: {
    el: HTMLElement;
    parent: HTMLElement;
    axis: 'x' | 'y';
    startX: number;
    startY: number;
    active: boolean;
    commit: () => void;
  } | null = null;
  /** 缩略形态点击兼作拖动：拖完的 click 要吞掉，别又展开浮窗 */
  private suppressClickUntil = 0;
  /** 触发物上按着的是右键 / 中键：这一轮指针序列不算点击（Obsidian 回调在 pointerup 就跑了） */
  private auxPress = false;
  private bottomEl: HTMLElement | null = null;
  private bottomItemsEl: HTMLElement | null = null;
  private bottomHomeEl: HTMLElement | null = null;
  private islandEl: HTMLElement | null = null;
  private islandView: IslandView | null = null;
  private islandOff: (() => void) | null = null;
  private edgeEl: HTMLElement | null = null;
  private edgeCloseTimer = 0;
  private ribbonEl: HTMLElement | null = null;
  /** 图标区条目在原生栏里的 id（pluginId:title）；改名后也用这一份去移除，别按当前名字重算 */
  private ribbonItemId: string | null = null;
  /** 状态栏入口只显示图标，名字只进悬浮提示 */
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
  /** 拖拽 / 手势中途卸载时用来摘 window、document 监听 */
  private dragCleanup: (() => void) | null = null;
  private gestureCleanup: (() => void) | null = null;
  /** 底栏上次渲染的签名：入口与宽度没变就不重建 DOM */
  private bottomSig = '';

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
    this.kind = (LEGACY_KIND[raw] ?? (raw || 'float'));
    // 关着的副本没有面板 DOM，但设置页的形态菜单要拿到当前形态
    this.panel.setHost(this.kind, kindLabel(this.kind));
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
    // 横杠的接近感应：只算浮窗，靠指针坐标驱动透明度与放大，不动面板布局
    this.gripMoveHandler = (e: PointerEvent) => this.onGripMove(e);
    document.addEventListener('pointermove', this.gripMoveHandler, { passive: true });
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

  private get app(): App {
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
    // 桌面存的 ribbon / 底栏 / 贴边，在移动端没有落脚点；下次打开直接给浮窗。
    // 顶部灵动岛是独立悬浮层，手机上也保留（与 place() 的白名单一致）。
    if (Platform.isMobile && !['float', 'left', 'right', 'tab', 'island'].includes(kind)) {
      this.kind = 'float';
      return;
    }
    this.kind = kind;
    /* 浮窗没有常驻图标：上次开着才回到原位；关掉的不再自己冒出来 */
    if (kind === 'float') {
      if (data?.open === true) this.showFloat();
      return;
    }
    if (kind === 'bottom') this.mountBottom();
    else if (kind === 'island') this.mountIsland();
    else if (kind === 'edge-left') this.mountEdge('left');
    else if (kind === 'edge-right') this.mountEdge('right');
    else if (kind === 'ribbon') this.mountRibbonEntry();
    else if (kind === 'statusbar') this.mountStatusbarEntry();
    else if (kind === 'header') this.mountHeaderEntry();
    // 重启后常驻触发物也轻轻起一次（原型里的 dockRise / islandDrop / railIn / spotPulse）
    if (!['float', 'left', 'right', 'tab'].includes(kind)) this.enter(kind);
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

  /**
   * 外部入口（bz 的「内容首页」）用：确保打开，不 toggle。
   * 已摆着就只抬到前台；离场动画中 / 收在寄存抽屉里都按未打开处理。
   */
  reveal(): void {
    if (this.isShown()) {
      this.markActive();
      this.plugin.touchCopy(this.copyId);
      return;
    }
    this.open();
  }

  /** 面板是不是真的摆在某个宿主里：宿主里、且不在离场动画中 */
  isShown(): boolean {
    const root = this.panel.get();
    if (!root?.isConnected) return false;
    return this.isVisible() && this.ownerOf(root) !== null;
  }

  /** 关闭当前宿主（浮窗隐藏 / 关闭我们自己的 leaf / 收起缩略形态） */
  close(opts: { remember?: boolean } = {}): void {
    const root = this.panel.get();
    if (!root) return;
    const owner = this.ownerOf(root);
    if (owner === 'float') {
      if (opts.remember !== false) this.plugin.patchCopy(this.copyId, { open: false });
      this.hideFloat();
      this.afterClose(opts);
      return;
    }
    if (owner === 'left' || owner === 'right' || owner === 'tab') {
      const leaf = this.hostLeaf(root);
      if (leaf) leaf.detach();
      else this.hidePanel();
      this.afterClose(opts);
      return;
    }
    if (owner === 'edge-left' || owner === 'edge-right') {
      this.edgeEl?.classList.remove('bzhm-host-edge--open');
      this.hidePanel();
      this.afterClose(opts);
      return;
    }
    if (owner && (owner === 'bottom' || owner === 'island' || owner === 'ribbon' || owner === 'statusbar' || owner === 'header')) {
      this.hidePop();
      this.afterClose(opts);
      return;
    }
    this.hidePanel();
    this.afterClose(opts);
  }

  /** 用户关掉当前副本时把「使用中」让给还开着的副本，别停在一份已关掉的面板上 */
  private afterClose(opts: { remember?: boolean }): void {
    if (opts.remember === false) return;
    this.plugin.fallbackActive(this.copyId);
  }

  isVisible(): boolean {
    const root = this.panel.get();
    if (!root?.isConnected) return false;
    // 收在寄存抽屉里 = 没开；pop 正在离场也算没开（否则这一刻再点命令会被当成「已显示」而收起）
    if (root.closest('.bzhm-host-shelf')) return false;
    if (root.classList.contains('bzhm-host-host--pop--leaving')) return false;
    if (this.floatLayer && root.closest('.bzhm-host-float-layer')) {
      // 收浮窗是加 bzhm-hidden 类，不是写 display（旧判据只看 display，浮窗关着也当可见）
      return !this.floatLayer.classList.contains('bzhm-hidden')
        && this.floatLayer.style.display !== 'none';
    }
    return true;
  }

  /* ==================== 浮窗 ==================== */

  showFloat(): void {
    this.markActive();
    this.plugin.touchCopy(this.copyId);
    this.hidePop();
    this.clearPeripheral('bottom', 'island', 'edge', 'ribbon', 'statusbar', 'header');
    this.detachAllLeaves();
    const root = this.panel.ensure();
    const layer = this.ensureFloatLayer();
    layer.appendChild(root);
    layer.classList.remove('bzhm-hidden');
    root.classList.add('bzhm-host-host--float');
    root.classList.remove('bzhm-host-host--embedded', 'bzhm-host-host--edge', 'bzhm-host-host--pop');
    // 先切形态再装把手：从标签页 / 笔记切回浮窗时 setHost 会整副重建骨架，
    // 把手若先装会被重建冲掉，右下角就再也拖不动。
    this.panel.setHost('float', kindLabel('float'));
    this.installFloatResize(root);
    this.installBodyMove(root);
    // 首开也按视口收敛：小视口下标题、关闭/设置钮与右下 resize 把手都必须留在视口内
    this.applyFloatSize(root, this.displayFloatSize());
    // 移动端整屏，桌面留下的坐标不能再用（否则会把面板推出屏幕）
    if (!Platform.isMobile && this.floatPos) {
      this.floatPos = this.clampFloatPos(root, this.floatPos);
      this.applyFloatPos(root, this.floatPos);
    }
    else {
      root.classList.remove('bzhm-host-host--positioned');
      root.style.removeProperty('left');
      root.style.removeProperty('top');
    }
    this.raiseFloat();
    this.observeFloatResize(root);
    this.kind = 'float';
    this.plugin.patchCopy(this.copyId, { open: true });
    this.persist();
    this.installGrip(root);
    this.installEsc();
    this.plugin.refreshCompanionStates();
    this.panel.render();
    this.armGripHint();
    this.enter('float');
    this.plugin.checkAnnouncementOnSurface?.();
  }

  private hideFloat(): void {
    if (this.floatLayer) this.floatLayer.classList.add('bzhm-hidden');
    this.removeEsc();
  }

  private ensureFloatLayer(): HTMLElement {
    if (this.floatLayer?.isConnected) return this.floatLayer;
    const layer = createDiv();
    layer.className = 'bzhm-host-float-layer';
    document.body.appendChild(layer);
    this.floatLayer = layer;
    this.keyboardKeeper = new MobileKeyboardKeeper(layer);
    this.keyboardKeeper.start();
    return layer;
  }

  private applyFloatPos(root: HTMLElement, pos: { x: number; y: number }): void {
    root.classList.add('bzhm-host-host--positioned');
    root.style.left = `${Math.round(pos.x)}px`;
    root.style.top = `${Math.round(pos.y)}px`;
  }

  /** 离开浮窗时清掉记忆尺寸：侧栏 / 标签页 / 贴边都有各自的 100% 宽度，不能带着 880 进去 */
  private clearFloatSize(root: HTMLElement): void {
    const panel = root.querySelector<HTMLElement>('.bzhm-panel');
    if (!panel) return;
    panel.style.removeProperty('width');
    panel.style.removeProperty('height');
  }

  /** 浮窗尺寸按视口收一下：桌面默认 840×600；首次使用且含工作台时按三栏原型 1320×820。
      用户拖窄过的尺寸原样保留（窄宽由正文逐级降级接管，不再抬回宽规格）。 */
  private displayFloatSize(): { w: number; h: number } {
    // 移动端浮窗就是整屏：别把桌面存的 840×600 或内联尺寸带进来
    if (Platform.isMobile) return { w: window.innerWidth, h: window.innerHeight };
    const preset = this.plugin.sizePreset;
    const floatCfg = typeof this.plugin.workbenchConfig === 'function' ? this.plugin.workbenchConfig(this.copyId) : null;
    const withWb = floatCfg ? visiblePages(floatCfg, 'float').includes('workspace') : false;
    const WB_FLOAT = { w: 1320, h: 820 };
    const stored = this.floatSize;
    const base = stored ?? (withWb ? WB_FLOAT : (preset === '720' ? { w: 720, h: 520 } : { w: 840, h: 600 }));
    // 留出关闭/设置钮与右下 resize 把手的余量：左右各 24，上下 72
    const maxW = Math.max(300, window.innerWidth - 48);
    const maxH = Math.max(260, window.innerHeight - 72);
    return { w: Math.min(base.w, maxW), h: Math.min(base.h, maxH) };
  }

  /** 记浮窗尺寸：resize 手柄作用在 .bzhm-panel 上，内联样式也落它 */
  private applyFloatSize(root: HTMLElement, size: { w: number; h: number }): void {
    const panel = root.querySelector<HTMLElement>('.bzhm-panel');
    if (!panel) return;
    // 移动端整屏尺寸交给 CSS（.bzhm-panel 的 100vw/100vh）；这里不写内联，
    // 否则内联会盖过 CSS 而不需要 !important（社区目录禁止 !important）
    if (Platform.isMobile) {
      panel.style.removeProperty('width');
      panel.style.removeProperty('height');
      return;
    }
    panel.style.width = `${Math.round(size.w)}px`;
    panel.style.height = `${Math.round(size.h)}px`;
  }

  /**
   * 浮窗缩放：两个隐藏把手（左下 / 右下），悬停才亮出一条折角。
   * 不再用 CSS resize:both —— 原生角标会画一个灰框，且只能拉右下角。
   */
  private installFloatResize(root: HTMLElement): void {
    const panel = root.querySelector<HTMLElement>('.bzhm-panel');
    if (!panel) return;
    panel.querySelectorAll('.bzhm-host-resize-handle').forEach((n) => n.remove());
    (['bl', 'br'] as const).forEach((side) => {
      const h = createDiv();
      h.className = `bzhm-host-resize-handle bzhm-host-resize-handle--${side}`;
      h.setAttribute('aria-hidden', 'true');
      h.addEventListener('pointerdown', (e) => this.beginFloatResize(root, panel, side, e));
      panel.appendChild(h);
    });
  }

  private beginFloatResize(
    root: HTMLElement,
    panel: HTMLElement,
    side: 'bl' | 'br',
    e: PointerEvent,
  ): void {
    if (e.button !== 0 || Platform.isMobile) return;
    e.preventDefault();
    e.stopPropagation();
    try {
      (e.currentTarget as Element | null)?.setPointerCapture?.(e.pointerId);
    } catch {
      /* 指针已释放：document 监听仍能完成缩放 */
    }
    this.markActive();
    const rect = root.getBoundingClientRect();
    const start = {
      x: e.clientX,
      y: e.clientY,
      w: panel.offsetWidth,
      h: panel.offsetHeight,
      left: rect.left,
      top: rect.top,
    };
    const minW = 300;
    const minH = 260;
    let last = { w: start.w, h: start.h, x: start.left, y: start.top };
    const apply = (ev: PointerEvent): void => {
      const dx = ev.clientX - start.x;
      const dy = ev.clientY - start.y;
      // 只按「当前固定边到视口边」给上限：右下手柄固定左上、左下手柄固定右边缘，
      // 否则把面板拉出屏幕外，松手后又没有位置收敛可救。
      const rightEdge = side === 'bl' ? start.left + start.w : window.innerWidth;
      const maxW = Math.max(minW, side === 'bl' ? rightEdge - 8 : rightEdge - start.left - 8);
      const maxH = Math.max(minH, window.innerHeight - start.top - 8);
      const w = Math.min(maxW, Math.max(minW, side === 'br' ? start.w + dx : start.w - dx));
      const h = Math.min(maxH, Math.max(minH, start.h + dy));
      const x = side === 'br' ? start.left : Math.max(8, start.left + start.w - w);
      const y = start.top;
      last = { w: Math.round(w), h: Math.round(h), x: Math.round(x), y: Math.round(y) };
      panel.style.width = `${last.w}px`;
      panel.style.height = `${last.h}px`;
      if (side === 'bl') this.applyFloatPos(root, { x: last.x, y: last.y });
    };
    const move = (ev: PointerEvent): void => apply(ev);
    const up = (): void => {
      document.removeEventListener('pointermove', move, true);
      document.removeEventListener('pointerup', up, true);
      document.removeEventListener('pointercancel', up, true);
      root.classList.remove('bzhm-host-host--resizing');
      this.floatSize = { w: last.w, h: last.h };
      if (side === 'bl') this.floatPos = { x: last.x, y: last.y };
      this.persist();
    };
    root.classList.add('bzhm-host-host--resizing');
    apply(e);
    document.addEventListener('pointermove', move, true);
    document.addEventListener('pointerup', up, true);
    document.addEventListener('pointercancel', up, true);
  }

  /**
   * 长按面板（横杠以外的区域）→ 只移动浮窗，不参与换形态；
   * 移动超过 6px 直接结束，不打扰点击与滚动。松手前没真正拖动就照常当点击。
   */
  private installBodyMove(root: HTMLElement): void {
    if (root.dataset.bzMoveBound === '1') return;
    root.dataset.bzMoveBound = '1';
    const clear = (): void => {
      if (this.moveHoldTimer) {
        window.clearTimeout(this.moveHoldTimer);
        this.moveHoldTimer = 0;
      }
    };
    root.addEventListener('pointerdown', (e) => {
      if (Platform.isMobile || this.kind !== 'float' || e.button !== 0) return;
      const target = e.target as Element | null;
      if (!target) return;
      if (target.closest('button, a, input, textarea, select, .bzhm-grip, .bzhm-p-split, .bzhm-host-resize-handle, .bzhm-fmenu')) return;
      clear();
      const rect = root.getBoundingClientRect();
      const st: NonNullable<HostManager['moveArm']> = {
        root,
        pointerId: e.pointerId,
        startX: e.clientX,
        startY: e.clientY,
        origin: { x: rect.left, y: rect.top },
        size: { w: rect.width, h: rect.height },
        held: false,
        moved: false,
        last: { x: rect.left, y: rect.top },
      };
      this.moveArm = st;
      const move = (ev: PointerEvent): void => this.onBodyMove(ev);
      const up = (ev: PointerEvent): void => {
        document.removeEventListener('pointermove', move, true);
        document.removeEventListener('pointerup', up, true);
        document.removeEventListener('pointercancel', up, true);
        clear();
        if (this.moveArm !== st) return;
        this.moveArm = null;
        root.classList.remove('bzhm-host-host--move-ready', 'bzhm-host-host--moving');
        if (st.moved) {
          this.floatPos = { x: st.last.x, y: st.last.y };
          this.persist();
          this.suppressClickUntil = Date.now() + 350;
        }
        void ev;
      };
      document.addEventListener('pointermove', move, true);
      document.addEventListener('pointerup', up, true);
      document.addEventListener('pointercancel', up, true);
      this.moveHoldTimer = window.setTimeout(() => {
        this.moveHoldTimer = 0;
        if (this.moveArm !== st) return;
        st.held = true;
        root.classList.add('bzhm-host-host--move-ready');
      }, 360);
    });
    // 长按拖动结束后补上来的 click 要吞掉，别顺手打开入口
    root.addEventListener('click', (e) => {
      if (Date.now() < this.suppressClickUntil) {
        e.preventDefault();
        e.stopPropagation();
      }
    }, true);
  }

  private onBodyMove(e: PointerEvent): void {
    const st = this.moveArm;
    if (!st) return;
    const dx = e.clientX - st.startX;
    const dy = e.clientY - st.startY;
    if (!st.held) {
      if (Math.hypot(dx, dy) > 6) {
        this.moveArm = null;
        if (this.moveHoldTimer) {
          window.clearTimeout(this.moveHoldTimer);
          this.moveHoldTimer = 0;
        }
        st.root.classList.remove('bzhm-host-host--move-ready');
      }
      return;
    }
    if (!st.moved) {
      if (Math.hypot(dx, dy) < 3) return;
      st.moved = true;
      st.root.classList.add('bzhm-host-host--moving');
      // 拖出窗口也还能收到 move / up；只在真正开始拖动时抓，避免吞掉长按后的普通点击
      try {
        st.root.setPointerCapture?.(st.pointerId);
      } catch {
        /* 合成事件 / 指针已释放：document 监听仍能完成这次移动 */
      }
    }
    const maxX = Math.max(8, window.innerWidth - st.size.w - 8);
    const maxY = Math.max(8, window.innerHeight - st.size.h - 8);
    const x = Math.round(Math.min(maxX, Math.max(8, st.origin.x + dx)));
    const y = Math.round(Math.min(maxY, Math.max(8, st.origin.y + dy)));
    st.last = { x, y };
    this.applyFloatPos(st.root, { x, y });
  }

  /** 用户拖右下角改尺寸后记下来；只在浮窗态且桌面端记，嵌进侧栏/移动端全屏的不算 */
  private observeFloatResize(root: HTMLElement): void {
    this.floatResizeObserver?.disconnect();
    this.floatResizeObserver = null;
    if (typeof ResizeObserver === 'undefined') return;
    const panel = root.querySelector<HTMLElement>('.bzhm-panel');
    if (!panel) return;
    this.floatResizeObserver = new ResizeObserver(() => {
      if (this.kind !== 'float' || !root.closest('.bzhm-host-float-layer')) return;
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
    // 用面板自己的尺寸：浮窗根（fixed）在部分布局下会撑到视口宽，
    // 拿根的 rect 会把 574 宽的面板当成整屏，坐标被夹到最左边。
    const panel = root.querySelector<HTMLElement>('.bzhm-panel');
    const styleW = panel ? parseFloat(panel.style.width) : NaN;
    const styleH = panel ? parseFloat(panel.style.height) : NaN;
    const w = Number.isFinite(styleW) && styleW >= 300 ? styleW : (panel?.offsetWidth || 840);
    const h = Number.isFinite(styleH) && styleH >= 260 ? styleH : (panel?.offsetHeight || 600);
    const maxX = Math.max(8, window.innerWidth - w - 8);
    const maxY = Math.max(8, window.innerHeight - h - 8);
    return {
      x: Math.min(Math.max(8, pos.x), maxX),
      y: Math.min(Math.max(8, pos.y), maxY),
    };
  }

  /* ==================== 原生侧栏 / 标签页 ==================== */

  /** ensureSideLeaf 是 1.7.2+ 的内部 API；老版本退回 getLeaf(side) + setViewState */
  private async sideLeaf(side: 'left' | 'right'): Promise<WorkspaceLeaf> {
    const ws = this.app.workspace as unknown as {
      ensureSideLeaf?: (type: string, side: 'left' | 'right', opts: { active: boolean; reveal: boolean }) => Promise<WorkspaceLeaf>;
      getLeftLeaf?: (split: boolean) => WorkspaceLeaf;
      getRightLeaf?: (split: boolean) => WorkspaceLeaf;
    };
    if (ws.ensureSideLeaf) {
      return await ws.ensureSideLeaf(this.viewType, side, { active: true, reveal: true });
    }
    const getSide: ((split: boolean) => WorkspaceLeaf) | undefined
      = side === 'left' ? ws.getLeftLeaf : ws.getRightLeaf;
    if (!getSide) {
      const tab = this.app.workspace.getLeaf('tab');
      await tab.setViewState({ type: this.viewType, active: true });
      return tab;
    }
    const leaf: WorkspaceLeaf = getSide(false);
    await leaf.setViewState({ type: this.viewType, active: true });
    return leaf;
  }

  async openSide(side: 'left' | 'right'): Promise<void> {
    this.hidePop();
    this.clearPeripheral('bottom', 'island', 'edge', 'ribbon', 'statusbar', 'header');
    this.detachAllLeaves();
    let leaf = await this.sideLeaf(side);
    if (this.isStaleLeaf(leaf)) {
      leaf.detach();
      leaf = await this.sideLeaf(side);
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
    let existing = (this.app.workspace.getLeavesOfType(this.viewType))
      .find((l) => this.sideOf(l) === null);
    if (existing && this.isStaleLeaf(existing)) {
      existing.detach();
      existing = undefined;
    }
    const leaf: WorkspaceLeaf = existing ?? this.app.workspace.getLeaf('tab');
    // setActiveLeaf 自 0.16 起就是 (leaf, {focus}) => void，比 revealLeaf 的 Promise 重载更老更稳
    if (existing) this.app.workspace.setActiveLeaf(existing, { focus: true });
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
    root.classList.add('bzhm-host-host--embedded');
    root.classList.remove('bzhm-host-host--float', 'bzhm-host-host--positioned', 'bzhm-host-host--edge', 'bzhm-host-host--pop');
    root.style.removeProperty('left');
    root.style.removeProperty('top');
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
    const dock = createDiv();
    dock.className = 'bzhm-host-bottom';
    const grip = createEl('button');
    grip.type = 'button';
    grip.className = 'bzhm-host-bottom-grip';
    grip.setAttribute('aria-label', t('拖动换形态'));
    setHtml(grip, formIconHtml('grip', 14));
    this.bindCompactDrag(grip);
    const items = createDiv();
    items.className = 'bzhm-host-bottom-items';
    const div = createEl('i');
    div.className = 'bzhm-host-bottom-div';
    // 只留右侧三色小点：它就是打开完整面板的入口，不再重复「⋯」和品牌字
    const home = createEl('button');
    home.type = 'button';
    home.className = 'bzhm-host-bottom-home bzhm-host-pop-trigger';
    setHtml(home, `<span class="bzhm-sr">${t('入口')}</span><span class="bzhm-host-tdots"><i></i><i></i><i></i></span>`);
    home.addEventListener('click', (ev) => {
      ev.stopPropagation();
      if (!this.clickAllowed()) return;
      this.togglePop('bottom');
    });
    // 右侧三色点既是打开入口，也是底栏的换形态手柄：直接拖它就等于拖把手
    this.bindTriggerGesture(home);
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
   * 空间不够再 2px 一档往下让，但不低于 28px。放不下的入口不再单列「⋯」，
   * 右侧三色点就是打开完整面板的入口。
   */
  private syncBottomItems(): void {
    const dock = this.bottomEl;
    const items = this.bottomItemsEl;
    if (!dock || !items || !dock.isConnected) return;
    const entries = this.plugin.entriesFor(this.copyId);
    /* 入口与窗口宽度都没变时，整条底栏没必要拆了重建（图标也要进签名，只换图标不换名也得刷新） */
    const sig = `${window.innerWidth}|${entries.map((e) => `${e.id}:${e.name}:${e.color || ''}:${e.icon || ''}`).join('|')}`;
    if (sig === this.bottomSig && items.childElementCount > 0) return;
    this.bottomSig = sig;
    const count = entries.length;
    const limit = Math.min(count, 12);
    const maxWidth = Math.max(240, Math.floor(window.innerWidth * 0.72));
    dock.style.maxWidth = `${maxWidth}px`;

    const gripW = 20;
    const homeW = this.bottomHomeEl?.offsetWidth || 28;
    const fixed = 18 + 5 * 3 + 9 + gripW + homeW; // padding + dock gap + 分隔线 + 把手 + 三色点
    const fitFor = (size: number): number => Math.max(1, Math.floor((maxWidth - fixed + 4) / (size + 4)));
    let size = count <= 7 ? 40 : 34;
    let fit = fitFor(size);
    while (fit < limit && size > 28) {
      size -= 2;
      fit = fitFor(size);
    }
    dock.style.setProperty('--bz-dock-item', `${size}px`);

    items.innerHTML = '';
    /* 放不下时末尾还会多一个「+N」按钮，先把它的宽度留出来再算能放几个 */
    let visible = Math.min(limit, fit);
    if (entries.length > visible) {
      const withMore = Math.max(1, Math.floor((maxWidth - fixed - 26 + 4) / (size + 4)));
      visible = Math.max(1, Math.min(limit, withMore));
    }
    const shown = entries.slice(0, visible);
    for (const e of shown) {
      const btn = createEl('button');
      btn.type = 'button';
      btn.className = 'bzhm-host-bottom-item';
      btn.dataset.tip = e.name;
      btn.dataset.entryId = e.id;
      if (e.color) btn.style.color = e.color;
      setHtml(btn, entryGlyphHtml(e, Math.max(12, Math.round(size * 0.5))));
      // 读屏读这一行；不写 aria-label，免得 Obsidian 再叠一条和 data-tip 重复的浮窗
      const sr = createSpan();
      sr.className = 'bzhm-sr';
      sr.textContent = e.name;
      btn.appendChild(sr);
      this.mountLucide(btn);
      btn.addEventListener('click', (ev) => {
        ev.stopPropagation();
        if (!this.clickAllowed()) return;
        this.runEntry(e);
      });
      this.bindIconSort(btn, items, 'x', () => this.commitDockOrder());
      items.appendChild(btn);
    }
    /* 放不下的入口给一个「+N」提示，点开完整面板查看，别让人以为入口丢了 */
    const more = entries.length - shown.length;
    if (more > 0) {
      const hint = createEl('button');
      hint.type = 'button';
      hint.className = 'bzhm-host-bottom-more';
      hint.textContent = `+${more}`;
      const label = t('还有 {n} 个入口，点开看全部', { n: more });
      hint.setAttribute('aria-label', label);
      hint.dataset.tip = label;
      hint.addEventListener('click', (ev) => {
        ev.stopPropagation();
        if (!this.clickAllowed()) return;
        this.togglePop('bottom');
      });
      items.appendChild(hint);
    }
  }

  /** 底栏图标顺序回写：只重排当前可见的那些 id，隐藏入口的排位保持不动 */
  private commitDockOrder(): void {
    const ids = Array.from(this.bottomItemsEl?.children ?? [])
      .map((el) => (el as HTMLElement).dataset.entryId || '')
      .filter(Boolean);
    if (ids.length > 1) this.plugin.reorderEntries(ids);
  }

  /** 入口增删 / 时间线变动后，缩略形态上的计数与底栏排布跟着刷新 */
  refreshChrome(): void {
    if (this.kind === 'bottom') this.syncBottomItems();
    if (this.kind === 'island') this.refreshIsland();
  }

  /** provider 通过动作结果请求「收起 / 展开 / 重画」岛 */
  applySurfaceEffect(kind: 'collapse' | 'expand' | 'refresh'): void {
    if (!this.islandView) return;
    if (kind === 'collapse') this.islandView.collapse(true);
    else if (kind === 'expand') this.islandView.expand(true);
    else this.refreshIsland();
  }

  /* ==================== 顶部灵动岛 ==================== */

  mountIsland(): void {
    this.markActive();
    this.detachAllLeaves();
    this.clearPeripheral('bottom', 'edge', 'ribbon', 'statusbar', 'header');
    this.hideFloat();
    this.hidePanel();
    if (this.islandView) return;

    const view = new IslandView({
      idleText: () => {
        if (!this.plugin.islandEnabled) return { text: t('状态卡已关'), hot: 0 };
        const hot = this.plugin.hotCount(this.copyId);
        return {
          text: hot > 0 ? t('{n} 个域有动静', { n: hot }) : t('今天还没有动静'),
          hot,
        };
      },
      idleSummary: () => this.plugin.islandIdleSummary(this.copyId),
      onActivate: () => {
        /* 空闲组件降级后的设置入口：空岛点岛不再进设置，只有底栏这一枚 */
        if (this.plugin.surface.snapshot().active) this.togglePop('island');
        else this.plugin.openIslandSettings();
      },
      onOpenPanel: () => this.togglePop('island'),
      onOpenDomain: (key) => this.openIslandDomain(key),
      onAction: (entry, action, payload) => this.plugin.surface.act(entry, action.id, payload),
      onInteract: () => this.plugin.surface.interacted(),
      onCollapse: () => undefined,
      isFocused: () => document.hasFocus(),
      privacy: () => this.plugin.islandPrivacy,
      motion: () => this.plugin.effectiveMotion,
      style: () => this.plugin.islandStyle,
      dwellMs: () => this.plugin.islandDwellMs,
      onShown: (entry) => this.plugin.surface.registry.markShown(entry.provider.id),
    });

    this.bindCompactDrag(view.el);
    document.body.appendChild(view.el);
    this.islandView = view;
    this.islandEl = view.el;
    this.islandOff = this.plugin.surface.subscribe(() => this.refreshIsland());
    this.kind = 'island';
    this.refreshIsland();
    this.persist();
  }

  /** 卡的仲裁结果变了 / 设置改了：只重画岛，不动面板 */
  private refreshIsland(): void {
    if (!this.islandView) return;
    this.islandView.update(this.plugin.surface.snapshot());
  }

  /** 进灵动岛设置时先收回展开卡，设置页预览和身后实物保持同一收起态 */
  collapseIsland(): void {
    this.islandView?.collapse(false);
  }

  /** 空闲小组件的域卡：打开对应入口（读书 / 复习 / 记账） */
  private openIslandDomain(id: string): void {
    if (!id) return;
    const entry = this.plugin.registry.list().find((e) => e.id === id);
    if (!entry) {
      new Notice(t('这个入口还没装好，先去设置里添加'));
      return;
    }
    void this.plugin.runEntry(entry, this.copyId);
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
    const edge = createDiv();
    edge.className = `bzhm-host-edge bzhm-host-edge--${side}`;
    const rail = createDiv();
    rail.className = 'bzhm-host-edge-rail';
    rail.setAttribute('role', 'button');
    rail.setAttribute('aria-label', t('入口（拖动换形态）'));
    const dots = createSpan();
    dots.className = 'bzhm-host-edge-dots';
    for (let i = 0; i < 3; i += 1) {
      const dot = createEl('i');
      dots.appendChild(dot);
    }
    const cap = createSpan();
    cap.className = 'bzhm-host-edge-cap';
    setHtml(cap, formIconHtml(side === 'left' ? 'chevRight' : 'chevLeft', 10));
    rail.append(dots, cap);
    const panel = createDiv();
    panel.className = 'bzhm-host-edge-panel bzhm-noscroll';
    edge.append(rail, panel);
    document.body.appendChild(edge);
    this.edgeEl = edge;

    const open = (): void => {
      window.clearTimeout(this.edgeCloseTimer);
      if (edge.classList.contains('bzhm-host-edge--open')) return;
      this.hidePop();
      edge.classList.add('bzhm-host-edge--open');
      const root = this.panel.ensure();
      if (root.parentElement !== panel) {
        root.classList.add('bzhm-host-host--edge');
        root.classList.remove('bzhm-host-host--float', 'bzhm-host-host--positioned', 'bzhm-host-host--pop');
        root.style.removeProperty('left');
        root.style.removeProperty('top');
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
      this.edgeCloseTimer = window.setTimeout(() => edge.classList.remove('bzhm-host-edge--open'), 620);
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
    edge.classList.add('bzhm-host-edge--open');
    const panel = edge.querySelector<HTMLElement>('.bzhm-host-edge-panel');
    if (!panel) return;
    const root = this.panel.ensure();
    if (root.parentElement !== panel) {
      root.classList.add('bzhm-host-host--edge');
      root.classList.remove('bzhm-host-host--float', 'bzhm-host-host--positioned', 'bzhm-host-host--pop');
      root.style.removeProperty('left');
      root.style.removeProperty('top');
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
      const itemTitle = this.ribbonEntryTitle();
      this.ribbonEl = this.plugin.addRibbonIcon('layout-grid', itemTitle, () => {
        this.triggerAction('ribbon');
      });
      this.ribbonItemId = `${this.plugin.manifest.id}:${itemTitle}`;
      this.ribbonEl.classList.add('bzhm-host-ribbon', 'bzhm-host-pop-trigger');
      const parent = this.ribbonEl.parentElement;
      if (parent) {
        this.placeAtIndex(this.ribbonEl, parent, this.hintData.ribbonIndex ?? -1);
        this.bindTriggerGesture(this.ribbonEl, {
          parent,
          axis: 'y',
          commit: () => this.commitRibbonOrder(),
        });
      } else {
        this.bindTriggerGesture(this.ribbonEl);
      }
      this.bindIconMenu(this.ribbonEl);
    }
    this.refreshIconTrigger();
    this.kind = 'ribbon';
    this.persist();
  }

  /**
   * 图标区条目的标题。Obsidian 的 addRibbonIcon 拿「插件 id + 标题」当条目 id，
   * 两份副本都叫「入口」时后一份会被原生栏当成同一条顶掉（只看见一个图标），
   * 所以标题必须带上副本名；右键原生栏的图标清单里也因此能分辨是哪一份。
   */
  private ribbonEntryTitle(): string {
    return t('入口 · {name}', { name: this.plugin.copyName(this.copyId) });
  }

  private commitRibbonOrder(): void {
    const parent = this.ribbonEl?.parentElement;
    if (!parent || !this.ribbonEl) return;
    const index = Array.from(parent.children).indexOf(this.ribbonEl);
    this.plugin.patchCopy(this.copyId, { ribbonIndex: index });
  }

  mountStatusbarEntry(): void {
    this.markActive();
    this.detachAllLeaves();
    this.clearPeripheral('bottom', 'island', 'edge', 'ribbon', 'header');
    this.hideFloat();
    this.hidePanel();
    if (!this.statusbarEl) {
      const el = this.plugin.addStatusBarItem();
      el.addClass('bzhm-host-statusbar', 'bzhm-host-pop-trigger');
      el.createSpan({ cls: 'bzhm-host-statusbar-ic' });
      el.createSpan({ cls: 'bzhm-sr-only', text: t('入口') });
      el.addEventListener('click', () => {
        this.triggerAction('statusbar');
      });
      this.statusbarEl = el;
      const parent = el.parentElement;
      if (parent) {
        this.placeAtIndex(el, parent, this.hintData.statusIndex ?? -1);
        this.bindTriggerGesture(el, { parent, axis: 'x', commit: () => this.commitStatusOrder() });
      } else {
        this.bindTriggerGesture(el);
      }
      this.bindIconMenu(el);
    }
    this.refreshIconTrigger();
    this.kind = 'statusbar';
    this.persist();
  }

  /** 把元素放到父容器的第 index 位（负数 / 越界 = 末尾） */
  private placeAtIndex(el: HTMLElement, parent: HTMLElement, index: number): void {
    const kids = Array.from(parent.children).filter((n) => n !== el);
    if (index < 0 || index >= kids.length) {
      parent.appendChild(el);
      return;
    }
    parent.insertBefore(el, kids[index]);
  }

  private commitStatusOrder(): void {
    const parent = this.statusbarEl?.parentElement;
    if (!parent || !this.statusbarEl) return;
    const index = Array.from(parent.children).indexOf(this.statusbarEl);
    this.plugin.patchCopy(this.copyId, { statusIndex: index });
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
      this.triggerAction('header');
    });
    if (el) {
      el.classList.add('bzhm-host-header-action', 'bzhm-host-pop-trigger');
      // 原型 .tact-entry 在最右、… 之后；老用户拖过的位置从副本数据恢复
      if (el.parentElement) {
        const parent = el.parentElement;
        parent.appendChild(el);
        this.placeAtIndex(el, parent, this.hintData.headerIndex ?? -1);
        this.bindTriggerGesture(el, { parent, axis: 'x', commit: () => this.commitHeaderOrder(el) });
      } else {
        this.bindTriggerGesture(el);
      }
      this.bindIconMenu(el);
      this.headerActions.push(el);
      el.createSpan({ cls: 'bzhm-sr-only', text: t('入口') });
      this.refreshIconTrigger();
    }
  }

  /** 多窗格时每格页眉各挂一枚，必须按被拖的那一枚算位置，不能拿最后挂上去的顶替 */
  private commitHeaderOrder(el: HTMLElement | null): void {
    const parent = el?.parentElement;
    if (!el || !parent) return;
    const index = Array.from(parent.children).indexOf(el);
    this.plugin.patchCopy(this.copyId, { headerIndex: index });
  }

  /* ---------- 图标自定义链接：菜单 / 点击 / 外观 ---------- */

  /** 触发物点击：默认打开本副本入口面板；改成命令 / 资源 / bz 功能后执行该目标 */
  private triggerAction(kind: HostKind): void {
    if (!this.clickAllowed()) return;
    const rawLink = this.plugin.getIconLink(this.copyId);
    const link = rawLink && !this.plugin.isSelfOpenLink(rawLink) ? rawLink : undefined;
    if (!link) {
      // 入口行为：mode=page 时弹层只显示指定页；mode=float 保持旧的并排页
      const trigger = this.plugin.workbenchTrigger(this.copyId, kind);
      const override = trigger?.mode === 'page' ? [trigger.page] : undefined;
      this.panel.setWorkbenchOverride?.(override);
      this.togglePop(kind);
      return;
    }
    const { name, icon } = this.plugin.resolveIconLink(link);
    // bz 功能链接：执行时再取活入口，安装 / 启用 / run 回调都照旧
    const linked = this.plugin.iconLinkEntry(link);
    if (link.target.kind === 'entry' && !linked) {
      new Notice(t('「{name}」暂时不可用', { name }));
      return;
    }
    const entry: BzHomeEntry = linked ?? {
      id: `icon-${this.copyId}`,
      name,
      icon,
      target: link.target,
    };
    void this.plugin.runEntry(entry, this.copyId);
  }

  /**
   * 右键在触发物上挂上下文菜单；移动端长按走手势里的同一套菜单。
   *
   * 右键只开菜单 —— 但 Obsidian 的 ribbon 回调 / 我们自己的 click 是挂在
   * pointerup 上的，contextmenu 到得比它晚（Windows 上是 mouseup 之后），
   * 只在 contextmenu 里设抑制来不及，链接到「重载 Obsidian」时右键会直接把插件重载掉。
   * 所以在 pointerdown / mousedown 的捕获阶段（早于元素上的所有冒泡监听）就记账，
   * 非左键的这一轮指针序列一律不算点击。
   */
  private bindIconMenu(el: HTMLElement): void {
    const markAux = (evt: MouseEvent): void => {
      if (evt.button === 0) {
        this.auxPress = false;
        return;
      }
      this.auxPress = true;
      this.suppressClickUntil = Date.now() + 800;
    };
    el.addEventListener('pointerdown', markAux, true);
    el.addEventListener('mousedown', markAux, true);
    el.addEventListener('pointerup', markAux, true);
    el.addEventListener('mouseup', markAux, true);
    // 键盘激活没有 pointerdown：先把右键残留清掉，Enter / 空格照常打开
    el.addEventListener('keydown', (evt) => {
      if (evt.key !== 'Enter' && evt.key !== ' ') return;
      this.auxPress = false;
      this.suppressClickUntil = 0;
    }, true);
    el.addEventListener('contextmenu', (evt) => {
      evt.preventDefault();
      evt.stopPropagation();
      this.openIconMenu(el, evt);
    });
  }

  private openIconMenu(el: HTMLElement, evt?: MouseEvent): void {
    // 再记一次：长按（移动端）没有 pointerdown 的右键分支，靠这里兜底
    this.suppressClickUntil = Date.now() + 800;
    const link = this.plugin.getIconLink(this.copyId);
    const resolved = link ? this.plugin.resolveIconLink(link) : null;
    const menu = new IconLinkMenu(
      {
        link,
        name: resolved?.name || '',
        icon: resolved?.icon || '',
        bz: this.plugin.bzFeatureEntries(this.copyId).map((entry) => ({
          id: entry.id,
          name: entry.name,
          icon: entry.icon || 'box',
          color: entry.color || TARGET_COLOR.entry,
        })),
        entryId: link?.target.kind === 'entry' ? link.target.entryId : undefined,
        pinned: this.plugin.getCopyData(this.copyId).pinned === true,
      },
      (choice, entryId) => {
        if (choice === 'pin') {
          this.togglePinned();
          return;
        }
        if (choice === 'panel') {
          if (link) {
            this.plugin.setIconLink(this.copyId, null);
            this.refreshIconTrigger();
          }
          return;
        }
        if (choice === 'bz') {
          this.linkIconToEntry(entryId || '');
          return;
        }
        this.openIconLinkOverlay();
      },
    );
    if (evt) {
      menu.showAt(evt.clientX, evt.clientY);
    } else {
      // 移动端长按没有指针坐标：贴着触发物下沿弹
      const rect = el.getBoundingClientRect();
      menu.showAt(rect.left, rect.bottom + 6);
    }
  }

  /** 图标链接到一条 bz 功能：只存入口 id，名称 / 图标跟着入口实时解析 */
  private linkIconToEntry(entryId: string): void {
    const entry = this.plugin.getEntry(entryId);
    if (!entry) return;
    this.plugin.setIconLink(this.copyId, { target: { kind: 'entry', entryId: entry.id } });
    this.refreshIconTrigger();
  }

  private openIconLinkOverlay(): void {
    new IconLinkOverlay(this.app, this.plugin, this.copyId, () => this.refreshIconTrigger()).open();
  }

  /** 固定 / 取消固定这枚图标：固定后拖拽手势直接失效，留在当前图标区 */
  private togglePinned(): void {
    const next = this.plugin.getCopyData(this.copyId).pinned !== true;
    this.plugin.patchCopy(this.copyId, { pinned: next });
    this.applyPinnedState();
  }

  /** 固定状态同步到所有图标触发物：去掉 grab 光标，避免给出「还能拖」的错觉 */
  private applyPinnedState(): void {
    const pinned = this.plugin.getCopyData(this.copyId).pinned === true;
    const els = [this.ribbonEl, this.statusbarEl, ...this.headerActions].filter(Boolean) as HTMLElement[];
    for (const el of els) {
      el.classList.toggle('bzhm-host-draggable', !pinned);
      el.classList.toggle('bzhm-host-pinned', pinned);
    }
  }

  /** 触发物的标题 / 图标：改了图标链接或副本名都要重刷（多份副本靠标题名区分） */
  refreshIconTrigger(): void {
    const data = this.plugin.getCopyData(this.copyId);
    const rawLink = this.plugin.getIconLink(this.copyId);
    const link = rawLink && !this.plugin.isSelfOpenLink(rawLink) ? rawLink : undefined;
    const resolved = link ? this.plugin.resolveIconLink(link) : null;
    const title = resolved?.name || t('入口 · {name}', { name: this.plugin.copyName(this.copyId) });
    const copyIcon = String(data.icon || '').trim();
    const fillIcon = (container: HTMLElement, size: number): void => {
      container.empty();
      if (!resolved && copyIcon) {
        if (hasIcon(copyIcon)) {
          setHtml(container, iconHtml(copyIcon, size));
          return;
        }
        const span = container.createSpan({ attr: { 'aria-hidden': 'true' } });
        setIcon(span, copyIcon);
        return;
      }
      if (!resolved) {
        setHtml(container, brandHtml(size));
        return;
      }
      const name = resolved.icon || '';
      if (hasIcon(name)) {
        setHtml(container, iconHtml(name, size));
        return;
      }
      const span = container.createSpan({ attr: { 'aria-hidden': 'true' } });
      setIcon(span, name || 'box');
    };
    const tint = String(data.color || '').trim();
    const applyTint = (el: HTMLElement): void => {
      if (tint) el.style.color = tint;
      else el.style.removeProperty('color');
    };
    if (this.ribbonEl) {
      fillIcon(this.ribbonEl, 18);
      applyTint(this.ribbonEl);
      this.ribbonEl.setAttribute('aria-label', title);
    }
    if (this.statusbarEl) {
      const ic = this.statusbarEl.querySelector<HTMLElement>('.bzhm-host-statusbar-ic');
      if (ic) {
        fillIcon(ic, 13);
        applyTint(ic);
      }
      this.statusbarEl.setAttribute('aria-label', title);
    }
    for (const el of this.headerActions) {
      fillIcon(el, 18);
      applyTint(el);
      el.setAttribute('aria-label', title);
    }
  }

  /** 主区域最近的 leaf；最近活跃的可能是侧栏书签/搜索页，页眉图标在那儿看不见 */
  private mainLeaf(): WorkspaceLeaf | null {
    const ws = this.app.workspace as unknown as {
      rootSplit?: unknown;
      getMostRecentLeaf?: (root?: unknown) => WorkspaceLeaf | null;
    };
    const active = ws.getMostRecentLeaf?.();
    if (active && this.sideOf(active) === null) return active;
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
        const commands = (this.app as unknown as {
          commands?: { executeCommandById?: (id: string) => boolean };
        }).commands;
        ok = commands?.executeCommandById?.(entry.command) !== false;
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
      this.edgeEl?.classList.remove('bzhm-host-edge--open');
    }
  }

  /* ==================== 形态切换 / 清理 ==================== */

  /** 关掉所有由本插件创建的原生页（迁移到缩略形态时先收走，避免留下空标签） */
  private detachAllLeaves(except?: WorkspaceLeaf): void {
    for (const leaf of this.app.workspace.getLeavesOfType(this.viewType)) {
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
    const el = createDiv();
    el.className = 'bzhm-host-shelf';
    document.body.appendChild(el);
    this.shelf = el;
    return el;
  }

  private clearPeripheral(...kinds: Array<'bottom' | 'island' | 'edge' | 'ribbon' | 'statusbar' | 'header'>): void {
    for (const kind of kinds) {
      if (kind === 'bottom' && this.bottomEl) {
        this.bottomEl.remove();
        this.bottomEl = null;
      } else if (kind === 'island' && (this.islandView || this.islandEl)) {
        this.islandOff?.();
        this.islandOff = null;
        this.islandView?.destroy();
        this.islandView = null;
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
    if (!left?.removeRibbonAction) {
      this.ribbonItemId = null;
      return;
    }
    try {
      left.removeRibbonAction(this.ribbonItemId ?? `${this.plugin.manifest.id}:${t('入口')}`);
    } catch {
      /* 内部 API 变动时静默：至少 DOM 已经摘掉 */
    }
    this.ribbonItemId = null;
  }

  /** 面板根当前挂在哪种宿主里 */
  private ownerOf(root: HTMLElement): HostKind | null {
    if (root.closest('.bzhm-host-pop-layer')) return this.popKind ?? this.kind;
    if (root.closest('.bzhm-host-float-layer')) return 'float';
    if (root.closest('.bzhm-host-edge')) {
      return (this.kind === 'edge-right' ? 'edge-right' : 'edge-left');
    }
    const leaf = this.hostLeaf(root);
    if (leaf) return this.sideOf(leaf) ?? 'tab';
    return null;
  }

  private hostLeaf(root: HTMLElement): WorkspaceLeaf | null {
    for (const leaf of this.app.workspace.getLeavesOfType(this.viewType)) {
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
      // 多副本各管各的：Esc 只关当前活动（最近点过）的那份，不能一下把所有副本全关了
      const activeId = (this.plugin as unknown as { activeId?: string }).activeId;
      if (typeof activeId === 'string' && activeId && activeId !== this.copyId) return;
      const root = this.panel.get();
      if (!root) return;
      // 有模态框开着（安装窗 / 别的插件的引导窗）时，Esc 归它，别顺带把面板也关了
      if (document.querySelector('.modal-container')) return;
      // 纸感设置层 / 添加层开着时同理：Esc 只关当前这一层，面板留在原地
      if (document.querySelector('.bzhm-mdl-layer')) return;
      // 工作台的组件库 / 放大查看 / 卡片菜单开着时：Esc 归那一层，别把整个浮窗关掉
      if (document.querySelector('.bzhm-wb-pick-layer, .bzhm-wb-expand-layer, .bzhm-wb-menu')) return;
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
    el.classList.add('bzhm-host-draggable');
    el.setAttribute('draggable', 'false');
    // 岛的可读名字用内部 sr-only 文本；这里只清掉会变成悬停气泡的 aria-label
    el.removeAttribute('aria-label');
    el.removeAttribute('title');
    // 捕获阶段先拿 pointerdown：页眉图标由 Obsidian 的 addAction 创建，
    // 它自己的点击监听在冒泡阶段，不会影响这里的拖动起手。
    el.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      /* 胶囊里的按钮 / 输入框 / 展开面板不参与拖拽：否则按「暂停」会先被判成拖岛。
         但触发物本身就是按钮时（底栏把手），它的内层图标不能把自己排除掉。 */
      const target = e.target as Element | null;
      const ctrl = target?.closest('button, a, input, textarea, select, .bzhm-island-panel, .bzhm-island-widget, [contenteditable="true"]');
      if (ctrl && ctrl !== el) return;
      /* 和浮窗一样等移动超过 8px 才真正起拖：单击要留给「展开卡片」 */
      let started = false;
      let holdTimer = 0;
      const cleanup = (): void => {
        document.removeEventListener('pointermove', move, true);
        document.removeEventListener('pointerup', up, true);
        document.removeEventListener('pointercancel', up, true);
      };
      const move = (ev: PointerEvent): void => {
        if (started) return;
        if (holdTimer) { window.clearTimeout(holdTimer); holdTimer = 0; }
        if (Math.hypot(ev.clientX - e.clientX, ev.clientY - e.clientY) < 8) return;
        started = true;
        cleanup();
        this.beginDrag(e, false, true, el);
        this.queueMove(ev);
      };
      const up = (): void => {
        if (holdTimer) { window.clearTimeout(holdTimer); holdTimer = 0; }
        this.gestureCleanup = null;
        cleanup();
      };
      // 移动端没有栏内排序：长按弹出图标链接菜单，随后的点按被 suppressClickUntil 吞掉
      if (Platform.isMobile) {
        holdTimer = window.setTimeout(() => {
          holdTimer = 0;
          this.openIconMenu(el);
          this.suppressClickUntil = Date.now() + 600;
        }, 500);
        // 捕获阶段先拦掉长按那次点岛，避免菜单刚弹出又把面板收起；
        // 菜单里的点按要放行，否则「链接至首页浮窗 / 链接至其他」会被这层挡掉。
        const blockClick = (ev: MouseEvent): void => {
          document.removeEventListener('click', blockClick, true);
          if ((ev.target as HTMLElement | null)?.closest('.bzhm-menu')) return;
          if (Date.now() < this.suppressClickUntil) {
            ev.stopPropagation();
            ev.preventDefault();
          }
        };
        document.addEventListener('click', blockClick, true);
      }
      document.addEventListener('pointermove', move, true);
      document.addEventListener('pointerup', up, true);
      document.addEventListener('pointercancel', up, true);
      this.gestureCleanup = () => {
        if (holdTimer) { window.clearTimeout(holdTimer); holdTimer = 0; }
        cleanup();
      };
    }, { capture: true });
  }

  /** 拖完缩略形态后，浏览器还会补一个 click；这个窗口内吞掉 */
  private clickAllowed(): boolean {
    return !this.auxPress && Date.now() >= this.suppressClickUntil;
  }

  /**
   * 长按图标 380ms 后进入排序：拖动中按指针位置在兄弟节点间插队。
   * 底栏、页眉、状态栏、功能区共用；点一下仍然是原来的点击行为。
   */
  private bindIconSort(el: HTMLElement, parent: HTMLElement, axis: 'x' | 'y', commit: () => void): void {
    if (Platform.isMobile || el.dataset.bzSortBound === '1') return;
    el.dataset.bzSortBound = '1';
    el.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      if (this.sortArm) {
        if (!this.sortArm.el.isConnected) this.sortArm = null;
        else return; // 一次只让一枚图标进排序
      }
      const st = {
        el,
        parent,
        axis,
        startX: e.clientX,
        startY: e.clientY,
        active: false,
        commit,
      };
      this.sortArm = st;
      const timer = window.setTimeout(() => {
        if (this.sortArm !== st) return;
        st.active = true;
        el.classList.add('bzhm-host-sorting');
        this.suppressClickUntil = Date.now() + 600;
        try {
          el.setPointerCapture?.(e.pointerId);
        } catch {
          /* 指针已释放：document 监听仍能完成排序 */
        }
      }, 380);
      const move = (ev: PointerEvent): void => {
        if (this.sortArm !== st) return;
        if (!st.active) {
          if (Math.hypot(ev.clientX - st.startX, ev.clientY - st.startY) > 6) {
            window.clearTimeout(timer);
            this.sortArm = null;
          }
          return;
        }
        ev.preventDefault();
        this.reorderByPointer(st, ev.clientX, ev.clientY);
      };
      const up = (): void => {
        window.clearTimeout(timer);
        document.removeEventListener('pointermove', move, true);
        document.removeEventListener('pointerup', up, true);
        document.removeEventListener('pointercancel', up, true);
        if (this.sortArm !== st) return;
        this.sortArm = null;
        if (!st.active) return;
        el.classList.remove('bzhm-host-sorting');
        this.suppressClickUntil = Date.now() + 350;
        commit();
      };
      document.addEventListener('pointermove', move, true);
      document.addEventListener('pointerup', up, true);
      document.addEventListener('pointercancel', up, true);
    });
  }

  /**
   * 缩略入口的组合手势：长按 = 在原生区里换位；直接拖动 = 原来那套换形态。
   * 两者共用一次 pointerdown，避免互相抢手势。
   */
  private bindTriggerGesture(
    el: HTMLElement,
    sort?: { parent: HTMLElement; axis: 'x' | 'y'; commit: () => void },
  ): void {
    if (el.dataset.bzTriggerBound === '1') return;
    el.dataset.bzTriggerBound = '1';
    el.classList.add('bzhm-host-draggable');
    this.applyPinnedState();
    el.setAttribute('draggable', 'false');
    if (!el.classList.contains('bzhm-host-bottom-home') && !el.getAttribute('aria-label')) {
      el.setAttribute('aria-label', t('入口（拖动换形态）'));
    }
    el.removeAttribute('title');
    el.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      const pinned = this.plugin.getCopyData(this.copyId).pinned === true;
      if (this.sortArm) {
        // 上一轮手势没收到 up（拖出窗口 / 指针被系统收走）会留下死锁，让所有触发物一起失灵
        if (!this.sortArm.el.isConnected) this.sortArm = null;
        else return; // 一次只让一枚图标进排序，别互抢
      }
      let sortArm: NonNullable<HostManager['sortArm']> | null = null;
      let timer = 0;
      let dragging = false;
      const detach = (): void => {
        window.clearTimeout(timer);
        document.removeEventListener('pointermove', move, true);
        document.removeEventListener('pointerup', up, true);
        document.removeEventListener('pointercancel', up, true);
      };
      if (!pinned && sort && !Platform.isMobile) {
        sortArm = {
          el, parent: sort.parent, axis: sort.axis, startX: e.clientX, startY: e.clientY,
          active: false, commit: sort.commit,
        };
        this.sortArm = sortArm;
        timer = window.setTimeout(() => {
          if (this.sortArm !== sortArm) return;
          sortArm!.active = true;
          el.classList.add('bzhm-host-sorting');
          this.suppressClickUntil = Date.now() + 600;
          try {
            el.setPointerCapture?.(e.pointerId);
          } catch {
            /* 指针已释放：排序仍可完成，只是拖出窗口后可能收不到 up */
          }
        }, 380);
      } else if (Platform.isMobile) {
        // 移动端没有栏内排序：长按弹出图标链接菜单，随后的点按被 suppressClickUntil 吞掉
        timer = window.setTimeout(() => {
          if (dragging) return;
          this.openIconMenu(el);
          this.suppressClickUntil = Date.now() + 600;
        }, 500);
      }
      const move = (ev: PointerEvent): void => {
        if (pinned) return;
        if (dragging) return;
        if (sortArm?.active) {
          ev.preventDefault();
          this.reorderByPointer(sortArm, ev.clientX, ev.clientY);
          return;
        }
        if (Math.hypot(ev.clientX - e.clientX, ev.clientY - e.clientY) < 8) return;
        dragging = true;
        detach();
        if (this.sortArm === sortArm) this.sortArm = null;
        /* 传按下那一刻的事件：pointermove 的 button 是 -1，起手点也必须留在按下位置 */
        if (ev.cancelable) ev.preventDefault();
        this.beginDrag(e, false, true, el);
        try {
          el.setPointerCapture?.(e.pointerId);
        } catch {
          /* 合成事件 / 指针已释放：window 监听仍能完成拖动 */
        }
        // 已经把阈值走完了：这一帧就算拖动，别等下一次 move（松手早会被当成单击）
        this.queueMove(ev);
      };
      const up = (): void => {
        detach();
        if (sortArm && this.sortArm === sortArm) {
          this.sortArm = null;
          if (sortArm.active) {
            el.classList.remove('bzhm-host-sorting');
            this.suppressClickUntil = Date.now() + 350;
            sortArm.commit();
          }
        }
      };
      document.addEventListener('pointermove', move, true);
      document.addEventListener('pointerup', up, true);
      document.addEventListener('pointercancel', up, true);
    });
  }

  private reorderByPointer(st: NonNullable<HostManager['sortArm']>, x: number, y: number): void {
    const sibs = Array.from(st.parent.children).filter((n) => n !== st.el) as HTMLElement[];
    let before: HTMLElement | null = null;
    for (const sib of sibs) {
      const r = sib.getBoundingClientRect();
      const mid = st.axis === 'x' ? r.left + r.width / 2 : r.top + r.height / 2;
      const pos = st.axis === 'x' ? x : y;
      if (pos < mid) {
        before = sib;
        break;
      }
    }
    if (before) {
      if (st.el.nextElementSibling !== before) st.parent.insertBefore(st.el, before);
    } else if (st.parent.lastElementChild !== st.el) {
      st.parent.appendChild(st.el);
    }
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
    else if (kind === 'island' && !this.islandView) this.mountIsland();
    else if (kind === 'ribbon' && !this.ribbonEl?.isConnected) this.mountRibbonEntry();
    else if (kind === 'statusbar' && !this.statusbarEl?.isConnected) this.mountStatusbarEntry();
    else if (kind === 'header' && this.headerActions.length === 0) this.mountHeaderEntry();

    const layer = createDiv();
    layer.className = `bzhm-host-pop-layer bzhm-host-pop-layer--${kind} bzhm-noscroll`;
    const root = this.panel.ensure();
    layer.appendChild(root);
    document.body.appendChild(layer);
    root.classList.add('bzhm-host-host--pop');
    root.classList.remove('bzhm-host-host--float', 'bzhm-host-host--embedded', 'bzhm-host-host--edge', 'bzhm-host-host--positioned');
    root.style.removeProperty('left');
    root.style.removeProperty('top');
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
    this.plugin.checkAnnouncementOnSurface?.();
  }

  private hidePop(): void {
    this.panel.setWorkbenchOverride?.(undefined);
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
    const animate = !!root && root.classList.contains('bzhm-host-host--pop')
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
    root.classList.add('bzhm-host-host--pop--leaving');
    this.popLeaveTimer = window.setTimeout(() => {
      this.popLeaveTimer = 0;
      layer.remove();
      root.classList.remove('bzhm-host-host--pop', 'bzhm-host-host--pop--leaving');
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
      if (target.closest('.bzhm-host-pop-trigger')) return;
      // bz 的「内容首页」图标：接管后它就是本面板的开关，自己的 toggle 在 click 里处理。
      // 若这里先收，click 再判断「开没开」时永远是没开，第二次点就关不掉。
      if (target.closest('[data-bzhm-host-trigger]')) return;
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
        if (cls.startsWith('bzhm-host-host--enter-')) root.classList.remove(cls);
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
    root.classList.add(`bzhm-host-host--enter-${kind}`);
  }

  /** 原型里正文会跟着形态变一下：左/右栏页推 12px，其余形态轻微下沉一次 */
  private settleNote(kind: HostKind): void {
    if (kind === 'tab') return;
    const leaf = this.mainLeaf();
    const view = leaf?.view as unknown as { getViewType?: () => string; contentEl?: HTMLElement } | null;
    if (!view || view.getViewType?.() !== 'markdown' || !view.contentEl) return;
    const el = view.contentEl;
    const cls = kind === 'left' ? 'bzhm-host-note-settle-r'
      : kind === 'right' ? 'bzhm-host-note-settle-l'
        : 'bzhm-host-note-sink';
    el.classList.remove('bzhm-host-note-sink', 'bzhm-host-note-settle-l', 'bzhm-host-note-settle-r');
    void el.offsetWidth;
    el.classList.add(cls);
    const done = (): void => { el.classList.remove(cls); };
    el.addEventListener('animationend', done, { once: true });
  }

  /** 触发物自己的入场：dockRise / islandDrop / railInL·R / spotPulse(.62s) */
  private enterTrigger(kind: HostKind): void {
    let el: HTMLElement | null = null;
    if (kind === 'bottom') el = this.bottomEl;
    else if (kind === 'island') el = this.islandView?.el ?? null;
    else if (kind === 'edge-left' || kind === 'edge-right') {
      el = this.edgeEl?.querySelector<HTMLElement>('.bzhm-host-edge-rail') ?? null;
    } else if (kind === 'ribbon') el = this.ribbonEl;
    else if (kind === 'statusbar') el = this.statusbarEl;
    else if (kind === 'header') el = this.headerActions[this.headerActions.length - 1] ?? null;
    if (!el) return;
    const cls = `bzhm-host-trigger-enter--${kind}`;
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
      el.classList.remove('bzhm-host-tab-glow');
      void el.offsetWidth;
      el.classList.add('bzhm-host-tab-glow');
      window.setTimeout(() => el.classList.remove('bzhm-host-tab-glow'), 760);
    };
    window.requestAnimationFrame(() => window.requestAnimationFrame(run));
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

  /** 每个副本第一次打开：横杠常显一次 + 浮出「拖到任意落点」提示；拖过一次后不再出现 */
  private armGripHint(): void {
    if (Platform.isMobile || this.disposed) return;
    /* 侧栏 / 标签页里的面板很窄，气泡会压住头行；这些形态靠横杠本身即可 */
    if (this.kind !== 'float') return;
    if (this.hintData.gripHintDone) return;
    const root = this.panel.get();
    if (!root) return;
    const opens = (this.hintData.gripOpens ?? 0) + 1;
    this.plugin.patchCopy(this.copyId, { gripOpens: opens });
    // 每份副本只在第一次打开时主动提示；之后回到「接近才渐显」
    if (opens > 1) return;
    const grip = root.querySelector<HTMLElement>('.bzhm-grip');
    if (grip) this.setGripState(grip, 'hidden');
    this.gripState = 'hidden';
    this.ensureGripTip(root);
    root.classList.add('bzhm-host-grip-hint');
    // 浮窗贴顶时气泡会出屏，改为落在面板内部顶行
    const tip = root.querySelector<HTMLElement>('.bzhm-host-grip-tip');
    tip?.classList.toggle('bzhm-host-grip-tip--inside', root.getBoundingClientRect().top < 84);
  }

  private ensureGripTip(root: HTMLElement): HTMLElement {
    let tip = root.querySelector<HTMLElement>('.bzhm-host-grip-tip');
    if (!tip) {
      tip = createDiv();
      tip.className = 'bzhm-host-grip-tip';
      root.appendChild(tip);
    }
    setHtml(tip, '<span class="bzhm-tip-ic"><i></i></span>'
      + `<span class="bzhm-tip-tx"><b>${t('按住横杠，拖到任意落点')}</b>`
      + `<span>${t('左栏 · 底栏 · 灵动岛 · 贴边')}</span></span>`);
    return tip;
  }

  /** 成功停靠一次后收起引导；状态写进副本数据 */
  private markGripHintDone(): void {
    if (this.hintData.gripHintDone) return;
    this.plugin.patchCopy(this.copyId, { gripHintDone: true });
    const root = this.panel.get();
    root?.classList.remove('bzhm-host-grip-hint');
    const grip = root?.querySelector<HTMLElement>('.bzhm-grip');
    if (grip) this.setGripState(grip, 'hidden');
    this.gripState = 'hidden';
  }

  /** 横杠三态：hidden / hover / near；near 的插值透明度写进 --bzhm-grip-o，样式由 CSS 类接管 */
  private setGripState(grip: HTMLElement, state: 'hidden' | 'hover' | 'near', nearOpacity?: number): void {
    grip.classList.toggle('bzhm-grip--hover', state === 'hover');
    grip.classList.toggle('bzhm-grip--near', state === 'near');
    grip.style.setProperty('--bzhm-grip-o', state === 'near' && nearOpacity !== undefined ? nearOpacity.toFixed(3) : '');
  }

  /** 指针移动：椭圆感应区（上方宽、下方窄），进入 / 退出用不同阈值；接近只插值透明度 */
  private onGripMove(e: PointerEvent): void {
    if (this.disposed || Platform.isMobile || this.drag) return;
    if (this.kind !== 'float') return;
    const root = this.panel.get();
    if (!root?.isConnected || !this.isVisible()) return;
    const grip = root.querySelector<HTMLElement>('.bzhm-grip');
    const bar = grip?.querySelector<HTMLElement>('.bzhm-grip-bar');
    if (!grip || !bar) return;
    const rect = bar.getBoundingClientRect();
    const dx = e.clientX - (rect.left + rect.width / 2);
    const dy = e.clientY - (rect.top + rect.height / 2);
    const hint = root.classList.contains('bzhm-host-grip-hint');
    const hover = Math.abs(dx) < 26 && Math.abs(dy) < 18;

    if (hover) {
      this.cancelGripHide();
      this.setGripState(grip, 'hover');
      this.gripState = 'hover';
      return;
    }
    if (hint) {
      this.setGripState(grip, 'hidden');
      this.gripState = 'hidden';
      return;
    }

    const ry = dy < 0 ? 110 : 48;
    const ellipse = (dx * dx) / (220 * 220) + (dy * dy) / (ry * ry);
    const inside = (this.gripState === 'near' || this.gripState === 'hover')
      ? ellipse < 1.35
      : ellipse < 0.92;
    if (inside) {
      this.cancelGripHide();
      this.gripState = 'near';
      const k = Math.min(1, Math.max(0, (1 - Math.sqrt(ellipse)) / 0.78));
      const sm = k * k * (3 - 2 * k);
      this.setGripState(grip, 'near', 0.05 + 0.53 * sm);
      return;
    }
    this.scheduleGripHide(grip);
  }

  private cancelGripHide(): void {
    if (this.gripHideTimer) {
      window.clearTimeout(this.gripHideTimer);
      this.gripHideTimer = 0;
    }
  }

  private scheduleGripHide(grip: HTMLElement): void {
    if (this.gripState === 'hidden' || this.gripHideTimer) return;
    // 边缘来回晃：先等 280ms 再熄灭
    this.gripHideTimer = window.setTimeout(() => {
      this.gripHideTimer = 0;
      this.setGripState(grip, 'hidden');
      this.gripState = 'hidden';
    }, 280);
  }

  beginDrag(e: PointerEvent, fromTabHeader = false, fromCompact = false, sourceEl?: HTMLElement | null): void {
    /* 只对按下事件校验左键：缩略入口从 pointermove 起拖（button = -1），这里拦掉就再也拖不动了 */
    if (e.type === 'pointerdown' && e.button !== 0) return;
    const root = this.panel.ensure();
    if (!root) return;
    // 开始拖动即收掉首开提示：引导结束
    if (!fromCompact && !fromTabHeader && root.classList.contains('bzhm-host-grip-hint')) {
      root.classList.remove('bzhm-host-grip-hint');
      const hintGrip = root.querySelector<HTMLElement>('.bzhm-grip');
      if (hintGrip) this.setGripState(hintGrip, 'hidden');
      this.gripState = 'hidden';
    }
    this.markActive();
    // 标签头还要负责「点击激活」、缩略形态还要负责「点击展开」，pointerdown 不能拦
    if (!fromTabHeader && !fromCompact) {
      e.preventDefault();
      e.stopPropagation();
    }
    const grip = fromTabHeader || fromCompact
      ? null
      : (e.target as Element).closest<HTMLElement>('.bzhm-grip');
    try {
      grip?.setPointerCapture?.(e.pointerId);
    } catch {
      /* 合成事件/已释放的指针：没有 capture 也能靠 window 监听完成拖动 */
    }
    const rect = root.getBoundingClientRect();
    const source = sourceEl ?? (fromCompact ? (e.currentTarget as HTMLElement | null) : null);
    const sourceRect = source?.getBoundingClientRect() ?? null;
    const fromFloat = !fromCompact && !!root.closest('.bzhm-host-float-layer');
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
    if (this.dragRaf) { window.cancelAnimationFrame(this.dragRaf); this.dragRaf = 0; }
    this.clearBlankHint();
    if (fromFloat) {
      // 原型：浮窗原地淡下去，一张纸片跟着指针；松手落在别处就是换位置，落在落点就停靠
      root.classList.add('bzhm-host-host--dragging', 'bzhm-host-host--drag-ghost');
      this.showDragPaper(rect);
    } else {
      root.classList.add('bzhm-host-host--dragging-out');
    }
    const move = (ev: PointerEvent): void => this.queueMove(ev);
    const up = (ev: PointerEvent): void => {
      this.dragCleanup?.();
      this.dragCleanup = null;
      if (this.dragRaf) { window.cancelAnimationFrame(this.dragRaf); this.dragRaf = 0; }
      this.pendingMove = null;
      void this.onDragEnd(ev);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
    this.dragCleanup = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
    };
  }

  /** pointermove 高频回调：只挂最后一帧坐标，rAF 里合并跑落点判定与纸片位移 */
  private queueMove(e: PointerEvent): void {
    this.pendingMove = { x: e.clientX, y: e.clientY };
    if (this.dragRaf) return;
    this.dragRaf = window.requestAnimationFrame(() => {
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

  /** 浮窗拖动时的纸片：和换形态的那张同一套皮（.bzhm-host-motion-ghost） */
  private showDragPaper(rect: DOMRect): void {
    this.clearDragPaper();
    const paper = createDiv();
    paper.className = 'bzhm-host-motion-ghost';
    setHtml(paper, `<span class="bzhm-host-mg-grip"></span><span class="bzhm-host-mg-brand">${brandHtml(18)}</span>`
      + `<span class="bzhm-host-mg-label">${this.ghostLabel()}</span>`);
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
    paper.classList.add('bzhm-ghost-fading');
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
    st.root.classList.remove('bzhm-host-host--dragging', 'bzhm-host-host--dragging-out', 'bzhm-host-host--drag-ghost');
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
    const hint = createDiv();
    hint.className = 'bzhm-host-drop-hint bzhm-host-blank-hint';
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
  }

  /** 起手量一次各落点矩形与视口尺寸；resize 时缓存失效，move 帧不再逐次 getBoundingClientRect */
  private ensureDragRects(): NonNullable<HostManager['dragRects']> {
    if (this.dragRects) return this.dragRects;
    const q = (sel: string): HTMLElement | null => document.querySelector<HTMLElement>(sel);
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
    const wash = createDiv();
    wash.className = 'bzhm-host-drop-wash';
    document.body.appendChild(wash);
    this.dropWashEl = wash;
    window.requestAnimationFrame(() => wash.classList.add('on'));
    if (zone.rect) {
      const r = zone.rect;
      const layer = createDiv();
      layer.className = 'bzhm-host-drop-zone';
      layer.style.left = `${r.left}px`;
      layer.style.top = `${r.top}px`;
      layer.style.width = `${r.width}px`;
      layer.style.height = `${r.height}px`;
      // 侧栏落点贴着窗口边，方角；其余落点跟面板圆角
      if (zone.kind === 'left' || zone.kind === 'right') layer.classList.add('bzhm-square');
      const fill = createDiv();
      fill.className = 'bzhm-host-drop-fill';
      const svg = createSvg('svg');
      svg.setAttribute('class', 'bzhm-host-drop-svg');
      svg.setAttribute('viewBox', `0 0 ${Math.max(2, Math.round(r.width))} ${Math.max(2, Math.round(r.height))}`);
      svg.setAttribute('preserveAspectRatio', 'none');
      svg.setAttribute('aria-hidden', 'true');
      const path = createSvg('path');
      path.setAttribute('d', `M1 1 H${Math.max(2, Math.round(r.width) - 1)} V${Math.max(2, Math.round(r.height) - 1)} H1 Z`);
      svg.appendChild(path);
      layer.append(fill, svg);
      // 高栏位（侧栏）把胶囊放在正中；标签条这类薄条不塞，胶囊跟着指针走
      const narrow = r.width < 120 || r.height < 64;
      if (r.height >= 200) layer.appendChild(this.dropPill(zone.kind, true, narrow));
      document.body.appendChild(layer);
      this.dropEl = layer;
      window.requestAnimationFrame(() => layer.classList.add('on'));
    }
    if (!zone.rect || zone.rect.height < 200) {
      const hint = createDiv();
      hint.className = 'bzhm-host-drop-hint';
      const narrow = !!zone.rect && (zone.rect.width < 120 || zone.rect.height < 64);
      hint.appendChild(this.dropPill(zone.kind, false, narrow));
      document.body.appendChild(hint);
      this.dropHintEl = hint;
      this.positionHint(x, y);
    }
  }

  private dropPill(kind: HostKind, centered: boolean, dot = false): HTMLElement {
    const pill = createDiv();
    pill.className = `bzhm-host-drop-pill${centered ? ' bzhm-host-drop-pill--center' : ''}${dot ? ' bzhm-host-drop-pill--dot' : ''}`;
    const ic = createSpan();
    ic.className = 'bzhm-host-drop-ic';
    setHtml(ic, formIconHtml(kind, dot ? 15 : 14));
    pill.appendChild(ic);
    if (dot) return pill;
    const txt = createSpan();
    txt.className = 'bzhm-host-drop-txt';
    const name = createSpan();
    name.className = 'bzhm-host-drop-name';
    name.textContent = kindLabel(kind);
    const sub = createSpan();
    sub.className = 'bzhm-host-drop-sub';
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
    hint.className = `bzhm-host-drop-hint bzhm-hint--${zone.kind}`;
    if (zone.kind === 'bottom') {
      hint.style.top = `${window.innerHeight - 116}px`;
    } else if (zone.kind === 'island') {
      /* left / top / transform 都由 .bzhm-hint--island 给 */
    } else if (zone.kind === 'edge-left') {
      /* 同上 */
    } else if (zone.kind === 'edge-right') {
      hint.style.left = `${window.innerWidth - 18}px`;
    } else {
      hint.style.left = `${x}px`;
      hint.style.top = `${y - 34}px`;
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
    for (const el of document.querySelectorAll('.bzhm-host-drop-target')) {
      el.classList.remove('bzhm-host-drop-target');
    }
  }

  /** 拖动纸片/ghost 上的文案：用当前副本名，缺省回退「面板 · 拖到落点停靠」 */
  private ghostLabel(): string {
    const name = this.plugin.copyName(this.copyId);
    return name && name.trim() && name !== '主面板' ? name : t('面板');
  }

  private showGhost(x: number, y: number): void {
    if (!this.ghost) {
      const g = createDiv();
      g.className = 'bzhm-host-drag-ghost';
      const ic = createSpan();
      ic.className = 'bzhm-host-drag-ghost-ic';
      setIcon(ic, 'layout-grid');
      const titleEl = createSpan();
      titleEl.className = 'bzhm-host-drag-ghost-title';
      titleEl.textContent = this.ghostLabel();
      const sub = createSpan();
      sub.className = 'bzhm-host-drag-ghost-sub';
      sub.textContent = t('拖到落点停靠');
      g.append(ic, titleEl, sub);
      document.body.appendChild(g);
      this.ghost = g;
    }
    this.ghost.style.left = `${x + 14}px`;
    this.ghost.style.top = `${y + 14}px`;
  }

  private clearGhost(): void {
    this.ghost?.remove();
    this.ghost = null;
  }

  /* ==================== 迁移 ==================== */

  /** 右栏下拉 / 右键菜单用：公开的形态迁移入口 */
  place(kind: HostKind): Promise<void> {
    // 移动端没有 ribbon/状态栏等原生宿主，命令行切过去会像面板消失；落到浮窗
    // 但顶部灵动岛是独立悬浮层，手机上也保留。
    if (Platform.isMobile && !['float', 'left', 'right', 'tab', 'island'].includes(kind)) kind = 'float';
    return this.migrate(kind);
  }

  /**
   * 设置页点形态名：关着的副本只记「下次打开用哪种」，不把它拉起来；
   * 开着的副本走正常迁移。
   */
  setKind(kind: HostKind): void {
    if (this.isShown()) {
      void this.place(kind);
      return;
    }
    this.kind = kind;
    this.panel.setHost(kind, kindLabel(kind));
    this.plugin.patchCopy(this.copyId, { kind });
    this.persist();
  }

  /** 副本设置里改浮窗尺寸；关着的副本只落数据，下次打开用 */
  setFloatSize(size: { w: number; h: number } | null): void {
    this.floatSize = size ? { w: Math.round(size.w), h: Math.round(size.h) } : null;
    this.plugin.patchCopy(this.copyId, { floatSize: this.floatSize });
    if (this.kind === 'float' && this.isShown()) {
      const root = this.panel.get();
      if (root) {
        this.applyFloatSize(root, this.displayFloatSize());
        this.observeFloatResize(root);
      }
    }
    this.persist();
  }

  /** 复位浮窗位置与尺寸：回到居中 + 全局预设尺寸，不改开 / 关状态 */
  resetFloatBounds(): void {
    this.floatPos = null;
    this.floatSize = null;
    this.plugin.patchCopy(this.copyId, { float: null, floatSize: null });
    const root = this.panel.get();
    if (root && this.kind === 'float' && this.isShown()) {
      root.classList.remove('bzhm-host-host--positioned');
      root.style.removeProperty('left');
      root.style.removeProperty('top');
      this.applyFloatSize(root, this.displayFloatSize());
      this.observeFloatResize(root);
      this.raiseFloat();
    }
    this.persist();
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
    this.plugin.touchCopy(this.copyId);
  }

  /* ==================== 换形态动效：纸片 + 微移入场 ==================== */

  private playMorph(from: DOMRect, radius: string, panel: HTMLElement, kind: HostKind): void {
    const token = ++this.morphToken;
    const root = this.panel.get();
    // 直接打开时挂上的入场动画比 --reveal 更具体，先摘掉，否则微移不会播放
    if (root) {
      for (const cls of Array.from(root.classList)) {
        if (cls.startsWith('bzhm-host-host--enter-')) root.classList.remove(cls);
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
    const ghost = createDiv();
    ghost.className = 'bzhm-host-motion-ghost bzhm-morph-ghost';
    // 纸片固定 0,0，宽高取 from 尺寸；只动画 transform: translate + scale，origin 左上
    ghost.style.width = `${Math.round(from.width)}px`;
    ghost.style.height = `${Math.round(from.height)}px`;
    ghost.style.borderRadius = radius;
    setHtml(ghost, `<span class="bzhm-host-mg-grip"></span><span class="bzhm-host-mg-brand">${brandHtml(18)}</span>`
      + `<span class="bzhm-host-mg-label">${this.ghostLabel()}</span>`);
    document.body.appendChild(ghost);
    this.morphEl = ghost;

    const toRadius = getComputedStyle(panel).borderRadius;
    const sx = from.width > 0 ? to.width / from.width : 1;
    const sy = from.height > 0 ? to.height / from.height : 1;
    // 圆角不进 transform/布局动画：交纸片自身的圆角过渡，与纸片动画并行
    ghost.style.borderRadius = toRadius;
    const duration = this.plugin.effectiveMotion === 'lite' ? 200 : 320;
    const a = ghost.animate([
      { transform: `translate(${from.left}px, ${from.top}px) scale(1, 1)` },
      { transform: `translate(${to.left}px, ${to.top}px) scale(${sx}, ${sy})` },
    ], { duration, easing: 'cubic-bezier(.22,.8,.24,1)', fill: 'forwards' });
    let landed = false;
    const land = (): void => {
      if (landed || token !== this.morphToken) return;
      landed = true;
      ghost.style.removeProperty('will-change');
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
    if (this.saveTimer !== null) {
      window.clearTimeout(this.saveTimer);
      this.saveTimer = null;
    }
    const data: HostData = { kind: this.kind, float: this.floatPos, floatSize: this.floatSize };
    this.plugin.patchCopy(this.copyId, data);
  }

  /** 切 tab 时把「右上角图标」补到新的激活视图 */
  onActiveLeafChange(): void {
    if (this.kind === 'header') this.installHeaderAction();
  }

  /** 删除整份副本：先关掉它自己的原生页，再摘宿主 */
  destroy(): void {
    for (const leaf of this.app.workspace.getLeavesOfType(this.viewType)) {
      leaf.detach();
    }
    this.dispose();
  }

  /** 插件卸载：摘掉所有自绘宿主 */
  dispose(): void {
    this.persist();
    this.disposed = true;
    this.dragCleanup?.();
    this.dragCleanup = null;
    this.gestureCleanup?.();
    this.gestureCleanup = null;
    if (this.saveTimer !== null) {
      window.clearTimeout(this.saveTimer);
      this.saveTimer = null;
    }
    if (this.gripHintTimer) window.clearTimeout(this.gripHintTimer);
    if (this.gripHideTimer) window.clearTimeout(this.gripHideTimer);
    if (this.gripMoveHandler) {
      document.removeEventListener('pointermove', this.gripMoveHandler);
      this.gripMoveHandler = null;
    }
    if (this.popLeaveTimer) window.clearTimeout(this.popLeaveTimer);
    if (this.dragRaf) window.cancelAnimationFrame(this.dragRaf);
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
    this.keyboardKeeper?.stop();
    this.keyboardKeeper = null;
    this.floatLayer?.remove();
    this.floatLayer = null;
    this.shelf?.remove();
    this.shelf = null;
    this.panel.destroy();
  }
}
