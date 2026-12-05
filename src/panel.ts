/**
 * 入口面板：Home 唯一的内容形态——一张「入口清单」。
 *
 * 版式 1:1 对齐 design/forms-prototype.html：
 *   头行：近 7 天周历 + 日期 + 复制/关闭
 *   三栏：入口（含今天动静）/ 今天白卡 / 最近 + 快捷操作 + 横杠提示 + 形态下拉
 *   容器查询：≤779 两栏（收掉白卡）、≤559 单列（收掉右栏，底部出形态胶囊）
 *
 * 类名统一 bzhm- 前缀：bz 首页也用 .bz-home-* 一套，两个插件同时启用时同名会互相
 * 覆盖，故这里刻意不复用它的类名。
 */
import { Platform, setIcon } from 'obsidian';
import type { BzHomeEntry } from './registry';

export interface PanelRecent {
  entry: BzHomeEntry;
  time: string;
}

/** 时间线一条：入口名 + 动作 + 时间；只记动作，不搬正文 */
export interface PanelTimelineItem {
  /** 今天 / 昨天 / 8月12日；用于分组小标题 */
  day?: string;
  time: string;
  name: string;
  title: string;
  sub: string;
  color?: string;
  /** 原始时间戳（导出用；渲染只认 day/time） */
  at?: number;
}

export type QuickKind = 'new' | 'search' | 'settings';

export interface PanelApi {
  entries(): BzHomeEntry[];
  run(entry: BzHomeEntry): void;
  /** 行尾灰字：外部插件的安装状态优先于副题 */
  badge?(entry: BzHomeEntry): string;
  /** 该行是否灰化（外部插件没装好） */
  dim?(entry: BzHomeEntry): boolean;
  /** 今天有动静：彩点落色、计入「N 个入口今天有动静」 */
  hot?(entry: BzHomeEntry): boolean;
  /** 头部复制钮：复制当前面板副本 */
  duplicate?(): void;
  /** 头部关闭钮 */
  close?(): void;
  /** 入口列标题右侧的加号 */
  add?(panelEl: HTMLElement): void;
  /** 右上角齿轮：纸感设置层 */
  settings?(panelEl: HTMLElement): void;
  /** 最近打开过的入口（最多 4 条） */
  recent?(): PanelRecent[];
  /** 时间线（L2 动作级）；没有数据时显示空态 */
  timeline?(): PanelTimelineItem[];
  /** 时间线脚注的数据级别：有行为流写 L2，只有本机打开记录写 L1 */
  timelineLevel?(): string;
  /** 时间线「N 个入口有动静」：有行为流时按行为流里的域算 */
  timelineHot?(): number;
  /** 面板销毁前，宿主用来收掉挂在外面的纸感层 */
  destroy?(): void;
  /** 右栏快捷操作 */
  quick?(kind: QuickKind): void;
  /** 副本名（形态菜单里不展示，保留给宿主） */
  copyName?: string;
  /** 形态下拉：直接切到另一种宿主 */
  place?(kind: string): void;
}

const SHAPES: Array<[string, string]> = [
  ['float', '浮窗'],
  ['left', '左栏页'],
  ['right', '右栏页'],
  ['tab', '标签页'],
  ['bottom', '底栏'],
  ['island', '灵动岛'],
  ['edge-left', '左贴边'],
  ['edge-right', '右贴边'],
  ['ribbon', '图标区'],
  ['statusbar', '状态栏'],
  ['header', '页眉图标'],
];

/** 移动端状态栏 / ribbon / 页眉 / 底栏这些原生宿主不一定存在，别把用户送进看不见的形态 */
const MOBILE_SHAPES = new Set(['float', 'left', 'right', 'tab']);
const shapesForUi = (): Array<[string, string]> => (
  Platform.isMobile ? SHAPES.filter(([kind]) => MOBILE_SHAPES.has(kind)) : SHAPES
);

