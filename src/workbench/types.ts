/* ============================================================
 * bz home · 工作台 · 共享契约
 *
 * 工作台落地到插件后的唯一类型来源：持久化配置、域数据快照、小组件定义、动作总线。
 * 组件、provider、网格视图、设置面板都只认这一份。
 * ============================================================ */

/** 六个域：读书 / 复习 / 记账 / 同步 / 首页（通用）/ BZ 工具（bz 本体） */
export type Domain = 'reader' | 'review' | 'bill' | 'sync' | 'home' | 'bz';

/** 付费域：组件要对应插件的「高级版 / 赞助人」才解锁 */
export type PaidDomain = 'reader' | 'review' | 'bill' | 'sync';

/** 域的唯一顺序表：工作台分组、全量刷新与档位判定都从这里取，新增域只改这一处 */
export const DOMAIN_ORDER: readonly Domain[] = ['reader', 'review', 'bill', 'sync', 'home', 'bz'];

/** 需要授权（高级版 / 赞助人）的域 */
export const PAID_DOMAINS: readonly PaidDomain[] = ['reader', 'review', 'bill', 'sync'];

/** 某个付费插件的授权档位：free = 基础版（组件显示带锁提示） */
export type EntitlementTier = 'free' | 'pro' | 'patron';

/**
 * 当前用户的授权态（工作台组件解锁用）：
 * - patron：任一配套插件检测到赞助人码，全部付费域组件解锁
 * - 各域 pro：该插件自己的高级版码有效
 * - free：没检测到有效的高级版 / 赞助人码 → 该域组件显示带锁提示
 */
export interface WorkbenchEntitlement {
  patron: boolean;
  reader: EntitlementTier;
  review: EntitlementTier;
  bill: EntitlementTier;
  sync: EntitlementTier;
}

/** 一份副本的三页 */
export type PageId = 'entries' | 'timeline' | 'workspace';

/**
 * 域数据源状态：
 * - ok      读到数据
 * - empty   插件在、但没有数据（空书架 / 没有卡片 / 没有账本）
 * - missing 插件未安装或未启用
 * - error   读取抛错 / 数据损坏
 */
export type SourceStatus = 'ok' | 'empty' | 'missing' | 'error';

/* ---------------- 持久化配置 ---------------- */

export interface WorkbenchItem {
  /** 实例 id，副本内唯一 */
  iid: string;
  /** 小组件定义 id（注册表里的某个组件） */
  id: string;
  /** 列宽 1–12（对齐 12 列栅格） */
  w: number;
  /** 行高 1–8 */
  h: number;
}

/** 一个组件设置项的值 */
export type WidgetSettingValue = string | number | boolean;

/** 组件设置值的集合（key 对应 WidgetSettingDef.key） */
export type WidgetSettings = Record<string, WidgetSettingValue>;

/** 某个组件上一次保存的设置（按组件 id 存放，作用于该组件的所有实例） */
export type WidgetSettingsMap = Record<string, WidgetSettings>;

/** 组件设置项的类型 */
export type WidgetSettingType = 'toggle' | 'select' | 'number' | 'text' | 'date';

export interface WidgetSettingOption {
  label: string;
  value: string;
}

/** 组件设置项定义：组件库 / 卡片菜单里的设置表单按这张表渲染 */
export interface WidgetSettingDef {
  key: string;
  label: string;
  type: WidgetSettingType;
  /** 缺省值；类型必须与 type 匹配 */
  default: WidgetSettingValue;
  /** select 的候选值 */
  options?: WidgetSettingOption[];
  /** number 的取值范围与步长 */
  min?: number;
  max?: number;
  step?: number;
  placeholder?: string;
  maxLength?: number;
}

export interface PageOrder {
  /** 可见页顺序 */
  order: PageId[];
  /** 隐藏页（不进该形态的并排） */
  hidden: PageId[];
}

/** 多栏容器：浮窗三栏 + 底栏 / 灵动岛弹层两栏 */
export type MultiFormKey = 'float' | 'bottom' | 'island';

export type SingleFormKey = 'left' | 'right' | 'edge-left' | 'edge-right';

export type TriggerKey = 'ribbon' | 'statusbar' | 'header' | 'island' | 'bottom' | 'edge-left' | 'edge-right';

export interface TriggerConfig {
  /** float = 打开浮窗首页；page = 打开单页 */
  mode: 'float' | 'page';
  page: PageId;
}

