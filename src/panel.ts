/**
 * 入口面板：Home 唯一的内容形态——一张「入口清单」。
 *
 * 版式 1:1 对齐 design/forms-prototype.html：
 *   头行：近 7 天周历 + 日期 + 副本 chip + 复制/关闭
 *   两栏：入口（含今天动静）/ L2 动作时间线 + 横杠提示 + 形态下拉
 *   容器查询：≤559 单列（收掉右栏，底部出形态胶囊）
 *
 * 类名统一 bzhm- 前缀：bz 首页也用 .bzhm-host-* 一套，两个插件同时启用时同名会互相
 * 覆盖，故这里刻意不复用它的类名。
 */
import { Platform, setIcon } from 'obsidian';
import type { BzHomeEntry } from './registry';
import { t, tn, locale } from './i18n';
import { setHtml, replaceHtml } from './ui/dom';
import { WorkbenchView, type WorkbenchBridge } from './workbench/view';
import type { PageId } from './workbench/types';
import { PAGE_NAME, singlePageFor, visiblePages } from './workbench/model';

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
  /** 原始时间戳（导出用；周历筛选按它的本地日 key 分组） */
  at?: number;
  /** 稳定身份：后台按域补数据时只给新条目做入场，不整列重放动画 */
  key?: string;
}

export type QuickKind = 'new' | 'search' | 'settings';

/** 头行形态：周历（按天筛时间线）/ 日期牌 / 无头（并进入口标题行） */
export type HeadStyle = 'week' | 'plate' | 'none';

/** 行尾徽章的状态色：warn = 未安装（琥珀），off = 未启用（灰），dead = 目标已失效（灰） */
export type BadgeKind = 'warn' | 'off' | 'dead' | undefined;

/** 入口列顶提示条：bz 本体没装 / 没启用时，16 个功能入口不用逐条点 */
export interface PanelNotice {
  kind: 'missing' | 'disabled';
  title: string;
  desc: string;
  action: string;
}