/** 与 forms-prototype 同一套 20×20 线性图标（内联，避免 Lucide 圆角/比例不同） */
const ICONS: Record<string, string> = {
  float: '<rect x="3" y="4.5" width="14" height="11" rx="2.2"/><rect x="6.2" y="7.4" width="7.6" height="4.8" rx="1"/>',
  left: '<rect x="3" y="4.5" width="14" height="11" rx="2.2"/><path d="M8 4.5v11"/>',
  right: '<rect x="3" y="4.5" width="14" height="11" rx="2.2"/><path d="M12 4.5v11"/>',
  tab: '<rect x="3" y="5.2" width="14" height="10.4" rx="2"/><path d="M3 8.6h14"/><path d="M6.2 8.6V5.2"/>',
  bottom: '<rect x="3" y="4.5" width="14" height="11" rx="2.2"/><path d="M3 12.6h14"/>',
  island: '<rect x="4.2" y="3.6" width="11.6" height="4.6" rx="2.3"/>',
  'edge-left': '<rect x="3" y="4.5" width="14" height="11" rx="2.2"/><path d="M5.6 8v4"/>',
  'edge-right': '<rect x="3" y="4.5" width="14" height="11" rx="2.2"/><path d="M14.4 8v4"/>',
  ribbon: '<rect x="3" y="4.5" width="14" height="11" rx="2.2"/><circle cx="6.6" cy="8.6" r=".85"/><circle cx="6.6" cy="11.4" r=".85"/>',
  statusbar: '<rect x="3" y="4.5" width="14" height="11" rx="2.2"/><path d="M3 12.8h14"/><path d="M12.4 15.1h2.6"/>',
  header: '<rect x="3" y="4.5" width="14" height="11" rx="2.2"/><path d="M3 8.2h14"/><circle cx="14.6" cy="6.3" r=".8"/>',
  book: '<path d="M5.2 3.4h9.1a1 1 0 0 1 1 1v11.2a1 1 0 0 1-1 1H5.2a1 1 0 0 1-1-1V4.4a1 1 0 0 1 1-1Z"/><path d="M8.1 3.4v13.2"/>',
  cards: '<rect x="3.2" y="5.6" width="11.2" height="9.8" rx="2"/><path d="M6.2 3.6h9.5a1 1 0 0 1 1 1v9.5"/><path d="M6.4 9.2h5"/>',
  wallet: '<path d="M3.6 6.4a2 2 0 0 1 2-2h8.7a1 1 0 0 1 1 1v1.2"/><rect x="3.6" y="6.4" width="12.8" height="9.8" rx="2"/><path d="M12.6 11.3h3.8"/>',
  pen: '<path d="M12.9 3.7l3.4 3.4L7.2 16.2l-4 .9.9-4Z"/>',
  memo: '<rect x="4" y="3.6" width="12" height="12.8" rx="2"/><path d="M7.2 7.4h5.6M7.2 10.4h4.2"/>',
  shelf: '<path d="M4 3.8v12.4M8.6 3.8v12.4M13.2 3.8v12.4"/><path d="M3 16.6h14"/>',
  film: '<rect x="3.4" y="4.6" width="13.2" height="10.8" rx="2"/><path d="M7 4.6v10.8M13 4.6v10.8M3.4 10h13.2"/>',
  copy: '<rect x="7" y="7" width="9" height="9" rx="1.6"/><path d="M13 7V5.6A1.6 1.6 0 0 0 11.4 4H5.6A1.6 1.6 0 0 0 4 5.6v5.8A1.6 1.6 0 0 0 5.6 13H7"/>',
  x: '<path d="M5 5l10 10M15 5L5 15"/>',
  plus: '<path d="M10 4.5v11M4.5 10h11"/>',
  search: '<circle cx="9" cy="9" r="5"/><path d="M12.8 12.8l3.6 3.6"/>',
  more: '<circle cx="5" cy="10" r="1"/><circle cx="10" cy="10" r="1"/><circle cx="15" cy="10" r="1"/>',
  grip: '<circle cx="7" cy="6" r="1"/><circle cx="13" cy="6" r="1"/><circle cx="7" cy="10" r="1"/><circle cx="13" cy="10" r="1"/><circle cx="7" cy="14" r="1"/><circle cx="13" cy="14" r="1"/>',
  chevLeft: '<path d="M12 5l-5 5 5 5"/>',
  chevRight: '<path d="M8 5l5 5-5 5"/>',
  chevDown: '<path d="M6 8l4 4 4-4"/>',
  check: '<path d="M4.2 10.4l3.6 3.6 8-8.4"/>',
  file: '<path d="M5.2 3.4h5.9l3.9 3.9v9.4a1 1 0 0 1-1 1H5.2a1 1 0 0 1-1-1V4.4a1 1 0 0 1 1-1Z"/><path d="M11 3.4v4h4"/>',
  folder: '<path d="M3.5 6.4a2 2 0 0 1 2-2h2.9l1.5 2h4.6a2 2 0 0 1 2 2v5.8a2 2 0 0 1-2 2H5.5a2 2 0 0 1-2-2Z"/>',
  graph: '<circle cx="6" cy="13.2" r="1.5"/><circle cx="10.5" cy="6.4" r="1.5"/><circle cx="15" cy="12" r="1.5"/><path d="M7.2 11.9l2.2-3.7M11.9 7.5l2.2 3.1"/>',
  settings: '<circle cx="10" cy="10" r="2.5"/><path d="M10 3.2v1.5M10 15.3v1.5M16.8 10h-1.5M4.7 10H3.2M14.8 5.2l-1 1M6.2 13.8l-1 1M14.8 14.8l-1-1M6.2 6.2l-1-1"/>',
  gear: '<path d="M8.3 3.6h3.4l.4 1.6 1.4.8 1.6-.5 1.7 2.9-1.2 1.2v1.6l1.2 1.2-1.7 2.9-1.6-.5-1.4.8-.4 1.6H8.3l-.4-1.6-1.4-.8-1.6.5-1.7-2.9 1.2-1.2v-1.6L3.2 8.4l1.7-2.9 1.6.5 1.4-.8Z"/><circle cx="10" cy="10" r="2.2"/>',
  layout: '<rect x="3" y="4.5" width="14" height="11" rx="2.2"/><path d="M8 4.5v11"/>',
  calendar: '<rect x="3.5" y="5" width="13" height="11" rx="2"/><path d="M3.5 8.4h13M7 3.5v3M13 3.5v3"/>',
  todo: '<rect x="4" y="4" width="12" height="12" rx="3"/><path d="M7.2 10.2l2 2 3.8-4"/>',
  clock: '<circle cx="10" cy="10" r="6"/><path d="M10 6.4V10l2.5 1.5"/>',
  repeat: '<path d="M5 7.6A5 5 0 0 1 15 9M15 12.4A5 5 0 0 1 5 11"/><path d="M5 4.6v3h3M15 15.4v-3h-3"/>',
  plugin: '<path d="M7.7 3.6a2.1 2.1 0 0 1 4.2 0v1h2.2a1.3 1.3 0 0 1 1.3 1.3v2.1h1a2.1 2.1 0 0 1 0 4.2h-1v2.1a1.3 1.3 0 0 1-1.3 1.3h-2.2v-1a2.1 2.1 0 0 0-4.2 0v1H5.5a1.3 1.3 0 0 1-1.3-1.3v-2.1h1a2.1 2.1 0 0 0 0-4.2h-1V5.9a1.3 1.3 0 0 1 1.3-1.3h2.2Z"/>',
  command: '<rect x="3.5" y="4.5" width="13" height="11" rx="2.2"/><path d="M6.8 8l2.2 2.2-2.2 2.2M10.6 12.4h2.8"/>',
  link: '<path d="M8.2 11.8l3.6-3.6"/><path d="M7.3 6.2l1.4-1.4a3.2 3.2 0 0 1 4.5 4.5l-1.4 1.4"/><path d="M12.7 13.8l-1.4 1.4a3.2 3.2 0 0 1-4.5-4.5l1.4-1.4"/>',
  image: '<rect x="3.5" y="4.5" width="13" height="11" rx="2"/><circle cx="7.3" cy="8.1" r="1.1"/><path d="M4.6 13.6l3.4-3.4 2.3 2.3 1.6-1.6 3.5 3.5"/>',
  terminal: '<rect x="3.2" y="4.5" width="13.6" height="11" rx="2"/><path d="M3.2 7.8h13.6"/><path d="M6.3 10.4l1.9 1.7-1.9 1.7M10.3 13.8h3"/>',
  trash: '<path d="M4.5 6h11M8 6V4.5h4V6M6 6l.7 9.4a1.5 1.5 0 0 0 1.5 1.4h3.6a1.5 1.5 0 0 0 1.5-1.4L14 6"/><path d="M8.5 9v5M11.5 9v5"/>',
  download: '<path d="M10 4v8M6.5 9.5L10 13l3.5-3.5"/><path d="M4.5 15.5h11"/>',
};