export interface WorkbenchConfig {
  /** 布局 schema 版本：旧版配置按组件默认尺寸自动迁移（见 model.WB_SCHEMA） */
  schema: number;
  items: WorkbenchItem[];
  /** 各多栏宿主的页面编排；tab（标签页 / 笔记）固定只有工作台，仅为兼容旧数据保留 */
  pages: { float: PageOrder; bottom: PageOrder; island: PageOrder; tab: PageOrder };
  single: Record<SingleFormKey, PageId>;
  triggers: Record<TriggerKey, TriggerConfig>;
  /** 组件设置（按组件 id 存；缺省 = 全用各组件声明的 default） */
  widgetSettings?: WidgetSettingsMap;
  /** 是否已选过内置方案（false = 首次进入，展示方案引导；老数据按已引导处理） */
  onboarded?: boolean;
}

/* ---------------- 域数据快照 ---------------- */

export interface ReaderBook {
  id: string;
  title: string;
  short: string;
  author: string;
  /** 0–100 */
  progress: number;
  /** 书封资源地址（bz-reader meta.coverPath 经 vault 解析）；没有封面 / 文件缺失时缺省 */
  cover?: string;
  color?: string;
  minutesToday?: number;
  lastReadAt?: number;
  /** 当前章节名（bz-reader reading.position） */
  chapter?: string;
}

export interface ReaderHighlight {
  id?: string;
  text: string;
  book: string;
  bookId?: string;
  chapter: string;
  pct: number;
  at?: number;
}

export interface ReaderBookmark {
  id?: string;
  book?: string;
  bookId?: string;
  chapter: string;
  note: string;
  pct: number;
  at?: number;
}

export interface ReaderSnap {
  status: SourceStatus;
  message?: string;
  /** 正在读的一本；书架为空时 null */
  book: ReaderBook | null;
  shelf: ReaderBook[];
  totalBooks: number;
  /** 已读完的本数（盖完成时间或进度到 99%） */
  finishedBooks: number;
  /** 累计阅读时长（分钟，全部会话有效时长） */
  totalMinutes: number;
  minutesToday: number;
  goalMin: number;
  streak: number;
  /** 字 / 分钟；未知为 0 */
  wpm: number;
  wordsToday: number;
  /** 7 个数：本周每天阅读分钟 */
  weekMinutes: number[];
  /** 28 个数：近 28 天阅读分钟 */
  heat: number[];
  highlights: ReaderHighlight[];
  bookmarks: ReaderBookmark[];
  /** bz-reader 朗读是否正在播放（听书卡状态摘要用） */
  ttsSpeaking?: boolean;
  /** 正在朗读的书名 / 章节（ttsState 对齐当前书） */
  ttsBookTitle?: string;
  ttsChapter?: string;
}

export interface ReviewDeck {
  id: string;
  name: string;
  due: number;
  total: number;
  retention?: number;
  color?: string;
}

export interface ReviewFlashCard {
  id: string;
  q: string;
  a: string;
  deck: string;
  /** 当前可评级（未完成、未暂停、今天到期或已逾期）；false = 未到期不可评 */
  due?: boolean;
}

export interface ReviewClozeCard {
  id: string;
  before: string;
  answer: string;
  after: string;
  hint: string;
  /** 当前可评级（未完成、未暂停、今天到期或已逾期） */
  due?: boolean;
}

export interface ReviewQuizCard {
  id: string;
  q: string;
  options: string[];
  answer: number;
  explain: string;
}

export interface ReviewSnap {
  status: SourceStatus;
  message?: string;
  due: number;
  overdue: number;
  todayNew: number;
  tomorrow: number;
  future: number;
  streak: number;
  /** 0–1 */
  retention: number;
  reviewedToday: number;
  decks: ReviewDeck[];
  /** 7 个数：本周每天复习量 */
  week: number[];
  /** 未来 14 天到期预测（[0] = 今天，含逾期与今日到期）；未知给空数组 */
  forecast: number[];
  /** 28 个数：近 28 天复习量 */
  heat: number[];
  flash: ReviewFlashCard[];
  cloze: ReviewClozeCard[];
  quiz: ReviewQuizCard[];
  rated: { again: number; hard: number; good: number; easy: number };
}

export interface BillCategory {
  /** bz-bill 的分类 id（配色按它固定，不随每月排名换色） */
  id?: string;
  name: string;
  value: number;
  color?: string;
}

/** bz-bill 里可选的分类（内置 + 自定义；hidden 的已剔除） */
export interface BillCatOption {
  id: string;
  name: string;
  /** 二级分类的父级 id；一级缺省 */
  parentId?: string;
  /** expense / income / transfer */
  kind: string;
  /** 本月该分类净支出（元；没花过为 0，只用于排序） */
  monthValue?: number;
}