export interface PanelApi {
  entries(): BzHomeEntry[];
  run(entry: BzHomeEntry): void;
  /** 入口列顶提示条；不需要时返回 null */
  notice?(): PanelNotice | null;
  /** 点提示条按钮（安装 bz / 启用 bz） */
  noticeAction?(): void;
  /** 该入口是否正在启用中：行尾显示「启用中…」并防连点 */
  busy?(entry: BzHomeEntry): boolean;
  /** 入口总数（含本副本隐藏的）：空列时区分「全被收起」与「真的没有入口」 */
  entriesTotal?(): number;
  /** 一键恢复本副本被隐藏的全部入口 */
  resetEntries?(): void;
  /** 行尾灰字：外部插件的安装状态优先于副题 */
  badge?(entry: BzHomeEntry): string;
  /** 该行是否灰化（外部插件没装好） */
  dim?(entry: BzHomeEntry): boolean;
  /** 徽章状态色：未安装 / 未启用 / 已失效 */
  badgeKind?(entry: BzHomeEntry): BadgeKind;
  /** hover 行时徽章换成的下一步文案 */
  badgeAction?(entry: BzHomeEntry): string | undefined;
  /** 今天有动静：彩点落色、计入「N 个域今天有动静」 */
  hot?(entry: BzHomeEntry): boolean;
  /** 头部复制钮：复制当前面板副本 */
  duplicate?(): void;
  /** 头部关闭钮 */
  close?(): void;
  /** 入口列标题右侧的加号 */
  add?(panelEl: HTMLElement): void;
  /** 顶部更新提示：有新版本才返回；没有就不占位 */
  update?(): { latest: string; current: string } | null;
  /** 更新提示上的动作：去市场下载 / 去 GitHub 下载 / 忽略这一版 */
  updateAction?(kind: 'market' | 'github' | 'ignore'): void;
  /** 右上角齿轮：纸感设置层 */
  settings?(panelEl: HTMLElement): void;
  /** 最近打开过的入口（最多 4 条；时间线缺数据时回退用） */
  recent?(): PanelRecent[];
  /** 时间线（L2 动作级）；没有数据时显示空态 */
  timeline?(): PanelTimelineItem[];
  /** 时间线脚注的数据级别：动态现算有数据写 L2，只有本机打开记录写 L1 */
  timelineLevel?(): string;
  /** 时间线「N 个域有动静」：动态现算时按动作所在的域算 */
  timelineHot?(): number;
  /** 采集失败：live dot 落琥珀 */
  timelineError?(): boolean;
  /** 时间线正在后台按域现算（没有条目时显示「正在汇入…」） */
  timelinePending?(): boolean;
  /** 汇入进度：已完成域 / 总域 */
  timelineProgress?(): string;
  /** 面板显示时催一次后台采集：有会话缓存就直接用，没有才现算 */
  timelineKick?(): void;
  /** 面板销毁前，宿主用来收掉挂在外面的纸感层 */
  destroy?(): void;
  /** 右栏快捷操作 */
  quick?(kind: QuickKind): void;
  /** 副本名（形态菜单头部展示） */
  copyName?: string;
  /** 副本自己的两栏比例；缺省时沿用旧的全局值 */
  split?: number;
  /** 拖动 / 键盘改完比例后回写副本数据 */
  onSplitChange?(value: number): void;
  /** 头行形态（设置页可切）：周历 / 日期牌 / 无头 */
  headStyle?(): HeadStyle;
  /** 形态下拉：直接切到另一种宿主 */
  place?(kind: string): void;
  /** 工作台桥；缺省时面板退回旧的「入口 + 时间线」两栏 */
  workbench?: WorkbenchBridge;
  /** 一次性页面覆盖（入口行为 mode=page 时只显示指定页）；空数组 = 不覆盖 */
  workbenchOverridePages?: PageId[];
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
const MOBILE_SHAPES = new Set(['float', 'left', 'right', 'tab', 'island']);
export const shapesForUi = (): Array<[string, string]> => (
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
  phone: '<rect x="6.1" y="2.8" width="7.8" height="14.4" rx="2.1"/><path d="M9 14.6h2"/>',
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
  'file-text': '<path d="M5.2 3.4h5.9l3.9 3.9v9.4a1 1 0 0 1-1 1H5.2a1 1 0 0 1-1-1V4.4a1 1 0 0 1 1-1Z"/><path d="M11 3.4v4h4"/><path d="M7 10.6h6M7 13.2h4.2"/>',
  music: '<path d="M8.2 14.6V6.2l6.2-1.4v8.4"/><circle cx="6.4" cy="14.8" r="1.7"/><circle cx="12.6" cy="13.2" r="1.7"/>',
  'square-terminal': '<rect x="3.4" y="4.2" width="13.2" height="11.6" rx="2.2"/><path d="M6.6 8.2l2 1.9-2 1.9M10.6 12.2h3.2"/>',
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
  eye: '<path d="M2.4 10s3-5.2 7.6-5.2S17.6 10 17.6 10s-3 5.2-7.6 5.2S2.4 10 2.4 10Z"/><circle cx="10" cy="10" r="2.2"/>',
  eyeOff: '<path d="M3.4 3.8l13.2 12.4"/><path d="M8.2 5.1A8 8 0 0 1 10 4.8c4.6 0 7.6 5.2 7.6 5.2a13.4 13.4 0 0 1-2.6 3.2M12.4 14.8A8.6 8.6 0 0 1 10 15.2C5.4 15.2 2.4 10 2.4 10a13.7 13.7 0 0 1 3-3.6"/><path d="M8.3 8.4a2.3 2.3 0 0 0 3.2 3.2"/>',
  lock: '<rect x="4.6" y="9" width="10.8" height="7.6" rx="1.8"/><path d="M7 9V6.8a3 3 0 0 1 6 0V9"/>',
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

const WEEKDAYS_ZH = ['一', '二', '三', '四', '五', '六', '日'];
const WEEKDAYS_EN = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

/** 周历格里的短名：中文一个字，英文三个字母 */
function weekdayShort(index: number): string {
  return locale() === 'en' ? WEEKDAYS_EN[index].slice(0, 3) : WEEKDAYS_ZH[index];
}

function weekdayAria(index: number): string {
  return locale() === 'en' ? WEEKDAYS_EN[index] : t('周{wd}', { wd: WEEKDAYS_ZH[index] });
}


const SPLIT_KEY = 'bzhm-host-panel-split';
const TAB_KEY = 'bzhm-host-panel-tab';
const DEFAULT_SPLIT = 0.46;
/** 移动端面板内宽低于此值时两栏（入口 + 时间线）纵向堆叠 */
const NARROW_WIDTH = 760;
/** 各页栏并排所需的最小可用宽（与 workbench.css 三栏模式里各列 min-width 对齐）：
    入口 200、时间线 240、工作台 280。列在到达这个宽度前可自由收缩，不提前收列。 */
export const FLOAT_COL_MIN_WIDTH: Record<PageId, number> = { entries: 200, timeline: 240, workspace: 280 };
/** 入口 + 时间线两栏之间的竖线把手宽（panel-add.css .bzhm-p-split flex-basis）与正文左右内边距（<779 容器档 12×2） */
const SPLIT_HANDLE_WIDTH = 14;
const TWO_COL_BODY_PAD_X = 24;

export interface PanelNarrowState {
  tabs: boolean;
  narrow: boolean;
  pages: PageId[];
}

/** 一组页并排所需的最小正文内宽：各列最小可用宽之和；入口 + 时间线两栏还要加上把手与内边距。 */
function sideBySideMinWidth(pages: readonly PageId[]): number {
  const cols = pages.reduce((sum, p) => sum + FLOAT_COL_MIN_WIDTH[p], 0);
  const withSplit = pages.includes('entries') && pages.includes('timeline') && !pages.includes('workspace');
  return cols + (withSplit ? SPLIT_HANDLE_WIDTH + TWO_COL_BODY_PAD_X : 0);
}

/**
 * 浮窗正文宽度策略（纯函数，方便单测）：尽量早显示、晚隐藏，一列一列地收放。
 * - 移动端含工作台且不止一页：不按宽度切布局，始终三页标签切换；
 * - 桌面端按各列真实最小可用宽之和决定：放得下就并排；放不下按当前编排从最后一栏开始收，
 *   收到并排放得下或只剩一栏（默认编排下：三栏 ≥720，入口 + 时间线 ≥478，入口 + 工作台 ≥480，
 *   时间线 + 工作台 ≥520）；
 * - 桌面端只剩一页时铺满整窗（入口靠样式铺满，时间线 / 工作台走 --narrow 全宽规则）。
 */
export function resolvePanelNarrow(width: number, pages: readonly PageId[], mobile: boolean): PanelNarrowState {
  const all = [...pages];
  const hasWb = all.includes('workspace');
  const multi = all.length > 1;
  if (width <= 0) return { tabs: false, narrow: false, pages: all };
  if (mobile) {
    const tabs = hasWb && multi;
    return { tabs, narrow: !tabs && width < NARROW_WIDTH, pages: all };
  }
  let effective = all;
  while (effective.length > 1 && width < sideBySideMinWidth(effective)) {
    effective = effective.slice(0, -1);
  }
  const narrow = effective.length === 1 && effective[0] !== 'entries';
  return { tabs: false, narrow, pages: effective };
}

function initialSplit(): number {
  try {
    const raw = parseFloat(window.localStorage.getItem(SPLIT_KEY) || '');
    if (raw >= 0.2 && raw <= 0.8) return raw;
  } catch {
    /* 隐私模式 / 沙箱里 localStorage 不可用就用默认值 */
  }
  return DEFAULT_SPLIT;
}

function normalizeSplit(value: number | undefined): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return initialSplit();
  return Math.min(0.8, Math.max(0.2, value));
}

/** 窄宽三页切换条上次停留在哪一页（默认工作台）；localStorage 不可用时回落默认 */
export function readPanelTab(): PageId {
  try {
    const raw = window.localStorage.getItem(TAB_KEY);
    if (raw === 'entries' || raw === 'timeline' || raw === 'workspace') return raw;
  } catch {
    /* 隐私模式 / 沙箱里 localStorage 不可用就用默认值 */
  }
  return 'workspace';
}

/** 记住用户切到的那一页，下次打开首页直接回到这一页 */
export function writePanelTab(page: PageId): void {
  try {
    window.localStorage.setItem(TAB_KEY, page);
  } catch {
    /* 写不进去就只在本会话生效 */
  }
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

/** 供设置层判断：未知名字别画空 SVG，交给 Obsidian 的 Lucide 槽位补 */
export function hasIcon(name: string): boolean {
  return !!ICONS[name];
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

function dayKeyOf(ts: number): string {
  const d = new Date(ts);
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

export class Panel {
  root: HTMLElement | null = null;
  /** 跟随根元素所在的窗口（主窗或独立弹出窗口），全局事件不写死主窗口的 document */
  private get doc(): Document {
    return this.root?.ownerDocument ?? document;
  }


  private api: PanelApi;
  private hostLabel = t('浮窗');
  private hostKind = 'float';
  private copyName = t('面板');
  /** 入口列表的滚动位置：形态切换只搬 DOM，不该回到顶部 */
  private listScroll = 0;
  /** 时间线滚动位置，同理 */
  private tlScroll = 0;
  /** 上一帧时间线条目的 key：后台按域补数据时只给新条目做入场 */
  private tlKeys = new Set<string>();
  /** 两栏比例：0.2–0.8，默认 46% */
  private split: number;
  /** 周历选中的日期 key（YYYY-MM-DD）；null = 全部日期 */
  private selectedDay: string | null = null;
  /** 不可见期间被标脏：下次显示时整份重画 */
  private dirty = false;
  /** 当前形态下可见的页（入口 / 时间线 / 工作台） */
  private pages: PageId[] = ['entries', 'timeline'];
  /** 浮窗窄宽三页切换条当前显示的那一页：读上次记住的页，默认工作台 */
  private activeTab: PageId = readPanelTab();
  private wbView: WorkbenchView | null = null;
  /** 窄宽监听：面板内宽不足时切三页切换条 / 两栏堆叠 */
  private bodyRO: ResizeObserver | null = null;

  private formMenu: HTMLElement | null = null;
  private formMenuTrigger: HTMLElement | null = null;
  private onDocClick = (e: MouseEvent): void => this.handleDocClick(e);
  private onDocKey = (e: KeyboardEvent): void => this.handleDocKey(e);
  private onSplitMove = (e: PointerEvent): void => this.queueSplitFrame(e);
  private onSplitUp = (): void => this.endSplitDrag();
  private splitBody: HTMLElement | null = null;
  private splitCache: { padL: number; padR: number; content: number; left: number; raf: number; x: number } | null = null;
  private onResize = (): void => this.refreshScrollHints();

  constructor(api: PanelApi) {
    this.api = api;
    this.copyName = api.copyName || t('面板');
    this.split = normalizeSplit(api.split);
  }

  /** 建根（幂等）；返回内容根 */
  ensure(): HTMLElement {
    if (this.root?.isConnected) return this.root;
    const root = createDiv();
    root.className = 'bzhm-host-host';
    setHtml(root, this.frameHtml());
    this.root = root;
    this.bind(root);
    this.observeBody();
    this.render();
    return root;
  }

  /** 观察面板正文宽度：驱动桌面逐级降级（藏工作台 → 藏时间线）/ 移动端三页切换条 / 两栏堆叠 */
  private observeBody(): void {
    this.bodyRO?.disconnect();
    this.bodyRO = null;
    const body = this.root?.querySelector<HTMLElement>('.bzhm-p-body');
    if (body && typeof ResizeObserver !== 'undefined') {
      this.bodyRO = new ResizeObserver(() => this.syncNarrow());
      this.bodyRO.observe(body);
    }
  }

  /**
   * 宽度策略见 resolvePanelNarrow：
   * - 移动端含工作台且不止一页：顶部三页切换条 + 单页全宽（默认工作台）；
   * - 桌面端含工作台且不止一页：右侧工作台栏随面板变窄自然收成竖列 → 隐藏工作台 → 隐藏时间线只留入口，不切标签页；
   * - 其余（浮窗只有入口 + 时间线）：内宽 < NARROW_WIDTH 纵向堆叠。
   */
  private syncNarrow(): void {
    const body = this.root?.querySelector<HTMLElement>('.bzhm-p-body');
    if (!body) return;
    const w = body.clientWidth;
    const prevPages = body.dataset.pages ?? '';
    const state = resolvePanelNarrow(w, this.pages, Platform.isMobile);
    body.classList.toggle('bzhm-p-body--tabs', state.tabs);
    body.classList.toggle('bzhm-p-body--narrow', state.narrow);
    const nextPages = state.pages.join(' ');
    if (nextPages !== prevPages) body.dataset.pages = nextPages;
    if (state.tabs) {
      if (!this.pages.includes(this.activeTab)) {
        this.activeTab = this.pages.includes('workspace') ? 'workspace' : this.pages[0];
      }
      body.dataset.active = this.activeTab;
    } else {
      delete body.dataset.active;
    }
    this.renderTabsBar();
  }

  /** 顶部三页切换条：按当前可见页重画（轻量：只有标签 + 计数） */
  private renderTabsBar(): void {
    const bar = this.root?.querySelector<HTMLElement>('.bzhm-p-tabs');
    if (!bar) return;
    const body = this.root?.querySelector<HTMLElement>('.bzhm-p-body');
    const tabsMode = body?.classList.contains('bzhm-p-body--tabs') === true;
    if (!tabsMode || this.pages.length <= 1) {
      bar.replaceChildren();
      return;
    }
    const entriesCount = this.api.entries().length;
    const wbCount = this.api.workbench?.config().items.length ?? 0;
    const tlCount = (this.api.timeline?.() ?? []).length;
    const counts: Record<PageId, string> = {
      entries: pad2(entriesCount),
      timeline: tlCount ? String(tlCount) : '',
      workspace: String(wbCount),
    };
    setHtml(bar, this.pages.map((p) => {
      const on = p === this.activeTab;
      return `<button type="button" class="bzhm-p-tab${on ? ' is-on' : ''}" role="tab" aria-selected="${on}" data-wb-tab="${p}">`
        + `${escapeHtml(PAGE_NAME[p])}${counts[p] ? `<em data-wb-tab-count="${p}">${escapeHtml(counts[p])}</em>` : ''}</button>`;
    }).join(''));
  }

  /** 窄宽切换条：切页不重建 DOM，只切 data-active，并记住这一页 */
  private setActiveTab(page: PageId): void {
    if (!this.pages.includes(page)) return;
    this.activeTab = page;
    writePanelTab(page);
    const body = this.root?.querySelector<HTMLElement>('.bzhm-p-body');
    if (!body) return;
    body.dataset.active = page;
    body.querySelectorAll<HTMLElement>('[data-wb-tab]').forEach((el) => {
      const on = el.dataset.wbTab === page;
      el.classList.toggle('is-on', on);
      el.setAttribute('aria-selected', String(on));
    });
  }

  /** 工作台头部两个按钮的同步（编辑态文案 / 组件数量） */
  private syncWbButtons(editing?: boolean): void {
    const root = this.root;
    if (!root) return;
    const on = editing ?? this.wbView?.isEditing() ?? false;
    root.querySelectorAll<HTMLElement>('[data-wb-edit]').forEach((el) => {
      el.textContent = on ? t('完成') : t('编辑');
      el.classList.toggle('is-on', on);
      el.setAttribute('aria-pressed', String(on));
    });
    const count = String(this.api.workbench?.config().items.length ?? 0);
    root.querySelectorAll<HTMLElement>('[data-wb-count]').forEach((el) => { el.textContent = count; });
    root.querySelectorAll<HTMLElement>('[data-wb-tab-count="workspace"]').forEach((el) => { el.textContent = count; });
  }

  /** 工作台编辑态切换（由 WorkbenchView 回调） */
  syncWorkbenchEditing(on: boolean): void {
    this.syncWbButtons(on);
  }

  /** 已建好的根（可能不在 DOM 里） */
  get(): HTMLElement | null {
    return this.root;
  }

  private panelEl(): HTMLElement | null {
    return this.root?.querySelector<HTMLElement>('.bzhm-panel') ?? null;
  }

  /** 不可见副本只标脏：show 流程里宿主会再调一次 render() */
  markDirty(): void {
    this.dirty = true;
  }

  destroy(): void {
    this.closeFormMenu();
    this.endSplitDrag();
    window.removeEventListener('resize', this.onResize);
    this.bodyRO?.disconnect();
    this.bodyRO = null;
    this.wbView?.destroy();
    this.wbView = null;
    this.api.destroy?.();
    this.root?.remove();
    this.root = null;
  }

  setHostLabel(label: string): void {
    this.hostLabel = label;
    this.hostKind = this.hostKind || 'float';
  }

  /** 当前形态：同步形态胶囊、下拉当前项、头部形态图标 */
  setHost(kind: string, label: string): void {
    this.closeFormMenu();
    const wasTab = this.hostKind === 'tab';
    const isTab = kind === 'tab';
    this.hostKind = kind;
    this.setHostLabel(label);
    const root = this.root;
    if (wasTab !== isTab && root) {
      // 标签页 / 笔记是专用的全宽工作台画布，其余形态是「面板头 + 三栏」：骨架不同，整副重建
      this.endSplitDrag();
      this.wbView?.destroy();
      this.wbView = null;
      setHtml(root, this.frameHtml());
      this.bind(root);
      this.observeBody();
    }
    const glyph = root?.querySelector<HTMLElement>('[data-form-glyph]');
    if (glyph) setHtml(glyph, icon(ICONS[kind] ? kind : 'layout', 14));
    if (this.formMenu) this.syncMenuCurrent();
  }

  /** 设置里「复位 46%」用 */
  resetSplit(): void {
    this.setSplit(DEFAULT_SPLIT);
  }

  getSplit(): number {
    return this.split;
  }

  /** 外部（设置页 / 副本导入）写比例：只重画，不再回写触发保存 */
  setSplit(value: number): void {
    this.split = Math.min(0.8, Math.max(0.2, Number.isFinite(value) ? value : DEFAULT_SPLIT));
    this.applySplit();
  }

  private persistSplit(): void {
    this.api.onSplitChange?.(this.split);
  }

  /** 设置页副本行：把形态菜单挂在行内形态名上 */
  toggleFormMenuAt(trigger: HTMLElement): void {
    this.toggleFormMenu(trigger);
    this.formMenu?.classList.add('bzhm-fmenu--above');
  }

  closeShapeMenu(): void {
    this.closeFormMenu();
  }

  /** 一次性页面覆盖：入口行为 mode=page 时只显示指定页；undefined 清除覆盖 */
  setWorkbenchOverride(pages: PageId[] | undefined): void {
    this.api.workbenchOverridePages = pages && pages.length ? [...pages] : undefined;
    this.render();
  }

  /** 打开工作台组件库画廊 */
  openWorkbenchPicker(): void {
    this.wbView?.openPicker();
  }

  setCopyName(name: string): void {
    this.copyName = name;
    const menuCopy = this.formMenu?.querySelector<HTMLElement>('.bzhm-fmenu-copy');
    if (menuCopy) {
      menuCopy.title = name;
      menuCopy.replaceChildren(name);
    }
  }

  /* ---------------- 分块重渲染 ---------------- */

  /** 当前形态下该显示哪些页；无工作台桥时退回旧两栏 */
  private resolvePages(): PageId[] {
    const wb = this.api.workbench;
    if (!wb) return ['entries', 'timeline'];
    const override = this.api.workbenchOverridePages;
    if (override && override.length) return override;
    const cfg = wb.config();
    const kind = this.hostKind;
    if (kind === 'float') return visiblePages(cfg, 'float');
    // 标签页 / 笔记固定且只显示工作台
    if (kind === 'tab') return ['workspace'];
    if (kind === 'bottom' || kind === 'island') return visiblePages(cfg, kind);
    if (kind === 'left' || kind === 'right' || kind === 'edge-left' || kind === 'edge-right') {
      return [singlePageFor(cfg, kind)];
    }
    return ['entries', 'timeline'];
  }

  /**
   * 把页面编排顺序落到实际栏位：各栏用 flex order 从左到右（窄屏堆叠从上到下）跟着编排走，
   * 首栏标记供样式去掉多余的分隔线，时间线排到入口前面时给 body 标镜像（两栏比例落到左栏）。
   */
  private applyColumnOrder(): void {
    const body = this.root?.querySelector<HTMLElement>('.bzhm-p-body');
    if (!body) return;
    const at = (p: PageId): number => {
      const i = this.pages.indexOf(p);
      return i < 0 ? 99 : i * 2;
    };
    const cols: Array<[string, PageId]> = [
      ['.bzhm-entries-col', 'entries'],
      ['.bzhm-p-tl', 'timeline'],
      ['.bzhm-wb-col', 'workspace'],
    ];
    for (const [sel, page] of cols) {
      const el = body.querySelector<HTMLElement>(sel);
      if (el) el.style.order = String(at(page));
    }
    const split = body.querySelector<HTMLElement>('.bzhm-p-split');
    if (split) {
      const ie = this.pages.indexOf('entries');
      const it = this.pages.indexOf('timeline');
      split.style.order = String(ie < 0 || it < 0 ? 99 : Math.min(ie, it) * 2 + 1);
    }
    const first = this.pages[0];
    if (first) body.dataset.firstCol = first;
    else delete body.dataset.firstCol;
    body.classList.toggle('bzhm-p-body--swap', this.splitReversed());
  }

  /** 入口与时间线并排时，两栏比例按左栏算；时间线排到入口前面时左栏是时间线 */
  private splitReversed(): boolean {
    const ie = this.pages.indexOf('entries');
    const it = this.pages.indexOf('timeline');
    return ie >= 0 && it >= 0 && it < ie;
  }

  /** 整份重画：入口 + 时间线 + meta。宿主 show 流程调用 */
  render(): void {
    const root = this.root;
    if (!root) return;
    this.pages = this.resolvePages();
    root.dataset.pages = this.pages.join(' ');
    const body = root.querySelector<HTMLElement>('.bzhm-p-body');
    if (body) body.dataset.pages = this.pages.join(' ');
    this.applyColumnOrder();
    this.applySplit();
    this.syncNarrow();
    // 先把后台采集踢起来，再画时间线：这一帧就能显示「正在汇入…」而不是先闪一下空态
    this.api.timelineKick?.();
    this.dirty = false;
    this.renderHead();
    if (this.pages.includes('entries')) this.renderEntries();
    if (this.pages.includes('timeline')) this.renderTimeline();
    this.renderWorkbench();
    this.renderMeta();
    this.renderUpdate();
    this.renderTabsBar();
    this.syncWbButtons();
  }

  /** 配套插件装好 / 启用后刷新卡片上的安装引导态 */
  refreshWorkbench(): void {
    if (this.wbView && this.api.workbench) this.wbView.setConfig(this.api.workbench.config());
  }

  /** 工作台栏：可见时建 / 复用视图，不可见时销毁 */
  private renderWorkbench(): void {
    const root = this.root;
    const host = root?.querySelector<HTMLElement>('.bzhm-wb-host');
    const wb = this.api.workbench;
    const visible = this.pages.includes('workspace');
    if (!wb || !visible || !host) {
      this.wbView?.destroy();
      this.wbView = null;
      host?.replaceChildren();
      return;
    }
    // 面板骨架被重建（移动端切布局 / 视图重挂）后 host 会换成新节点；
    // 旧 wbView 还挂在已脱离文档的旧 host 上，必须销毁重建，否则界面空白。
    if (this.wbView && this.wbView.hostEl !== host) {
      this.wbView.destroy();
      this.wbView = null;
    }
    if (!this.wbView) {
      this.wbView = new WorkbenchView(host, wb);
    } else {
      this.wbView.setConfig(wb.config());
    }
    this.syncWbButtons();
    void wb.service.load();
  }

  /** 只重画入口列（注册表 / 显隐 / 顺序 / 徽章状态变化） */
  renderEntries(): void {
    const root = this.root;
    const list = root?.querySelector<HTMLElement>('.bzhm-entries');
    if (!root || !list) return;
    // 以当前可视滚动位置为准：滚动事件可能还没回写 listScroll，不能拿 0 去顶掉用户位置
    const prevScroll = list.scrollTop;
    const all = this.api.entries();
    const visible = all;
    this.renderEntryNotice(root);

    if (!visible.length) {
      list.replaceChildren();
      const total = this.api.entriesTotal?.() ?? 0;
      setHtml(list, total > 0 ? this.hiddenEntriesHtml(total) : this.emptyHtml());
      list.scrollTop = 0;
    } else {
      // 按 id keyed diff：已有的行原地更新，缺的补，多余的删，不再整段 innerHTML
      const existing = new Map<string, HTMLElement>();
      for (const row of Array.from(list.children)) {
        const id = (row as HTMLElement).dataset.entryId || '';
        if (id) existing.set(id, row as HTMLElement);
      }
      const used = new Set<string>();
      const frag = createFragment();
      for (const e of visible) {
        let row = existing.get(e.id);
        if (row) this.updateRow(row, e);
        else {
          row = this.buildRow(e);
          this.updateRow(row, e);
        }
        used.add(e.id);
        frag.appendChild(row);
      }
      for (const [id, row] of existing) if (!used.has(id)) row.remove();
      list.replaceChildren(frag);
      list.scrollTop = prevScroll;
      for (const row of Array.from(list.children)) {
        const rowEl = row as HTMLElement;
        const slot = rowEl.querySelector<HTMLElement>('.bzhm-eic [data-lucide]');
        const entry = visible.find((x) => x.id === rowEl.dataset.entryId);
        if (entry && slot) setIcon(slot, slot.dataset.lucide || entry.icon || 'box');
      }
    }

    const cnt = root.querySelector<HTMLElement>('[data-count="entries"]');
    if (cnt) cnt.textContent = pad2(visible.length);
    const tabCnt = root.querySelector<HTMLElement>('[data-wb-tab-count="entries"]');
    if (tabCnt) tabCnt.textContent = pad2(visible.length);
    this.refreshScrollHint(list);
  }

  /** 入口列顶提示条：bz 本体没装 / 没启用时给一条直达安装或启用的入口；就绪时收起不占位 */
  private renderEntryNotice(root: HTMLElement): void {
    const box = root.querySelector<HTMLElement>('[data-entry-notice]');
    if (!box) return;
    const notice = this.api.notice?.() ?? null;
    if (!notice) {
      box.hidden = true;
      box.replaceChildren();
      return;
    }
    box.hidden = false;
    const ic = notice.kind === 'missing'
      ? '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v12"/><path d="m7 10 5 5 5-5"/><path d="M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2"/></svg>'
      : '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M13 2 4 14h7l-1 8 9-12h-7Z"/></svg>';
    setHtml(box, `<span class="bzhm-notice-ic" aria-hidden="true">${ic}</span>`
      + `<span class="bzhm-notice-main"><b>${escapeHtml(notice.title)}</b><span>${escapeHtml(notice.desc)}</span></span>`
      + `<button type="button" class="bzhm-notice-btn" data-notice-action>${escapeHtml(notice.action)}</button>`);
    box.dataset.kind = notice.kind;
  }

  /** 只重画时间线（后台按域汇入 / 打开记录 / 周历筛选变化） */
  renderTimeline(): void {
    const root = this.root;
    const list = root?.querySelector<HTMLElement>('.bzhm-tl-list');
    if (!root || !list) return;
    const pending = this.api.timelinePending?.() === true;
    const raw: PanelTimelineItem[] = this.api.timeline?.() ?? (this.api.recent?.() ?? []).map((r) => ({
      time: r.time,
      name: r.entry.name,
      title: t('打开'),
      sub: r.entry.hideDesc ? t('最近动作') : (r.entry.desc || t('最近动作')),
      color: r.entry.color,
    }));
    const items = this.selectedDay
      ? raw.filter((it) => it.at !== undefined && dayKeyOf(it.at) === this.selectedDay)
      : raw;

    const cnt = root.querySelector<HTMLElement>('[data-tl-cnt]');
    if (cnt) {
      if (this.selectedDay) {
        const d = new Date(`${this.selectedDay}T00:00:00`);
        cnt.textContent = `${pad2(d.getMonth() + 1)}.${pad2(d.getDate())} · ${tn(items.length, '{n} 件', '{n} action', '{n} actions')}`;
      } else if (pending && !raw.length) {
        cnt.textContent = t('汇入中');
      } else {
        cnt.textContent = tn(raw.length, '全部 {n} 件', '{n} total', '{n} total');
      }
    }
    const level = root.querySelector<HTMLElement>('[data-tl-level]');
    if (level) level.textContent = this.api.timelineLevel?.() || t('L1 · 打开记录');

    this.renderDial(root, items);

    if (!items.length) {
      this.tlKeys.clear();
      list.replaceChildren();
      if (pending) {
        setHtml(list, `<div class="bzhm-tl-empty bzhm-tl-empty--loading">`
          + `<span class="bzhm-tl-wait" aria-hidden="true"></span>${t('正在汇入…')}</div>`);
      } else {
        setHtml(list, this.selectedDay
          ? `<div class="bzhm-tl-empty">${t('这一天没有记录')}</div>`
          : `<div class="bzhm-tl-empty">${t('还没有动作')}</div>`);
      }
      list.scrollTop = 0;
    } else {
      const html: string[] = [];
      const nextKeys = new Set<string>();
      const streaming = pending && !this.selectedDay;
      const byDay = new Map<string, PanelTimelineItem[]>();
      for (const it of items) {
        if (!it.day) continue;
        const group = byDay.get(it.day);
        if (group) group.push(it);
        else byDay.set(it.day, [it]);
      }
      let lastDay = '';
      for (const it of items) {
        if (it.day && it.day !== lastDay) {
          lastDay = it.day;
          /* 按天分组：未筛日时每天都打日头（今天也算一组）；筛了日则顶部已写日期 */
          if (!this.selectedDay) html.push(this.timelineDayHtml(it.day, byDay.get(it.day) || [it]));
        }
        const fresh = streaming && !!it.key && this.tlKeys.size > 0 && !this.tlKeys.has(it.key);
        html.push(this.timelineItemHtml(it, fresh));
        if (it.key) nextKeys.add(it.key);
      }
      this.tlKeys = nextKeys;
      list.replaceChildren();
      setHtml(list, html.join(''));
      list.scrollTop = this.tlScroll;
    }
    this.refreshScrollHint(root.querySelector<HTMLElement>('.bzhm-tl-scroll'));
  }

  /** 最新一天（或选中日）的动作按真实时刻落到 0–24h 刻度带上 */
  private renderDial(root: HTMLElement, items: PanelTimelineItem[]): void {
    const dial = root.querySelector<HTMLElement>('[data-tl-dial]');
    const dots = root.querySelector<HTMLElement>('[data-tl-dots]');
    if (!dial || !dots) return;
    /* 带子跟着列表里最上面那组日子走：今天没动作时也仍然成立 */
    const bandDay = items.find((it) => it.day)?.day;
    const pool = bandDay ? items.filter((it) => it.day === bandDay) : [];
    const placed = pool
      .filter((it): it is PanelTimelineItem & { at: number } => typeof it.at === 'number' && Number.isFinite(it.at))
      .sort((a, b) => a.at - b.at);
    if (!placed.length) {
      dial.hidden = true;
      dots.replaceChildren();
      return;
    }
    dial.hidden = false;
    setHtml(dots, placed.map((it) => {
      const d = new Date(it.at);
      const pct = ((d.getHours() * 60 + d.getMinutes()) / 1440) * 100;
      return `<span class="bzhm-tl-dot" style="left:${pct.toFixed(3)}%;--c:${escapeAttr(it.color || 'var(--accent)')}" title="${escapeAttr(`${it.name} ${it.time}`)}"></span>`;
    }).join(''));
  }

  /** 日头：日子 + 件数 + 首末时刻 */
  private timelineDayHtml(day: string, items: PanelTimelineItem[]): string {
    const span = this.timelineSpan(items);
    return `<div class="bzhm-tl-day"><span>${escapeHtml(day)}</span>`
      + `<span class="bzhm-mono">${tn(items.length, '{n} 件', '{n} action', '{n} actions')}</span>`
      + (span ? `<span class="bzhm-tl-span">${escapeHtml(span)}</span>` : '')
      + '</div>';
  }

  /** 一天里首末条的时刻；有非 HH:MM 的文案（L1 的「昨天」）就不显示 */
  private timelineSpan(items: PanelTimelineItem[]): string {
    const times = items.map((it) => it.time);
    if (!times.length || times.some((x) => !/^\d{2}:\d{2}$/.test(x))) return '';
    const sorted = [...times].sort();
    return sorted[0] === sorted[sorted.length - 1] ? sorted[0] : `${sorted[0]}–${sorted[sorted.length - 1]}`;
  }

  /** 只重画 meta 行与两处 live dot（动静计数 / 汇入状态变化） */
  renderMeta(): void {
    const root = this.root;
    if (!root) return;
    const hot = this.api.timelineHot?.() ?? this.api.entries().filter((e) => this.api.hot?.(e) === true).length;
    const err = this.api.timelineError?.() === true;
    const pending = this.api.timelinePending?.() === true;
    const progress = pending ? (this.api.timelineProgress?.() || '') : '';
    const busyText = progress && !progress.startsWith('0/')
      ? t('正在汇入 {p}', { p: progress })
      : t('正在汇入中');
    const state = err ? 'err' : (pending || hot > 0) ? 'on' : 'off';

    const metaText = root.querySelector<HTMLElement>('[data-meta-t]');
    if (metaText) {
      metaText.textContent = err
        ? t('时间线读取失败')
        : pending
          ? busyText
          : hot > 0 ? t('{n} 个域今天有动静', { n: hot }) : t('今天还没有动静');
    }
    this.setLiveDot(root.querySelector<HTMLElement>('[data-meta-dot]'), state);

    const liveText = root.querySelector<HTMLElement>('[data-tl-live]');
    if (liveText) {
      liveText.textContent = err
        ? t('读取失败')
        : pending ? t('汇入中') : hot > 0 ? t('{n} 个域', { n: hot }) : t('没有动静');
    }
    this.setLiveDot(root.querySelector<HTMLElement>('[data-tl-dot]'), state);

    /* 换语言时把周历短名与日期里的星期一起改掉（按钮事件保持原绑定，不重建 DOM） */
    const now = new Date();
    const todayKey = `${now.getFullYear()}-${pad2(now.getMonth() + 1)}-${pad2(now.getDate())}`;
    root.querySelectorAll<HTMLElement>('.bzhm-wk').forEach((el) => {
      const key = el.dataset.day || '';
      const parts = key.split('-').map(Number);
      if (parts.length !== 3 || parts.some((n) => !Number.isFinite(n))) return;
      const idx = (new Date(parts[0], parts[1] - 1, parts[2]).getDay() + 6) % 7;
      const label = el.querySelector<HTMLElement>('span');
      if (label) label.textContent = weekdayShort(idx);
      el.setAttribute('aria-label', key === todayKey ? t('今天') : weekdayAria(idx));
    });
    const dateEl = root.querySelector<HTMLElement>('.bzhm-date');
    if (dateEl) setHtml(dateEl, this.dateText());
    const plate = root.querySelector<HTMLElement>('.bzhm-plate');
    if (plate) replaceHtml(plate, this.plateHtml());
    const colDate = root.querySelector<HTMLElement>('[data-col-date]');
    if (colDate) colDate.textContent = this.shortDate();
    root.querySelector<HTMLElement>('.bzhm-week')?.setAttribute('aria-label', t('近七天'));
    const entriesLbl = root.querySelector<HTMLElement>('.bzhm-entries-col .bzhm-lbl');
    if (entriesLbl) entriesLbl.textContent = t('入口');
    const tlLbl = root.querySelector<HTMLElement>('.bzhm-tl-head .bzhm-lbl');
    if (tlLbl) tlLbl.textContent = t('时间线');
  }

  /**
   * 头行形态（设置页切换）：只调 data-head 与动作组的位置，不重建面板。
   * 无头时把同一组动作搬进「入口」列头，事件走根上的委托，搬动不丢监听。
   */
  renderHead(): void {
    const panel = this.panelEl();
    if (!panel) return;
    const style = this.headStyle();
    panel.dataset.head = style;
    const head = panel.querySelector<HTMLElement>('.bzhm-head');
    const acts = panel.querySelector<HTMLElement>('.bzhm-head-acts');
    const colActs = panel.querySelector<HTMLElement>('.bzhm-col-acts');
    if (head && acts && colActs) {
      if (style === 'none') {
        if (acts.parentElement !== colActs) colActs.appendChild(acts);
      } else if (acts.parentElement !== head) {
        head.appendChild(acts);
      }
    }
    /* 周历不在场就没有「按天筛」的入口：清掉旧筛选，免得时间线停在某一天 */
    if (style !== 'week' && this.selectedDay) {
      this.selectedDay = null;
      panel.querySelectorAll<HTMLElement>('.bzhm-wk').forEach((el) => {
        el.classList.remove('bzhm-wk--sel');
        el.setAttribute('aria-pressed', 'false');
      });
      this.renderTimeline();
    }
    this.renderHeadDate();
  }

  /** 只改头行里的日期文字：周历日期 / 列头小字 / 日期牌（换语言、换日、换筛选） */
  private renderHeadDate(): void {
    const root = this.root;
    if (!root) return;
    const date = root.querySelector<HTMLElement>('.bzhm-date');
    if (date) setHtml(date, this.dateText());
    const colDate = root.querySelector<HTMLElement>('[data-col-date]');
    if (colDate) colDate.textContent = this.shortDate();
    const plate = root.querySelector<HTMLElement>('.bzhm-plate');
    if (plate) replaceHtml(plate, this.plateHtml());
  }

  private setLiveDot(el: HTMLElement | null, state: 'on' | 'off' | 'err'): void {
    if (!el) return;
    el.className = `bzhm-live bzhm-live--${state}`;
  }

  /** 顶部更新条：有新版本才占位；忽略后下次 render 自己消失 */
  renderUpdate(): void {
    const box = this.root?.querySelector<HTMLElement>('[data-upd]');
    if (!box) return;
    const info = this.api.update?.() ?? null;
    if (!info) {
      box.hidden = true;
      box.innerHTML = '';
      return;
    }
    box.hidden = false;
    setHtml(box, `<span class="bzhm-upd-dot" aria-hidden="true"></span>
      <span class="bzhm-upd-t"><b class="bzhm-upd-title">${t('有新版本 v{latest}', { latest: escapeHtml(info.latest) })}</b><span class="bzhm-upd-cur">${t('当前 v{current}', { current: escapeHtml(info.current) })}</span></span>
      <span class="bzhm-upd-acts">
        <button type="button" class="bzhm-upd-btn bzhm-upd-btn--pri" data-upd-market>${t('去市场下载')}</button>
        <button type="button" class="bzhm-upd-btn" data-upd-github>${t('去 GitHub 下载')}</button>
        <button type="button" class="bzhm-upd-ignore" data-upd-ignore>${t('忽略这一版')}</button>
      </span>`);
  }

  private timelineItemHtml(it: PanelTimelineItem, fresh = false): string {
    const color = it.color || 'var(--accent)';
    const keyAttr = it.key ? ` data-tl-key="${escapeAttr(it.key)}"` : '';
    const freshClass = fresh ? ' bzhm-tl-item--in' : '';
    return `<div class="bzhm-tl-item${freshClass}"${keyAttr} style="--c:${escapeAttr(color)}">`
      + `<span class="bzhm-tl-time">${escapeHtml(it.time)}</span>`
      + '<div class="bzhm-tl-main">'
      + `<div class="bzhm-tl-title"><span class="bzhm-tl-en">${escapeHtml(it.name)}</span> ${escapeHtml(it.title)}</div>`
      + (it.sub ? `<div class="bzhm-tl-sub">${escapeHtml(it.sub)}</div>` : '')
      + '</div></div>';
  }

  /* ---------------- 入口行 ---------------- */

  private buildRow(e: BzHomeEntry): HTMLElement {
    const row = createDiv();
    row.className = 'bzhm-erow';
    row.role = 'button';
    row.tabIndex = 0;
    row.dataset.entryId = e.id;
    setHtml(row, '<span class="bzhm-dot" aria-hidden="true"></span>'
      + '<span class="bzhm-eic" aria-hidden="true"></span>'
      + '<span class="bzhm-enm"></span>'
      + '<span class="bzhm-ect"></span>');
    return row;
  }

  private updateRow(row: HTMLElement, e: BzHomeEntry): void {
    const dim = this.api.dim?.(e) === true;
    const busy = this.api.busy?.(e) === true;
    const badge = this.api.badge?.(e) || '';
    const kind = this.api.badgeKind?.(e);
    const action = this.api.badgeAction?.(e);
    const hot = this.api.hot?.(e) === true && !busy;
    const color = e.color || 'var(--accent)';

    row.classList.toggle('bzhm-erow--dim', dim);
    row.classList.toggle('bzhm-erow--busy', busy);
    if (busy) row.setAttribute('aria-busy', 'true');
    else row.removeAttribute('aria-busy');
    row.removeAttribute('title');

    const dot = row.querySelector<HTMLElement>('.bzhm-dot');
    dot?.classList.toggle('bzhm-dot--on', hot);

    const eic = row.querySelector<HTMLElement>('.bzhm-eic');
    if (eic) {
      eic.style.color = color;
      setHtml(eic, this.entryIcon(e));
    }
    row.querySelector<HTMLElement>('.bzhm-enm')?.replaceChildren(e.name);

    const ect = row.querySelector<HTMLElement>('.bzhm-ect');
    if (ect) {
      ect.className = 'bzhm-ect'
        + (kind === 'warn' ? ' bzhm-ect--warn' : '')
        + (kind === 'off' ? ' bzhm-ect--off' : '')
        + (kind === 'dead' ? ' bzhm-ect--dead' : '');
      // 启用过渡：行尾换成「启用中…」，不显示徽章与悬停动作，防连点
      if (busy) {
        setHtml(ect, `<span class="bzhm-ect-busy">${t('启用中…')}</span>`);
      } else {
        const badgeHtml = badge ? `<span class="bzhm-ect-badge">${escapeHtml(badge)}</span>` : '';
        const actHtml = action ? `<span class="bzhm-ect-act">${escapeHtml(action)}</span>` : '';
        setHtml(ect, badgeHtml + actHtml);
      }
    }
  }

  private entryIcon(e: BzHomeEntry): string {
    const name = ENTRY_ICON[e.id] || (e.icon && ICONS[e.icon] ? e.icon : '');
    if (name) return icon(name, 17);
    return `<span data-lucide="${escapeAttr(e.icon || 'box')}" aria-hidden="true"></span>`;
  }

  private emptyHtml(): string {
    return `<div class="bzhm-empty">
      <span class="bzhm-empty-ic">${brand(20)}</span>
      <span class="bzhm-empty-t">${t('还没有入口')}</span>
      <button type="button" class="bzhm-empty-add" data-add>${t('添加第一个入口')}</button>
    </div>`;
  }

  /** 入口全被本副本隐藏：说清收起了多少，给一键恢复 + 添加入口 */
  private hiddenEntriesHtml(total: number): string {
    const grid = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/></svg>';
    return `<div class="bzhm-empty bzhm-empty--hidden">
      <span class="bzhm-empty-ic">${grid}</span>
      <span class="bzhm-empty-t">${t('入口都被收起来了')}</span>
      <span class="bzhm-empty-s">${t('这个副本隐藏了全部 {n} 个入口', { n: total })}</span>
      <div class="bzhm-empty-acts">
        <button type="button" class="bzhm-empty-add bzhm-empty-add--pri" data-reset-entries>${t('恢复显示 {n} 个入口', { n: total })}</button>
        <button type="button" class="bzhm-empty-add" data-add>${t('添加入口')}</button>
      </div>
    </div>`;
  }

  /* ---------------- 骨架与事件绑定 ---------------- */

  /** 日晷带：24 小时刻度尺；动作点由 renderTimeline 按真实时间落位 */
  private dialHtml(): string {
    let ticks = '';
    for (let h = 0; h <= 24; h += 1) {
      ticks += `<span class="bzhm-tl-${h % 3 === 0 ? 'major' : 'minor'}" style="left:${((h / 24) * 100).toFixed(3)}%"></span>`;
    }
    return `<div class="bzhm-tl-dial" data-tl-dial hidden aria-hidden="true">
      <div class="bzhm-tl-plot">
        <span class="bzhm-tl-rail"></span>${ticks}
        <span class="bzhm-tl-hour" style="left:25%">06</span>
        <span class="bzhm-tl-hour" style="left:50%">12</span>
        <span class="bzhm-tl-hour" style="left:75%">18</span>
        <span class="bzhm-tl-dots" data-tl-dots></span>
      </div>
    </div>`;
  }

  /** 标签页 / 笔记：专用的全宽工作台画布（没有日期头牌，三页 / 图标区 / 时间线都不出现） */
  private tabFrameHtml(): string {
    const count = this.api.workbench?.config().items.length ?? 0;
    return `
      <div class="bzhm-panel bzhm-panel--wb" data-head="none">
        <div class="bzhm-grip" role="button">
          <span class="bzhm-grip-bar"></span>
          <span class="bzhm-sr">${t('拖动切换停靠形态')}</span>
        </div>
        <div class="bzhm-wb-top">
          <div class="bzhm-wb-top-l">
            <span class="bzhm-wb-top-title">${t('工作台')}</span>
            <span class="bzhm-wb-top-cnt" data-wb-count>${count}</span>
          </div>
          <div class="bzhm-wb-top-acts">
            <button type="button" class="bzhm-wb-hbtn" data-wb-presets>${t('方案')}</button>
            <button type="button" class="bzhm-wb-hbtn" data-wb-edit aria-pressed="false">${t('编辑')}</button>
            <button type="button" class="bzhm-wb-hbtn bzhm-wb-hbtn--add" data-wb-add>＋ ${t('组件')}</button>
            <button type="button" class="bzhm-icb bzhm-icb--form" data-form-menu aria-haspopup="listbox" aria-expanded="false" aria-label="${t('切换形态')}"><span data-form-glyph>${icon(ICONS[this.hostKind] ? this.hostKind : 'layout', 14)}</span></button>
            <button type="button" class="bzhm-icb" data-settings-open aria-haspopup="dialog" aria-label="${t('设置')}">${icon('gear', 14)}</button>
          </div>
        </div>
        <div class="bzhm-upd" data-upd hidden></div>
        <div class="bzhm-wb-page">
          <div class="bzhm-wb-col">
            <div class="bzhm-wb-host"></div>
          </div>
        </div>
      </div>`;
  }

  private frameHtml(): string {
    if (this.hostKind === 'tab' && this.api.workbench) return this.tabFrameHtml();
    const pct = Math.round(this.split * 100);
    const wbCount = this.api.workbench?.config().items.length ?? 0;
    return `
      <div class="bzhm-panel" data-head="${this.headStyle()}">
        <div class="bzhm-grip" role="button">
          <span class="bzhm-grip-bar"></span>
          <span class="bzhm-sr">${t('拖动切换停靠形态')}</span>
        </div>
        <div class="bzhm-head">
          <div class="bzhm-week" role="group" aria-label="${t('近七天')}">${this.weekHtml()}</div>
          <span class="bzhm-head-div"></span>
          <span class="bzhm-date">${this.dateText()}</span>
          ${this.plateHtml()}
          <div class="bzhm-head-acts">
            <button type="button" class="bzhm-icb bzhm-icb--form" data-form-menu aria-haspopup="listbox" aria-expanded="false" aria-label="${t('切换形态')}"><span data-form-glyph>${icon(ICONS[this.hostKind] ? this.hostKind : 'layout', 14)}</span></button>
            <button type="button" class="bzhm-icb bzhm-icb--copy" data-home-copy aria-label="${t('复制面板')}">${icon('copy', 14)}</button>
            <button type="button" class="bzhm-icb" data-settings-open aria-haspopup="dialog" aria-label="${t('设置')}">${icon('gear', 14)}</button>
            <button type="button" class="bzhm-icb" data-home-close aria-label="${t('关闭')}">${icon('x', 14)}</button>
          </div>
        </div>
        <div class="bzhm-upd" data-upd hidden></div>
        <div class="bzhm-p-body" data-pages="entries timeline" style="--bzhm-p-left:${(this.split * 100).toFixed(2)}%">
          <nav class="bzhm-p-tabs" data-p-tabs role="tablist" aria-label="${t('页面')}"></nav>
          <div class="bzhm-entries-col bzhm-p-entries">
            <div class="bzhm-col-head">
              <span class="bzhm-lbl">${t('入口')}</span>
              <span class="bzhm-cnt" data-count="entries">00</span>
              <span class="bzhm-col-date" data-col-date>${this.shortDate()}</span>
              <div class="bzhm-col-acts">
                <button type="button" class="bzhm-icb bzhm-icb-sm" data-add aria-haspopup="dialog" aria-label="${t('添加入口')}">${icon('plus', 13)}</button>
              </div>
            </div>
            <div class="bzhm-notice" data-entry-notice hidden></div>
            <div class="bzhm-entries bzhm-noscroll"></div>
            <div class="bzhm-meta">
              <span class="bzhm-live bzhm-live--off" data-meta-dot aria-hidden="true"></span>
              <span class="bzhm-meta-t" data-meta-t>${t('今天还没有动静')}</span>
            </div>
          </div>
          <div class="bzhm-p-split" role="separator" aria-orientation="vertical" aria-label="${t('分配入口与时间线的宽度')}" aria-valuemin="20" aria-valuemax="80" aria-valuenow="${pct}" aria-valuetext="${t('入口 {a}% · 时间线 {b}%', { a: pct, b: 100 - pct })}" tabindex="0" title="${t('拖动分配两栏宽度 · 双击复位')}"><i></i></div>
          <div class="bzhm-p-tl">
            <div class="bzhm-tl-card">
              <div class="bzhm-tl-head">
                <span class="bzhm-lbl">${t('时间线')}</span>
                <span class="bzhm-tl-cnt" data-tl-cnt>${t('今天 0 件')}</span>
                <span class="bzhm-tl-live"><span class="bzhm-live bzhm-live--off" data-tl-dot aria-hidden="true"></span><span data-tl-live>${t('没有动静')}</span></span>
              </div>
              ${this.dialHtml()}
              <div class="bzhm-tl-scroll bzhm-noscroll"><div class="bzhm-tl-list"></div></div>
            </div>
          </div>
          <div class="bzhm-wb-col">
            <div class="bzhm-col-head">
              <span class="bzhm-lbl">${t('工作台')}</span>
              <span class="bzhm-cnt" data-wb-count>${wbCount}</span>
              <div class="bzhm-col-acts">
                <button type="button" class="bzhm-wb-hbtn" data-wb-presets>${t('方案')}</button>
                <button type="button" class="bzhm-wb-hbtn" data-wb-edit aria-pressed="false">${t('编辑')}</button>
                <button type="button" class="bzhm-wb-hbtn bzhm-wb-hbtn--add" data-wb-add>＋ ${t('组件')}</button>
              </div>
            </div>
            <div class="bzhm-wb-host"></div>
          </div>
        </div>
      </div>`;
  }

  /** 头行形态：无效值回落到日期牌（设置默认档） */
  private headStyle(): HeadStyle {
    const style = this.api.headStyle?.();
    return style === 'week' || style === 'none' ? style : 'plate';
  }

  /** 日期牌：大号衬线日 + 月份 / 星期，纯展示，不接筛选 */
  private plateHtml(): string {
    const d = new Date();
    const idx = (d.getDay() + 6) % 7;
    const tag = locale() === 'en' ? 'en-US' : 'zh-CN';
    let month = `${d.getMonth() + 1} 月`;
    let week = weekdayShort(idx);
    try {
      month = new Intl.DateTimeFormat(tag, { month: 'long' }).format(d);
      week = new Intl.DateTimeFormat(tag, { weekday: 'short' }).format(d);
    } catch {
      /* 老运行环境没有 Intl 时用上面的短名 */
    }
    const label = `${t('今天')} ${pad2(d.getMonth() + 1)}.${pad2(d.getDate())} ${weekdayAria(idx)}`;
    return `<span class="bzhm-plate" role="img" aria-label="${escapeAttr(label)}">`
      + `<span class="bzhm-plate-num"><small>${t('今天')}</small><b>${pad2(d.getDate())}</b></span>`
      + `<span class="bzhm-plate-meta"><b>${escapeHtml(month)}</b><span>${escapeHtml(week)}</span></span>`
      + `</span>`;
  }

  /** 列头小日期：YY.MM 口径跟随周历选中日，给「无头」用 */
  private shortDate(): string {
    const key = this.selectedDay;
    const d = key ? new Date(`${key}T00:00:00`) : new Date();
    return `${pad2(d.getMonth() + 1)}.${pad2(d.getDate())}`;
  }

  /** 近 7 天倒排：今天在最左，往右越早（bz 首页同款；今天用数字下的圆点标记） */
  private weekHtml(): string {
    const now = new Date();
    const out: string[] = [];
    for (let i = 0; i < 7; i += 1) {
      const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
      const idx = (d.getDay() + 6) % 7;
      const key = `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
      const today = i === 0;
      const selected = this.selectedDay === key;
      out.push(
        `<button type="button" class="bzhm-wk${today ? ' bzhm-wk--today' : ''}${selected ? ' bzhm-wk--sel' : ''}"`
        + ` data-day="${key}" aria-pressed="${selected}" aria-label="${today ? t('今天') : weekdayAria(idx)}">`
        + `<span>${weekdayShort(idx)}</span><b>${pad2(d.getDate())}</b></button>`,
      );
    }
    return out.join('');
  }

  private dateText(): string {
    const key = this.selectedDay;
    const d = key ? new Date(`${key}T00:00:00`) : new Date();
    const idx = (d.getDay() + 6) % 7;
    return `${d.getFullYear()}.${pad2(d.getMonth() + 1)}.${pad2(d.getDate())} `
      + `<span class="bzhm-dim">${weekdayAria(idx)}</span>`;
  }

  private bind(root: HTMLElement): void {
    const list = root.querySelector<HTMLElement>('.bzhm-entries');
    list?.addEventListener('scroll', () => {
      if (list.clientHeight > 0) this.listScroll = list.scrollTop;
      this.refreshScrollHint(list);
    });
    const tl = root.querySelector<HTMLElement>('.bzhm-tl-list');
    const tlScroll = root.querySelector<HTMLElement>('.bzhm-tl-scroll');
    tl?.addEventListener('scroll', () => {
      if (tl.clientHeight > 0) this.tlScroll = tl.scrollTop;
    });
    tlScroll?.addEventListener('scroll', () => this.refreshScrollHint(tlScroll));
    window.removeEventListener('resize', this.onResize);
    window.addEventListener('resize', this.onResize);

    const split = root.querySelector<HTMLElement>('.bzhm-p-split');
    split?.addEventListener('pointerdown', (e) => this.startSplit(e));
    split?.addEventListener('dblclick', () => this.resetSplit());
    split?.addEventListener('keydown', (e) => this.onSplitKey(e));
    this.applySplit();

    root.querySelectorAll<HTMLElement>('.bzhm-wk').forEach((el) => {
      el.addEventListener('click', () => this.selectDay(el));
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
      if (target.closest('[data-reset-entries]')) {
        this.api.resetEntries?.();
        return;
      }
      if (target.closest('[data-notice-action]')) {
        this.api.noticeAction?.();
        return;
      }
      if (target.closest('[data-wb-presets]')) {
        this.wbView?.openPresets();
        return;
      }
      if (target.closest('[data-wb-add]')) {
        this.wbView?.openPicker();
        return;
      }
      if (target.closest('[data-wb-edit]')) {
        this.wbView?.toggleEdit();
        return;
      }
      const wbTab = target.closest<HTMLElement>('[data-wb-tab]');
      if (wbTab) {
        const page = wbTab.dataset.wbTab as PageId;
        if (page) this.setActiveTab(page);
        return;
      }
      if (target.closest('[data-upd-market]')) {
        this.api.updateAction?.('market');
        return;
      }
      if (target.closest('[data-upd-github]')) {
        this.api.updateAction?.('github');
        return;
      }
      if (target.closest('[data-upd-ignore]')) {
        this.api.updateAction?.('ignore');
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
      if (!entry) return;
      // 启用过渡中：忽略重复点击，避免连点重复走启用
      if (this.api.busy?.(entry)) return;
      this.api.run(entry);
    });
  }

  /* ---------------- 周历筛选 ---------------- */

  private selectDay(el: HTMLElement): void {
    const key = el.dataset.day || '';
    // 点已选中的那一天 = 取消筛选看全部；其余（含今天）点一下只筛那一天
    this.selectedDay = this.selectedDay === key ? null : key;
    this.root?.querySelectorAll<HTMLElement>('.bzhm-wk').forEach((x) => {
      const on = !!this.selectedDay && x.dataset.day === this.selectedDay;
      x.classList.toggle('bzhm-wk--sel', on);
      x.setAttribute('aria-pressed', String(on));
    });
    this.renderHeadDate();
    this.renderTimeline();
  }

  /* ---------------- 分割线 ---------------- */

  private applySplit(): void {
    const body = this.root?.querySelector<HTMLElement>('.bzhm-p-body');
    const split = this.root?.querySelector<HTMLElement>('.bzhm-p-split');
    if (!body) return;
    body.style.setProperty('--bzhm-p-left', `${(this.split * 100).toFixed(2)}%`);
    if (split) {
      const pct = Math.round(this.split * 100);
      split.setAttribute('aria-valuenow', String(pct));
      split.setAttribute('aria-valuetext', this.splitReversed()
        ? t('时间线 {a}% · 入口 {b}%', { a: pct, b: 100 - pct })
        : t('入口 {a}% · 时间线 {b}%', { a: pct, b: 100 - pct }));
    }
  }

  private startSplit(e: PointerEvent): void {
    if (e.button !== 0) return;
    const body = this.root?.querySelector<HTMLElement>('.bzhm-p-body');
    const split = e.currentTarget as HTMLElement;
    if (!body) return;
    e.preventDefault();
    // 拖动开始缓存布局值：move 帧里只算比例，不再读 computed style / clientWidth
    const styles = getComputedStyle(body);
    const padL = parseFloat(styles.paddingLeft) || 0;
    const padR = parseFloat(styles.paddingRight) || 0;
    const rect = body.getBoundingClientRect();
    const content = body.clientWidth - padL - padR;
    this.splitBody = body;
    this.splitCache = { padL, padR, content, left: rect.left, raf: 0, x: e.clientX };
    split.classList.add('bzhm-p-split--drag');
    body.classList.add('bzhm-p-body--splitting');
    this.doc.addEventListener('pointermove', this.onSplitMove);
    this.doc.addEventListener('pointerup', this.onSplitUp);
    this.doc.addEventListener('pointercancel', this.onSplitUp);
    this.queueSplitFrame(e);
  }

  private queueSplitFrame(e: PointerEvent): void {
    if (!this.splitCache) return;
    this.splitCache.x = e.clientX;
    if (this.splitCache.raf) return;
    this.splitCache.raf = window.requestAnimationFrame(() => this.applySplitDrag());
  }

  private applySplitDrag(): void {
    const cache = this.splitCache;
    if (!cache) return;
    cache.raf = 0;
    const body = this.splitBody;
    if (!body || cache.content <= 0) return;
    const x = cache.x - cache.left - cache.padL;
    // 左栏最窄：默认入口 200 / 时间线排前面时左栏是时间线 240；右栏同理镜像
    const rev = this.splitReversed();
    const leftMin = rev ? 240 : 200;
    const rightMin = rev ? 200 : 240;
    const min = leftMin / cache.content;
    const max = (cache.content - rightMin - 14) / cache.content;
    const next = Math.min(Math.max(x / cache.content, Math.max(min, 0.2)), Math.min(max, 0.8));
    this.split = next;
    this.applySplit();
  }

  private endSplitDrag(): void {
    const body = this.splitBody;
    const split = this.root?.querySelector<HTMLElement>('.bzhm-p-split');
    if (this.splitCache?.raf) window.cancelAnimationFrame(this.splitCache.raf);
    this.splitCache = null;
    if (body) body.classList.remove('bzhm-p-body--splitting');
    split?.classList.remove('bzhm-p-split--drag');
    this.splitBody = null;
    this.doc.removeEventListener('pointermove', this.onSplitMove);
    this.doc.removeEventListener('pointerup', this.onSplitUp);
    this.doc.removeEventListener('pointercancel', this.onSplitUp);
    this.persistSplit();
  }

  private onSplitKey(e: KeyboardEvent): void {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    e.preventDefault();
    e.stopPropagation();
    const step = e.key === 'ArrowLeft' ? -0.02 : 0.02;
    this.split = Math.min(0.8, Math.max(0.2, this.split + step));
    this.applySplit();
    this.persistSplit();
  }

  /* ---------------- 滚动暗示 ---------------- */

  private refreshScrollHint(wrap: HTMLElement | null): void {
    if (!wrap) return;
    wrap.classList.toggle('bzhm-scroll-more', wrap.scrollHeight > wrap.clientHeight + 2);
  }

  private refreshScrollHints(): void {
    this.refreshScrollHint(this.root?.querySelector<HTMLElement>('.bzhm-entries') ?? null);
    this.refreshScrollHint(this.root?.querySelector<HTMLElement>('.bzhm-tl-scroll') ?? null);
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
    const menu = createDiv();
    menu.className = 'bzhm-fmenu';
    menu.id = `bzhm-fmenu-${Math.random().toString(36).slice(2, 7)}`;
    menu.setAttribute('role', 'listbox');
    menu.setAttribute('aria-label', t('切换形态'));
    setHtml(menu, `<div class="bzhm-fmenu-h"><span class="bzhm-lbl">${t('切换形态')}</span>`
      + `<span class="bzhm-fmenu-copy" title="${escapeHtml(this.copyName)}">${escapeHtml(this.copyName)}</span>`
      + `<span class="bzhm-cnt">${shapes.length}</span>`
      + `<button type="button" class="bzhm-fmenu-x" data-menu-close aria-label="${t('关闭')}">${icon('x', 12)}</button></div>`
      + '<div class="bzhm-fmenu-list bzhm-noscroll">'
      + shapes.map(([kind, label]) => {
        const on = kind === this.hostKind;
        return `<button type="button" class="bzhm-fmi${on ? ' on' : ''}" role="option"`
          + ` aria-selected="${on}" data-menu-form="${kind}">`
          + `<span class="bzhm-fmi-ic">${icon(kind, 14)}</span>`
          + `<span class="bzhm-fmi-n">${t(label)}</span>`
          + `<span class="bzhm-fmi-c">${icon('check', 12)}</span></button>`;
      }).join('')
      + '</div>');
    this.doc.body.appendChild(menu);
    this.formMenu = menu;
    this.formMenuTrigger = trigger;
    trigger.setAttribute('aria-expanded', 'true');

    // 菜单不开就不挂 document 监听：避免多副本时一份点击跑 N 套菜单判断
    this.doc.addEventListener('click', this.onDocClick);
    this.doc.addEventListener('keydown', this.onDocKey);

    const r = trigger.getBoundingClientRect();
    const w = menu.offsetWidth;
    const h = menu.offsetHeight;
    const vw = this.doc.documentElement.clientWidth;
    const vh = this.doc.documentElement.clientHeight;
    const left = Math.min(Math.max(10, r.left), vw - w - 10);
    let top = r.top - h - 8;
    if (top < 10) top = Math.min(r.bottom + 8, vh - h - 10);
    menu.style.left = `${left}px`;
    menu.style.top = `${Math.max(10, top)}px`;

    const curBtn = menu.querySelector<HTMLElement>('.bzhm-fmi.on') || menu.querySelector<HTMLElement>('.bzhm-fmi');
    // 别让聚焦把页面滚一下：window scroll 监听会立刻把刚开的菜单关掉（移动端底栏尤其明显）
    curBtn?.focus({ preventScroll: true });
    // 菜单刚插进 DOM 时可能有一次布局滚动；监听放到下一帧，避免自己把自己关掉
    window.requestAnimationFrame(() => {
      if (this.formMenu !== menu) return;
      window.addEventListener('scroll', this.closeFormMenuHandler, { passive: true });
      window.addEventListener('resize', this.closeFormMenuHandler, { passive: true });
    });
  }

  private closeFormMenuHandler = (): void => this.closeFormMenu();

  private closeFormMenu(): void {
    if (!this.formMenu) return;
    /* 菜单挂在哪份 document 上就从哪份摘监听：面板已卸下时根元素可能先没了 */
    const doc = this.formMenu.ownerDocument || this.doc;
    this.formMenu.remove();
    this.formMenu = null;
    doc.removeEventListener('click', this.onDocClick);
    doc.removeEventListener('keydown', this.onDocKey);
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
    const active = this.doc.activeElement as HTMLElement | null;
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
      return;
    }
    if (e.key === 'Home' || e.key === 'End') {
      e.preventDefault();
      e.stopPropagation();
      items[e.key === 'Home' ? 0 : items.length - 1]?.focus();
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