/** 内置 / 已知域在原型里的图标口吻（其余入口仍尊重插件给的 Lucide 图标） */
const ENTRY_ICON: Record<string, string> = {
  'bz-reader': 'book',
  'bz-review': 'cards',
  'bz-bill': 'wallet',
  'bz-diary-open': 'pen',
  'bz-memo-open': 'memo',
  'bz-bookshelf-open': 'shelf',
  'bz-cinema-open': 'film',
};

const WEEKDAYS = ['一', '二', '三', '四', '五', '六', '日'];

const SPLIT_KEY = 'bz-home-panel-split';
const DEFAULT_SPLIT = 0.46;

function initialSplit(): number {
  try {
    const raw = parseFloat(localStorage.getItem(SPLIT_KEY) || '');
    if (raw >= 0.2 && raw <= 0.8) return raw;
  } catch {
    /* 隐私模式 / 沙箱里 localStorage 不可用就用默认值 */
  }
  return DEFAULT_SPLIT;
}

const pad2 = (n: number): string => String(n).padStart(2, '0');

function icon(name: string, size = 16): string {
  return `<svg class="ic" width="${size}" height="${size}" viewBox="0 0 20 20" fill="none"`
    + ` stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">`
    + `${ICONS[name] || ''}</svg>`;
}

function brand(size = 16): string {
  return `<svg class="ic brandmark" width="${size}" height="${size}" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">`
    + '<circle cx="4.6" cy="4.6" r="1.5"/><circle cx="10" cy="4.6" r="1.5"/><circle cx="15.4" cy="4.6" r="1.5"/>'
    + '<circle cx="4.6" cy="10" r="1.5"/><circle cx="10" cy="10" r="1.5"/><circle cx="15.4" cy="10" r="1.5"/>'
    + '<circle cx="4.6" cy="15.4" r="1.5"/><circle cx="10" cy="15.4" r="1.5"/><circle cx="15.4" cy="15.4" r="1.5"/>'
    + '</svg>';
}

/** 纸感弹层复用面板的同一套 20×20 图标 */
export function iconHtml(name: string, size = 16): string {
  return icon(name, size);
}

/* 宿主（底栏 / 岛 / 贴边 / 落点提示 / 纸片）也用同一套图形，避免 Lucide 与面板里两副脸 */
export function brandHtml(size = 16): string {
  return brand(size);
}