/** 分类月预算进度（bz-bill budgets.jsonl 里带 categoryId 的记录） */
export interface BillBudgetProgress {
  categoryId: string;
  name: string;
  limit: number;
  spent: number;
}

export interface BillTrendPoint {
  m: string;
  v: number;
  /** 当月支出笔数 */
  count?: number;
}

export interface BillMerchant {
  name: string;
  v: number;
  /** 本月笔数 */
  count?: number;
  /** 占本月支出比例 0–1 */
  share?: number;
}

export interface BillTxn {
  id: string;
  merchant: string;
  cat: string;
  /** 支出为负、收入为正 */
  amount: number;
  time: string;
  at?: number;
  /** 一级分类 id（图标 / 色点按它固定） */
  catId?: string;
  /** YYYY-MM-DD */
  date?: string;
  note?: string;
}

export interface BillPendingItem {
  id: string;
  merchant: string;
  amount: number;
  guess: string;
}

export interface BillSnap {
  status: SourceStatus;
  message?: string;
  month: string;
  monthExpense: number;
  monthIncome: number;
  lastMonthExpense: number;
  /** 总预算：bz-bill 只有分类预算，只有 budgets.jsonl 里 categoryId 为空的记录才算（通常为 0） */
  budget: number;
  todaySpent: number;
  /** 当月已过天数（含今天）；推算日均 / 月底落点用 */
  elapsedDays: number;
  /** 当月总天数 */
  totalDays: number;
  pendingReview: number;
  needJudge: number;
  inboxCount: number;
  refunds: number;
  categories: BillCategory[];
  trend: BillTrendPoint[];
  merchants: BillMerchant[];
  recent: BillTxn[];
  pending: BillPendingItem[];
  /** 可选分类（记一笔 / 分类选择用）：内置 + 自定义，不含停用项 */
  catOptions?: BillCatOption[];
  /** bz-bill 设置里启用的付款方式 */
  payMethods?: string[];
  /** 上次用的付款方式（在启用列表里才给） */
  defaultPayMethod?: string;
  /** 近期商户（按出现频次倒序，最多 12 个） */
  recentMerchants?: string[];
  /** 分类月预算进度（本月优先，否则每月通用；一级预算含二级支出） */
  budgets?: BillBudgetProgress[];
  /** 上月 1 日到今天同号的累计支出（环比用，避免拿整月比月中） */
  lastMonthSamePeriod?: number;
  /** 今天已记支出笔数 */
  todayCount?: number;
  /** 今天最大一笔支出 */
  todayTop?: { merchant: string; amount: number } | null;
  /** 昨天支出（今日对比用） */
  yesterdaySpent?: number;
  /** 本月收入构成（按收入分类聚合） */
  incomeCats?: BillCategory[];
  /** 上次导入批次摘要（last-import.json） */
  lastImport?: { rows: number; batches: number } | null;
}

/** bz-sync 最近一条同步记录（脱敏：不含文件名 / 设备名） */
export interface SyncRecord {
  /** 完成时间戳（毫秒）；未知为 0 */
  at: number;
  /** 本次是否成功 */
  ok: boolean;
  /** 同步文件数 */
  files: number;
  /** 同步字节数（未知缺省 0） */
  bytes?: number;
}

/** bz-sync 数据占用（版本 / 备份份数与字节） */
export interface SyncStorage {
  bytes: number;
  versions: number;
  backups: number;
}

/** bz-sync 快照（工作台只读；形状对齐契约第 5 节，不编造字段） */
export interface SyncSnap {
  status: SourceStatus;
  message?: string;
  loadedAt: number;
  /** 是否暂停同步 */
  paused: boolean;
  /** 是否正在同步 */
  syncing: boolean;
  /** 本机是否在线（对端可达） */
  online: boolean;
  /** 上次成功同步时间戳；无记录为 null */
  lastSyncAt: number | null;
  devices: { total: number; online: number; names?: string[] };
  conflicts: { count: number };
  /** 同步中进度（done/total）；非同步中缺省 */
  progress?: { done: number; total: number };
  /** 最近同步记录（≤5，脱敏） */
  recent: SyncRecord[];
  storage: SyncStorage;
  license: { tier: 'free' | 'pro' | 'patron'; status: string };
}

export interface HomeTodo {
  id: string;
  text: string;
  done: boolean;
  /** 截止日期（来自 bz 备忘录 due；空 = 无截止） */
  due?: string;
  /** 已逾期（来自 bz 备忘录；false 或缺省 = 未逾期） */
  overdue?: boolean;
}