export function formIconHtml(kind: string, size = 12): string {
  return icon(ICONS[kind] ? kind : 'grip', size);
}

export function entryGlyphHtml(e: BzHomeEntry, size = 17): string {
  const name = ENTRY_ICON[e.id] || (e.icon && ICONS[e.icon] ? e.icon : '');
  if (name) return icon(name, size);
  return `<span data-bz-lucide="${escapeAttr(e.icon || 'box')}" aria-hidden="true"></span>`;
}

export class Panel {
  root: HTMLElement | null = null;
  private api: PanelApi;
  private hostLabel = '浮窗';
  private hostKind = 'float';
  private copyName = '面板';
  /** 入口列表的滚动位置：形态切换只搬 DOM，不该回到顶部 */
  private listScroll = 0;
  /** 时间线滚动位置，同理 */
  private tlScroll = 0;
  /** 两栏比例：0.2–0.8，默认 46% */
  private split = initialSplit();
  private formMenu: HTMLElement | null = null;
  private formMenuTrigger: HTMLElement | null = null;
  private onDocClick = (e: MouseEvent): void => this.handleDocClick(e);
  private onDocKey = (e: KeyboardEvent): void => this.handleDocKey(e);
  private onSplitMove = (e: PointerEvent): void => this.dragSplit(e);
  private onSplitUp = (): void => this.endSplitDrag();
  private splitBody: HTMLElement | null = null;

  constructor(api: PanelApi) {
    this.api = api;
    this.copyName = api.copyName || '面板';
  }

  /** 建根（幂等）；返回内容根 */
  ensure(): HTMLElement {
    if (this.root?.isConnected) return this.root;
    const root = document.createElement('div');
    root.className = 'bz-home-host';
    root.innerHTML = this.frameHtml();
    this.root = root;
    this.bind(root);
    this.render();
    document.addEventListener('click', this.onDocClick);
    document.addEventListener('keydown', this.onDocKey);
    return root;
  }

  /** 已建好的根（可能不在 DOM 里） */
  get(): HTMLElement | null {
    return this.root;
  }

  private panelEl(): HTMLElement | null {
    return this.root?.querySelector<HTMLElement>('.bzhm-panel') ?? null;
  }

  destroy(): void {
    this.closeFormMenu();
    this.endSplitDrag();
    this.api.destroy?.();
    document.removeEventListener('click', this.onDocClick);
    document.removeEventListener('keydown', this.onDocKey);
    this.root?.remove();
    this.root = null;
  }

  setHostLabel(label: string): void {
    this.hostLabel = label;
    this.hostKind = this.hostKind || 'float';
    this.root?.querySelectorAll<HTMLElement>('.bzhm-fname').forEach((el) => {
      el.textContent = label;
    });
  }

  /** 当前形态：同步形态胶囊、下拉当前项、头部形态图标 */
  setHost(kind: string, label: string): void {
    this.closeFormMenu();
    this.hostKind = kind;
    this.setHostLabel(label);
    const glyph = this.root?.querySelector<HTMLElement>('[data-form-glyph]');
    if (glyph) glyph.innerHTML = icon(ICONS[kind] ? kind : 'layout', 14);
    if (this.formMenu) this.syncMenuCurrent();
  }

  /** 设置里「复位 46%」用 */
  resetSplit(): void {
    this.split = DEFAULT_SPLIT;
    this.applySplit();
    try {
      localStorage.setItem(SPLIT_KEY, String(this.split));
    } catch {
      /* 不持久也不影响当前会话 */
    }
  }

  setCopyName(name: string): void {
    this.copyName = name;
  }

  private applySplit(): void {
    const body = this.root?.querySelector<HTMLElement>('.bzhm-p-body');
    const split = this.root?.querySelector<HTMLElement>('.bzhm-p-split');
    if (!body) return;
    body.style.setProperty('--bzhm-p-left', `${(this.split * 100).toFixed(2)}%`);
    if (split) {
      const pct = Math.round(this.split * 100);
      split.setAttribute('aria-valuenow', String(pct));
      split.setAttribute('aria-valuetext', `入口 ${pct}% · 时间线 ${100 - pct}%`);
    }
  }

  private startSplit(e: PointerEvent): void {
    if (e.button !== 0) return;
    const body = this.root?.querySelector<HTMLElement>('.bzhm-p-body');
    const split = e.currentTarget as HTMLElement;
    if (!body) return;
    e.preventDefault();
    this.splitBody = body;
    split.classList.add('bzhm-p-split--drag');
    body.classList.add('bzhm-p-body--splitting');
    document.addEventListener('pointermove', this.onSplitMove);
    document.addEventListener('pointerup', this.onSplitUp);
    document.addEventListener('pointercancel', this.onSplitUp);
    this.dragSplit(e);
  }

  private dragSplit(e: PointerEvent): void {
    const body = this.splitBody;
    if (!body) return;
    const styles = getComputedStyle(body);
    const padL = parseFloat(styles.paddingLeft) || 0;
    const padR = parseFloat(styles.paddingRight) || 0;
    const content = body.clientWidth - padL - padR;
    if (content <= 0) return;
    const rect = body.getBoundingClientRect();
    const x = e.clientX - rect.left - padL;
    const min = 200 / content;
    const max = (content - 240 - 14) / content;
    const next = Math.min(Math.max(x / content, Math.max(min, 0.2)), Math.min(max, 0.8));
    this.split = next;
    this.applySplit();
  }

  private endSplitDrag(): void {
    const body = this.splitBody;
    const split = this.root?.querySelector<HTMLElement>('.bzhm-p-split');
    if (body) body.classList.remove('bzhm-p-body--splitting');
    split?.classList.remove('bzhm-p-split--drag');
    this.splitBody = null;
    document.removeEventListener('pointermove', this.onSplitMove);
    document.removeEventListener('pointerup', this.onSplitUp);
    document.removeEventListener('pointercancel', this.onSplitUp);
    try {
      localStorage.setItem(SPLIT_KEY, String(this.split));
    } catch {
      /* 不持久也不影响当前会话 */
    }
  }

  private onSplitKey(e: KeyboardEvent): void {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    e.preventDefault();
    e.stopPropagation();
    const step = e.key === 'ArrowLeft' ? -0.02 : 0.02;
    this.split = Math.min(0.8, Math.max(0.2, this.split + step));
    this.applySplit();
    try {
      localStorage.setItem(SPLIT_KEY, String(this.split));
    } catch {
      /* 不持久也不影响当前会话 */
    }
  }

  /** 重新渲染（注册表变化 / 显示时）。重画前记住滚动位置：形态切换只搬 DOM，不该回到顶部 */
  render(): void {
    const root = this.root;
    if (!root) return;
    const list = root.querySelector<HTMLElement>('.bzhm-entries');
    if (!list) return;
    this.closeFormMenu();
    const all = this.api.entries();
    const count = all.length;
    const hot = this.api.timelineHot?.() ?? all.filter((e) => this.api.hot?.(e) === true).length;
    const cnt = root.querySelector<HTMLElement>('[data-count="entries"]');
    if (cnt) cnt.textContent = pad2(count);
    const meta = root.querySelector<HTMLElement>('.bzhm-meta-t');
    if (meta) meta.textContent = hot > 0 ? `${hot} 个入口今天有动静` : '今天还没有动静';
    if (!count) {
      list.innerHTML = this.emptyHtml();
      list.scrollTop = 0;
    } else {
      list.innerHTML = all.map((e) => this.entryHtml(e)).join('');
      list.scrollTop = this.listScroll;
      for (const row of Array.from(root.querySelectorAll<HTMLElement>('[data-entry-id]'))) {
        const id = row.dataset.entryId || '';
        const entry = all.find((e) => e.id === id);
        const slot = row.querySelector<HTMLElement>('.bzhm-eic [data-lucide]');
        if (entry && slot) setIcon(slot, slot.dataset.lucide || entry.icon || 'box');
      }
    }
    this.renderTimeline(root, hot);
  }

  private renderTimeline(root: HTMLElement, hot: number): void {
    const list = root.querySelector<HTMLElement>('.bzhm-tl-list');
    if (!list) return;
    const items: PanelTimelineItem[] = this.api.timeline?.() ?? (this.api.recent?.() ?? []).map((r) => ({
      time: r.time,
      name: r.entry.name,
      title: '打开',
      sub: r.entry.desc || '最近动作',
      color: r.entry.color,
    }));
    const count = root.querySelector<HTMLElement>('[data-tl-count]');
    if (count) count.textContent = String(items.filter((it) => !it.day || it.day === '今天').length);
    const live = root.querySelector<HTMLElement>('[data-tl-live]');
    if (live) live.textContent = hot > 0 ? `${hot} 个入口` : '没有动静';
    const level = root.querySelector<HTMLElement>('[data-tl-level]');
    if (level) level.textContent = this.api.timelineLevel?.() || 'L1 · 打开记录';
    if (!items.length) {
      list.innerHTML = '<div class="bzhm-tl-empty">还没有动作<br><span>打开左边任意入口，动作会出现在这里</span></div>';
      return;
    }
    const html: string[] = [];
    let lastDay = '';
    for (const it of items) {
      if (it.day && it.day !== lastDay) {
        lastDay = it.day;
        /* 顶部已经写了「今天 N 件」，今天不再重复日头；只有昨天及更早才打分隔 */
        if (it.day !== '今天') {
          const n = items.filter((x) => x.day === it.day).length;
          html.push(`<div class="bzhm-tl-day"><span>${escapeHtml(it.day)}</span><span class="bzhm-mono">${n} 件</span></div>`);
        }
      }
      html.push(this.timelineItemHtml(it));
    }
    list.innerHTML = html.join('');
    list.scrollTop = this.tlScroll;
  }