export interface HomeAgendaItem {
  time: string;
  domain: Domain;
  text: string;
}

/** bz-reader 朗读实时视图（工作台听书卡轮询 readerApi） */
export interface ReaderTtsView {
  speaking: boolean;
  rate: number;
  /** 正在朗读的书 id（bz-reader ttsState.bookId） */
  bookId?: string;
  /** 正在朗读的章节名（bz-reader ttsState.chapterTitle） */
  chapterTitle?: string;
}

/** bz 番茄钟实时视图（工作台番茄钟卡每秒读 bzApi.snapshot()，与 bz 本体同一计时器） */
export interface PomodoroLiveView {
  phase: 'idle' | 'focus' | 'short-break' | 'long-break';
  paused: boolean;
  /** 当前阶段剩余秒 */
  left: number;
  /** 当前阶段整段秒数 */
  total: number;
  todayCount: number;
  cycleFocusCount: number;
  workMin: number;
  shortBreakMin: number;
  longBreakMin: number;
  task: string;
}

export interface HomeSnap {
  status: SourceStatus;
  message?: string;
  todos: HomeTodo[];
  note: string;
  pomodoro: {
    total: number;
    left: number;
    running: boolean;
    done: number;
    /** 来自 bz 番茄钟实时接口（true）还是旧版只读回落（false） */
    linked?: boolean;
    phase?: 'idle' | 'focus' | 'short-break' | 'long-break';
    paused?: boolean;
    todayCount?: number;
    cycleFocusCount?: number;
    workMin?: number;
    shortBreakMin?: number;
    longBreakMin?: number;
    task?: string;
  };
  /** 待办是否已接入 bz 备忘录（false = bz 未启用或版本过旧） */
  memoLinked?: boolean;
  countdown: {
    label: string;
    date: string;
    days: number;
    overdue?: boolean;
    targets?: Array<{ label: string; date: string; days: number; overdue: boolean }>;
  };
  quick: Array<{ key: string; name: string; domain: Domain }>;
  overview: { minutes: number; due: number; spent: number; focus: number };
  today: HomeAgendaItem[];
  /** 今天是否写过日记 / 字数 */
  diary: { written: boolean; words: number };
}

export interface BzMemoEntry {
  id: string;
  title: string;
  scene: string;
  priority: string;
  /** YYYY-MM-DD 或空 */
  due: string;
  created: string;
  overdue: boolean;
}

export interface BzDiaryDay {
  /** YYYY-MM-DD */
  date: string;
  words: number;
  title: string;
}

export interface BzFavoriteItem {
  title: string;
  type: string;
  url: string;
  created: string;
}

export interface BzClipRead {
  title: string;
  at: string;
}

export interface BzBelongingItem {
  name: string;
  category: string;
  price: number;
  date: string;
}

export interface BzBelongingCategory {
  name: string;
  count: number;
  value: number;
}

export interface BzCinemaItem {
  name: string;
  /** want / doing / done */
  group: string;
  stars: number;
  at: string;
}

export interface BzKnowledgeItem {
  title: string;
  uploader: string;
  status: string;
  created: string;
}

/** bz 本体（主插件）快照：备忘录 / 日记本 / 收藏本 / 剪藏本 / 归物本 / 影院 / 知识盒 */
export interface BzSnap {
  status: SourceStatus;
  message?: string;
  memo: {
    open: number;
    total: number;
    overdue: number;
    dueToday: number;
    doneToday: number;
    items: BzMemoEntry[];
  };
  diary: {
    written: boolean;
    words: number;
    streak: number;
    /** 近 7 天（旧 → 新） */
    days: BzDiaryDay[];
  };
  favorites: {
    total: number;
    pinned: number;
    recent: BzFavoriteItem[];
  };
  clipbook: {
    readThisWeek: number;
    readTotal: number;
    secondsTotal: number;
    recent: BzClipRead[];
  };
  belongings: {
    total: number;
    value: number;
    recent: BzBelongingItem[];
    categories: BzBelongingCategory[];
  };
  cinema: {
    want: number;
    doing: number;
    done: number;
    recent: BzCinemaItem[];
  };
  knowledge: {
    pending: number;
    done: number;
    total: number;
    recent: BzKnowledgeItem[];
  };
}

export interface WorkbenchData {
  reader: ReaderSnap;
  review: ReviewSnap;
  bill: BillSnap;
  sync: SyncSnap;
  home: HomeSnap;
  bz: BzSnap;
  loadedAt: number;
}

/* ---------------- 动作总线 ---------------- */

export interface ActionResult {
  ok: boolean;
  message?: string;
  /** 域插件通用 invoke 返回的数据（新工作台组件可自由读取，不改变现有动作） */
  data?: unknown;
}

/**
 * 小组件能调用的全部外部能力。动作字符串由各域 provider 与组件约定：
 * reader: open-book | prev-chapter | next-chapter | search | copy | tts-toggle | ai-explain | ...
 * review: start-session | rate | next-flash | answer-cloze | submit-cloze | answer-quiz | add-card | ...
 * bill: add-txn | confirm-pending | ignore-pending | import | ...
 * sync: open-center | sync-now | pause | resume | open-conflicts | open-versions |
 *        open-settings | open-patrons | open-changelog | backup-now | resolve-conflict | ...
 * home:  toggle-todo | add-todo | save-note | pomodoro-start | pomodoro-pause | pomodoro-reset | launch | ...
 */
export interface WorkbenchServices {
  act(domain: Domain, action: string, payload?: Record<string, unknown>): Promise<ActionResult>;
  openEntry(entryId: string): void;
  toast(message: string): void;
  /** 写一条 L2 动作到时间线 */
  log(domain: Domain, text: string): void;
  /** 重新读取四域数据并刷新所有工作台卡片 */
  refresh(): Promise<void>;
  openUrl?(url: string): void;
  /** 读 bz 番茄钟实时快照（秒级轮询用）；bz 未启用或版本过旧返回 null */
  pomodoroLive?(): PomodoroLiveView | null;
  /** 读 bz-reader 朗读实时状态（是否在播 + 当前语速）；bz-reader 未启用或版本过旧返回 null */
  readerTts?(): ReaderTtsView | null;
}

/* ---------------- 小组件定义 ---------------- */

export interface WidgetContext {
  /** 卡片正文容器（已带 .bzhm-wb-bd）；组件往里放内容 */
  el: HTMLElement;
  /** 卡片根（.bzhm-wb[data-id]） */
  card: HTMLElement;
  item: WorkbenchItem;
  def: WorkbenchWidgetDef;
  data: WorkbenchData;
  svc: WorkbenchServices;
  esc(s: unknown): string;
  /** 定时器：销毁时自动清掉 */
  interval(fn: () => void, ms: number): void;
  /** 组件自己挂的监听器清理 */
  onCleanup(fn: () => void): void;
  /** 让这张卡重挂载（局部刷新，不重画整格） */
  rerender(): void;
  /** 本组件当前生效的设置（声明里的 default 与用户保存值合并后的结果） */
  settings: WidgetSettings;
  /** 配套插件落位状态（home 自带但联动 bz 的组件用来区分未安装 / 未启用） */
  companionStatus?(domain: Domain): 'ok' | 'disabled' | 'missing' | 'soon';
}

/** 卡头右侧的状态摘要：扫一眼卡头就知道这块现在最要紧的一件事 */
export type WidgetStatusTone = 'ok' | 'warn' | 'muted';

export interface WidgetStatus {
  text: string;
  tone?: WidgetStatusTone;
}

export type WidgetStatusFn = (data: WorkbenchData, settings?: WidgetSettings) => WidgetStatus | string | null | undefined;

export interface WorkbenchWidgetDef {
  id: string;
  domain: Domain;
  name: string;
  desc: string;
  /** 默认尺寸（12 列栅格下的列宽、行数） */
  w: number;
  h: number;
  minW: number;
  minH: number;
  /**
   * 需要哪个付费插件的高级版 / 赞助人授权。
   * 免费用户（未检测到高级版码或赞助人码）看到带锁提示，不渲染组件内容。
   */
  requires?: PaidDomain;
  /** 可调设置项；没有就不进设置入口（不是所有组件都需要） */
  settings?: WidgetSettingDef[];
  /** 卡头右侧一句话状态摘要（缺省用 status.ts 里的按 id 映射） */
  status?: WidgetStatusFn;
  mount(ctx: WidgetContext): void;
}

/* ---------------- provider ---------------- */

export interface ProviderDeps {
  app: unknown;
  /** 把文本写进剪贴板（Obsidian 环境与测试桩各自实现） */
  copyText?(text: string): Promise<void> | void;
  /** 执行命令（打开域主界面等） */
  runCommand?(id: string): boolean;
  /** 当前时间戳（测试可注入） */
  now?(): number;
}

export interface DomainProvider<Snap, Actions extends string = string> {
  domain: Domain;
  load(deps: ProviderDeps): Promise<Snap>;
  act(deps: ProviderDeps, action: Actions, payload?: Record<string, unknown>): Promise<ActionResult>;
}