  private timelineItemHtml(it: PanelTimelineItem): string {
    const color = it.color || 'var(--accent)';
    return `<div class="bzhm-tl-item" style="--c:${escapeAttr(color)}">`
      + `<span class="bzhm-tl-time">${escapeHtml(it.time)}</span>`
      + '<span class="bzhm-tl-node"><i></i></span>'
      + '<div class="bzhm-tl-main">'
      + `<div class="bzhm-tl-title"><span class="bzhm-tl-en">${escapeHtml(it.name)}</span> ${escapeHtml(it.title)}</div>`
      + (it.sub ? `<div class="bzhm-tl-sub">${escapeHtml(it.sub)}</div>` : '')
      + '</div></div>';
  }

  /* ---------------- 内部 ---------------- */

  private frameHtml(): string {
    const pct = Math.round(this.split * 100);
    return `
      <div class="bzhm-panel">
        <div class="bzhm-grip" role="button" aria-label="拖动切换停靠形态" title="拖动：浮窗 / 左栏页 / 右栏页 / 标签页 / 底栏 / 灵动岛">
          <span class="bzhm-grip-bar"></span>
        </div>
        <div class="bzhm-head">
          <div class="bzhm-week" role="group" aria-label="近七天">${this.weekHtml()}</div>
          <span class="bzhm-head-div"></span>
          <span class="bzhm-date">${this.dateText()}</span>
          <div class="bzhm-head-acts">
            <button type="button" class="bzhm-icb bzhm-icb--form" data-form-menu aria-haspopup="listbox" aria-expanded="false" aria-label="切换形态" title="切换形态"><span data-form-glyph>${icon(ICONS[this.hostKind] ? this.hostKind : 'layout', 14)}</span></button>
            <button type="button" class="bzhm-icb bzhm-icb--copy" data-home-copy aria-label="复制面板" title="复制面板">${icon('copy', 14)}</button>
            <button type="button" class="bzhm-icb" data-settings-open aria-haspopup="dialog" aria-label="设置" title="设置">${icon('gear', 14)}</button>
            <button type="button" class="bzhm-icb" data-home-close aria-label="关闭" title="关闭">${icon('x', 14)}</button>
          </div>
        </div>
        <div class="bzhm-p-body" style="--bzhm-p-left:${(this.split * 100).toFixed(2)}%">
          <div class="bzhm-entries-col bzhm-p-entries">
            <div class="bzhm-col-head">
              <span class="bzhm-lbl">入口</span>
              <span class="bzhm-cnt" data-count="entries">00</span>
              <button type="button" class="bzhm-icb bzhm-icb-sm" data-add aria-haspopup="dialog" aria-label="添加入口" title="添加入口">${icon('plus', 13)}</button>
            </div>
            <div class="bzhm-entries" aria-label="入口"></div>
            <div class="bzhm-meta">
              <span class="bzhm-tdots"><i></i><i></i><i></i></span>
              <span class="bzhm-meta-t">今天还没有动静</span>
            </div>
          </div>
          <div class="bzhm-p-split" role="separator" aria-orientation="vertical" aria-label="分配入口与时间线的宽度" aria-valuemin="20" aria-valuemax="80" aria-valuenow="${pct}" aria-valuetext="入口 ${pct}% · 时间线 ${100 - pct}%" tabindex="0" title="拖动分配两栏宽度 · 双击复位"><i></i></div>
          <div class="bzhm-p-tl">
            <div class="bzhm-tl-card">
              <div class="bzhm-tl-head">
                <span class="bzhm-lbl">时间线</span>
                <span class="bzhm-tl-cnt">今天 <b data-tl-count>0</b> 件</span>
                <span class="bzhm-tl-live"><span class="bzhm-tdots"><i></i><i></i><i></i></span><span data-tl-live>没有动静</span></span>
              </div>
              <div class="bzhm-tl-scroll"><div class="bzhm-tl-list"></div></div>
              <div class="bzhm-tl-foot"><span>只记动作，不搬内容</span><span class="bzhm-mono" data-tl-level>L1 · 打开记录</span></div>
            </div>
          </div>
        </div>
        <div class="bzhm-narrow">
          <button type="button" class="bzhm-nz-sel" data-form-menu aria-haspopup="listbox" aria-expanded="false" title="切换形态">
            <span class="bzhm-lbl">形 态</span><b class="bzhm-fname">${escapeHtml(this.hostLabel)}</b>${icon('chevDown', 11)}
          </button>
          <div class="bzhm-nz-hint">拖住顶部横杠，可停靠到任意落点</div>
        </div>
      </div>`;
  }

  /** 近 7 天倒排：今天在最左，往右越早（bz 首页同款；今天用墨块标记） */
  private weekHtml(): string {
    const now = new Date();
    const out: string[] = [];
    for (let i = 0; i < 7; i += 1) {
      const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
      const wd = WEEKDAYS[(d.getDay() + 6) % 7];
      const key = `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
      const today = i === 0;
      out.push(
        `<button type="button" class="bzhm-wk${today ? ' bzhm-wk--sel' : ''}"`
        + ` data-day="${key}" aria-pressed="${today}" aria-label="${today ? '今天' : `周${wd}`}">`
        + `<span>${wd}</span><b>${pad2(d.getDate())}</b></button>`,
      );
    }
    return out.join('');
  }

  private dateText(): string {
    const now = new Date();
    const wd = WEEKDAYS[(now.getDay() + 6) % 7];
    return `${now.getFullYear()}.${pad2(now.getMonth() + 1)}.${pad2(now.getDate())} `
      + `<span class="bzhm-dim">周${wd}</span>`;
  }

  private flowDateText(): string {
    const now = new Date();
    return `${pad2(now.getMonth() + 1)} / ${pad2(now.getDate())}`;
  }

  private entryIcon(e: BzHomeEntry): string {
    const name = ENTRY_ICON[e.id] || (e.icon && ICONS[e.icon] ? e.icon : '');
    if (name) return icon(name, 17);
    return `<span data-lucide="${escapeAttr(e.icon || 'box')}" aria-hidden="true"></span>`;
  }

  private entryHtml(e: BzHomeEntry): string {
    const dim = this.api.dim?.(e) === true;
    const badge = this.api.badge?.(e) || '';
    const hot = this.api.hot?.(e) === true;
    const color = e.color || 'var(--accent)';
    return `
      <div role="button" tabindex="0" class="bzhm-erow${dim ? ' bzhm-erow--dim' : ''}" data-entry-id="${escapeAttr(e.id)}" title="${escapeAttr(e.desc || e.name)}">
        <span class="bzhm-dot${hot ? ' bzhm-dot--on' : ''}" aria-hidden="true"></span>
        <span class="bzhm-eic" style="color:${escapeAttr(color)}" aria-hidden="true">${this.entryIcon(e)}</span>
        <span class="bzhm-enm">${escapeHtml(e.name)}</span>
        ${badge ? `<span class="bzhm-ect">${escapeHtml(badge)}</span>` : ''}
      </div>`;
  }

  private recentHtml(r: PanelRecent): string {
    const e = r.entry;
    const color = e.color || 'var(--accent)';
    const inner = ENTRY_ICON[e.id] || (e.icon && ICONS[e.icon] ? e.icon : '');
    const ic = inner ? icon(inner, 14) : `<span data-lucide="${escapeAttr(e.icon || 'box')}" aria-hidden="true"></span>`;
    return `<button type="button" class="bzhm-rrow" data-recent-id="${escapeAttr(e.id)}" title="打开${escapeAttr(e.name)}">`
      + `<span class="bzhm-ric" style="color:${escapeAttr(color)}" aria-hidden="true">${ic}</span>`
      + `<span class="bzhm-rnm">${escapeHtml(e.name)}</span>`
      + `<span class="bzhm-rtm">${escapeHtml(r.time)}</span></button>`;
  }

  private emptyHtml(): string {
    return `<div class="bzhm-empty">
      <span class="bzhm-empty-ic">${brand(20)}</span>
      <span class="bzhm-empty-t">还没有入口</span>
      <span class="bzhm-empty-d">在设置里添加入口，或安装 bz 后自动接入。</span>
    </div>`;
  }

  private bind(root: HTMLElement): void {
    const list = root.querySelector<HTMLElement>('.bzhm-entries');
    list?.addEventListener('scroll', () => {
      if (list.clientHeight > 0) this.listScroll = list.scrollTop;
    });
    const tl = root.querySelector<HTMLElement>('.bzhm-tl-list');
    tl?.addEventListener('scroll', () => {
      if (tl.clientHeight > 0) this.tlScroll = tl.scrollTop;
    });
    const split = root.querySelector<HTMLElement>('.bzhm-p-split');
    split?.addEventListener('pointerdown', (e) => this.startSplit(e));
    split?.addEventListener('dblclick', () => this.resetSplit());
    split?.addEventListener('keydown', (e) => this.onSplitKey(e));
    this.applySplit();
    root.querySelectorAll<HTMLElement>('.bzhm-wk').forEach((el) => {
      el.addEventListener('click', () => {
        root.querySelectorAll<HTMLElement>('.bzhm-wk').forEach((x) => {
          const on = x === el;
          x.classList.toggle('bzhm-wk--sel', on);
          x.setAttribute('aria-pressed', String(on));
        });
      });
    });
    root.addEventListener('keydown', (e) => {
      const row = (e.target as HTMLElement).closest<HTMLElement>('.bzhm-erow');
      if (!row) return;
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        row.click();
      }
    });
    root.addEventListener('click', (e) => {
      const target = e.target as HTMLElement;
      if (target.closest('[data-home-copy]')) {
        this.api.duplicate?.();
        return;
      }
      if (target.closest('[data-home-close]')) {
        this.api.close?.();
        return;
      }
      if (target.closest('[data-settings-open]')) {
        const panel = this.panelEl();
        if (panel) this.api.settings?.(panel);
        return;
      }
      if (target.closest('[data-add]')) {
        const panel = this.panelEl();
        if (panel) this.api.add?.(panel);
        return;
      }
      const trigger = target.closest<HTMLElement>('[data-form-menu]');
      if (trigger) {
        this.toggleFormMenu(trigger);
        return;
      }
      const row = target.closest<HTMLElement>('[data-entry-id]');
      if (!row) return;
      const id = row.dataset.entryId || '';
      const entry = this.api.entries().find((x) => x.id === id);
      if (entry) this.api.run(entry);
    });
  }

  /* ---------------- 形态菜单 ---------------- */

  private toggleFormMenu(trigger: HTMLElement): void {
    if (this.formMenu && this.formMenuTrigger === trigger) {
      this.closeFormMenu();
      return;
    }
    this.openFormMenu(trigger);
  }

  private openFormMenu(trigger: HTMLElement): void {
    this.closeFormMenu();
    const shapes = shapesForUi();
    const menu = document.createElement('div');
    menu.className = 'bzhm-fmenu';
    menu.id = `bzhm-fmenu-${Math.random().toString(36).slice(2, 7)}`;
    menu.setAttribute('role', 'listbox');
    menu.setAttribute('aria-label', '切换形态');
    menu.innerHTML =
      '<div class="bzhm-fmenu-h"><span class="bzhm-lbl">切换形态</span>'
      + `<span class="bzhm-cnt">${shapes.length}</span>`
      + `<button type="button" class="bzhm-fmenu-x" data-menu-close aria-label="关闭">${icon('x', 12)}</button></div>`
      + '<div class="bzhm-fmenu-list">'
      + shapes.map(([kind, label]) => {
        const on = kind === this.hostKind;
        return `<button type="button" class="bzhm-fmi${on ? ' on' : ''}" role="option"`
          + ` aria-selected="${on}" data-menu-form="${kind}">`
          + `<span class="bzhm-fmi-ic">${icon(kind, 14)}</span>`
          + `<span class="bzhm-fmi-n">${label}</span>`
          + `<span class="bzhm-fmi-c">${icon('check', 12)}</span></button>`;
      }).join('')
      + '</div>'
      + `<div class="bzhm-fmenu-f">${icon('grip', 10)}<span>拖住顶部横杠，也能直接停靠</span></div>`;
    document.body.appendChild(menu);
    this.formMenu = menu;
    this.formMenuTrigger = trigger;
    trigger.setAttribute('aria-expanded', 'true');

    const r = trigger.getBoundingClientRect();
    const w = menu.offsetWidth;
    const h = menu.offsetHeight;
    const vw = document.documentElement.clientWidth;
    const vh = document.documentElement.clientHeight;
    const left = Math.min(Math.max(10, r.left), vw - w - 10);
    let top = r.top - h - 8;
    if (top < 10) top = Math.min(r.bottom + 8, vh - h - 10);
    menu.style.left = `${left}px`;
    menu.style.top = `${Math.max(10, top)}px`;

    const curBtn = menu.querySelector<HTMLElement>('.bzhm-fmi.on') || menu.querySelector<HTMLElement>('.bzhm-fmi');
    curBtn?.focus();
    window.addEventListener('scroll', this.closeFormMenuHandler, { passive: true });
    window.addEventListener('resize', this.closeFormMenuHandler, { passive: true });
  }

  private closeFormMenuHandler = (): void => this.closeFormMenu();

  private closeFormMenu(): void {
    if (!this.formMenu) return;
    this.formMenu.remove();
    this.formMenu = null;
    window.removeEventListener('scroll', this.closeFormMenuHandler);
    window.removeEventListener('resize', this.closeFormMenuHandler);
    if (this.formMenuTrigger) {
      try {
        this.formMenuTrigger.setAttribute('aria-expanded', 'false');
      } catch {
        /* 触发器已随面板销毁 */
      }
      this.formMenuTrigger = null;
    }
  }

  private syncMenuCurrent(): void {
    if (!this.formMenu) return;
    this.formMenu.querySelectorAll<HTMLElement>('[data-menu-form]').forEach((el) => {
      const on = el.dataset.menuForm === this.hostKind;
      el.classList.toggle('on', on);
      el.setAttribute('aria-selected', String(on));
    });
  }

  private handleDocClick(e: MouseEvent): void {
    if (!this.formMenu) return;
    const target = e.target as HTMLElement;
    const menu = this.formMenu;
    const item = target.closest<HTMLElement>('[data-menu-form]');
    if (item) {
      const kind = item.dataset.menuForm || '';
      this.closeFormMenu();
      if (kind && kind !== this.hostKind) this.api.place?.(kind);
      return;
    }
    if (target.closest('[data-menu-close]')) {
      this.closeFormMenu();
      return;
    }
    if (menu.contains(target) || target.closest('[data-form-menu]')) return;
    this.closeFormMenu();
  }

  private handleDocKey(e: KeyboardEvent): void {
    if (!this.formMenu) return;
    const items = Array.from(this.formMenu.querySelectorAll<HTMLElement>('.bzhm-fmi'));
    if (!items.length) return;
    const active = document.activeElement as HTMLElement | null;
    const at = active ? items.indexOf(active) : -1;
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      this.closeFormMenu();
      return;
    }
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      e.stopPropagation();
      const step = e.key === 'ArrowDown' ? 1 : -1;
      const next = at < 0 ? (step > 0 ? 0 : items.length - 1) : (at + step + items.length) % items.length;
      items[next]?.focus();
    }
  }
}

function escapeHtml(s: string): string {
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function escapeAttr(s: string): string {
  return escapeHtml(s);
}
