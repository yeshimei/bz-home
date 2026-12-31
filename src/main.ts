/**
 * bz home — 通用入口 + 可停靠外壳。
 *
 * 本身不渲染任何域的内容：入口来自「内置的三个配套插件」+
 * 「自动发现 bz 系列的已登记主入口」+「手动添加命令/笔记/文件/链接/脚本」+
 * 「其他插件通过 window.bzHome.register 主动注册」。
 *
 * 每个「副本」是一套独立的 Panel + HostManager + view type：
 * 多份面板可以同时停在浮窗 / 侧栏 / 标签页 / 底栏 / 灵动岛……，
 * 每份副本各自隐藏不同的入口。
 */
import { Notice, Platform, Plugin, TFile } from 'obsidian';
import {
  BRIDGE_KEY,
  EntryRegistry,
  type BzHomeBridge,
  type BzHomeEntry,
  type EntryTarget,
  type EntryTargetKind,
  type IconLink,
  isBzMainEntry,
  isEntryTargetKind,
  normalizeIconLink,
} from './registry';
import { Panel, type BadgeKind, type HeadStyle, type PanelNotice, type PanelRecent, type PanelTimelineItem, type QuickKind } from './panel';
import { HostManager, KIND_NAME, type HostKind } from './host/host';
import { HomeView, homeViewType } from './host/view';
import { PaperOverlay } from './paper-overlays';
import { closeChangelogModal } from './changelog-modal';
import { SurfaceHost } from './surface/host';
import type { IslandIdleSummary, IslandStyle } from './surface/view';
import type {
  BzSurfaceHostApi,
  SettingsValue,
  SurfaceActionResult,
  SurfaceCard,
} from './surface/protocol';
import { RESERVED_PROVIDER_IDS } from './surface/protocol';
import { TimelineStore } from './timeline/store';
import { WorkbenchService } from './workbench/service';
import { hydrateHomeMem, normalizeHomePersist, snapshotHomeMem } from './workbench/provider-home';
import type { HomePersist } from './workbench/provider-home';
import { cloneWorkbench, freshWorkbench, normalizeWorkbench } from './workbench/model';
import { DOMAIN_LABEL, KNOWN_WIDGET_IDS } from './workbench/registry';
import type { PageId, WorkbenchConfig, Domain, TriggerKey } from './workbench/types';
import type { WorkbenchBridge } from './workbench/view';
import {
  BZ_PLUGIN,
  COMPANIONS,
  COMPANION_COLOR,
  companionOf,
  enableCompanion,
  isCompanionHealthy,
  readCompanionState,
  type CompanionState,
  type CompanionSpec,
} from './companions';
import { CompanionInstallModal } from './install-modal';
import { ActivationGate, isActivationRecord, sealActivationRecord, type ActivationRecord } from './activation';
import { initLocale, isLangPref, locale, onLocaleChange, t, type LangPref } from './i18n';
import { hasRelease } from './releases';
import { showAnnouncement } from './announcement';
import {
  REPO_URL,
  RELEASES_URL,
  ensureLatestVersion,
  fetchLatestVersion,
  hasUpdate,
  ignoreVersion,
  markNotified,
  readUpdateState,
  shouldCheck,
  shouldNotify,
  writeUpdateState,
} from './data/plugin-update';
import { openPluginMarket } from './plugin-market';
import {
  currentBzrData,
  onBzrDataChange,
  refreshBzrData,
  resolveAnnouncement,
  type AnnouncementAction,
  type AnnouncementTier,
} from './data/bzr-data';
import {
  isAnnouncementSeen,
  readAnnouncementSeenIds,
  recordAnnouncementSeen,
  type AnnouncementSeenAdapter,
} from './data/announcement-seen';
import { loadEntitlement } from './workbench/entitlement';
import { currentPatrons, onPatronsChange, refreshPatrons } from './data/patrons';
import { probeSources } from './data/remote-source';
import { HomeSettingsTab } from './settings-tab';
import { COMPANION_ORDER, KNOWN_ENTRIES, knownOf } from './known';
import {
  TARGET_COLOR,
  TARGET_ICON,
  badgeOfTarget,
  descFromLink,
  isMachineLinkName,
  isSafeExternalUrl,
  isUrlText,
  linkInfoOf,
  nameFromLink,
  nameFromPath,
  targetOf,
} from './targets';
import { VaultIndex } from './vault-index';
import { FileSuggestModal } from './add-entry-modal';
import { ConfirmModal } from './confirm-modal';

export interface CopyData {
  id: string;
  name: string;
  kind?: string;
  float?: { x: number; y: number } | null;
  floatSize?: { w: number; h: number } | null;
  /** 副本自己的图标与强调色；缺省时跟形态走 */
  icon?: string;
  color?: string;
  /** 这份副本的两栏比例（0.2–0.8）；缺省时沿用旧的全局值 */
  split?: number;
  /** 最近一次打开这份副本的时间 */
  lastOpenedAt?: number;
  /** 浮窗上次是不是开着：关闭只收起它，不让它下次启动自己回来 */
  open?: boolean;
  /** 这份副本不显示的入口 id */
  hidden?: string[];
  /** 首次拖动引导：已经停靠过（永久收起提示） */
  gripHintDone?: boolean;
  /** 首次拖动引导：打开过几次（前 3 次常显 grip） */
  gripOpens?: number;
  /** 页眉图标在 view-actions 里的位置（拖拽排序后记住） */
  headerIndex?: number;
  /** 状态栏入口在 .status-bar 里的位置 */
  statusIndex?: number;
  /** 图标区入口在左侧 ribbon 里的位置 */
  ribbonIndex?: number;
  /** 这枚图标已固定：不被拖拽换形态，留在当前图标区 */
  pinned?: boolean;
  /** 图标区 / 状态栏 / 页眉图标这枚图标的自定义链接；缺省 = 打开入口面板 */
  iconLink?: IconLink;
  /** 这份副本的工作台配置（组件清单、页面编排、单页、入口行为） */
  workbench?: WorkbenchConfig;
  /** 首页组件状态：待办 / 速记 / 倒计时 / 番茄钟（跨重启保留） */
  home?: HomePersist;
}

export interface StoredEntry {
  id: string;
  name: string;
  icon?: string;
  color?: string;
  desc?: string;
  /** 副标题明确留空：面板与设置行都不再显示自动回退的路径 / 链接 */
  hideDesc?: boolean;
  target: EntryTarget;
}

interface DuplicateEntryGroup {
  keep: StoredEntry;
  dropped: StoredEntry[];
}

/**
 * 空闲小组件的三张域卡：与 bz home 内置入口一一对应。
 * 名字在渲染时过 t()，这里只存中文键与 B1 域色。
 */
const ISLAND_IDLE_DOMAINS: ReadonlyArray<{ key: string; name: string; icon: string; color: string }> = [
  { key: 'bz-reader', name: '阅读', icon: 'book-open', color: '#C9A46B' },
  { key: 'bz-review', name: '复习', icon: 'list-checks', color: '#9B87E8' },
  { key: 'bz-bill', name: '记账', icon: 'wallet', color: '#86A77A' },
];

export interface PluginData {
  copies?: CopyData[];
  /** 主面板：命令面板与 bz 首页固定打开这一份；缺省 / 失效时回退第一份 */
  mainId?: string;
  active?: string;
  custom?: StoredEntry[];
  confirmScripts?: boolean;
  /** 默认形态：浮窗 / 底栏 / 上次；只影响之后打开的面板 */
  defaultForm?: 'float' | 'bottom' | 'last';
  /** 缩略形态是否悬停短暂展开 */
  hoverExpand?: boolean;
  /** 重启后是否回到上次的落点与尺寸 */
  restoreFloat?: boolean;
  /** 是否记录 L2 动作到时间线 */
  recordTimeline?: boolean;
  /** 时间线保留范围（天） */
  timelineDays?: 7 | 30 | 90;
  /** 最近打开过的入口：跨副本、按时间倒序，最多留 16 条 */
  recent?: Array<{ id: string; at: number }>;
  /** 用户在设置页拖过之后的全局面板入口顺序（id 列表；未列到的按原 order 排在后面） */
  entryOrder?: string[];
  /** 动效档位：完整 / 轻 / 关；另受系统「减少动效」影响 */
  motion?: 'full' | 'lite' | 'off';
  /** 首次打开浮窗的尺寸预设 */
  sizePreset?: '840' | '720' | 'last';
  /** 辅助字号密度：标准 / 舒适 */
  density?: 'normal' | 'comfort';
  /** 面板头行：日期牌（默认）/ 无头（并进入口标题行）/ 周历（按天筛时间线） */
  headStyle?: HeadStyle;
  /** 用户点「清空记录」的时间：早于它的行为流不再显示，之后的新动作照常出现 */
  behaviorClearedAt?: number;
  /** 界面语言：auto 跟随 Obsidian / zh / en */
  lang?: LangPref;
  /** 已经看过更新日志的版本；用来决定升级后首开要不要展示 */
  changelogSeen?: string;
  /** 已经弹过的公告 id：同一条只弹一次 */
  announcementSeen?: string;
  /** 内测激活记录：本机验签通过的码；没有这条 = 未激活 */
  activation?: ActivationRecord;
  /** 激活后是否让 bz 的首页路由直接打开 bz home（缺省 = 是） */
  takeover?: boolean;
  /** 旧版单面板字段，仅用于迁移 */
  kind?: string;
  float?: { x: number; y: number } | null;
  floatSize?: { w: number; h: number } | null;
  hidden?: string[];
  /** 灵动岛：允许状态卡上岛（关掉只留时钟脸） */
  islandEnabled?: boolean;
  /** 灵动岛外观：色彩胶囊（B1）/ 纸感 / 极简 */
  islandStyle?: IslandStyle;
  /** 卡自动收起的等待秒数；0 = 不自动收 */
  islandDwell?: number;
  /** 隐私模式：窗口失焦时把正文收起来 */
  islandPrivacy?: boolean;
  /**
   * provider 授权结果。自家域（bz-*）缺省允许、第三方缺省待授权；
   * 这里只存用户显式改过的值，细化设置由插件自己保存。
   */
  islandProviders?: Record<string, boolean>;
}

export interface CopyRuntime {
  data: CopyData;
  panel: Panel;
  host: HostManager;
  paper: PaperOverlay;
  wbService: WorkbenchService;
  wbBridge: WorkbenchBridge;
}

/** 副本布局导出：只含布局与外观，不含入口内容、激活、语言等全局设置 */
export interface CopyLayoutItem {
  name: string;
  kind: string;
  float?: { x: number; y: number } | null;
  floatSize?: { w: number; h: number } | null;
  hidden?: string[];
  icon?: string;
  color?: string;
  split?: number;
}

export interface CopyLayoutFile {
  app: 'bz home';
  kind: 'copies';
  version: 1;
  exportedAt: string;
  mainName: string;
  copies: CopyLayoutItem[];
}

/** 内置插件入口等的命令注册上限：刚启用时 commands 表要等 onload 跑完 */
const COMMAND_WAIT_MS = 12000;
/** 手动入口排在内置域之后、自动发现命令之前 */
const CUSTOM_ORDER = 400;
/** 这些书文件不走 Obsidian 的默认打开方式，交给 bz Reader */
const READER_EXTENSIONS = new Set(['epub', 'mobi', 'azw3', 'fb2', 'cbz']);

/**
 * bz Reader 在运行期挂出来的最小接口。
 *
 * `readerApi` 只承诺复习相关能力，没有开书；这里用插件实例上的
 * `repo.byPath` 与 public 的 `openBook`。`addPathsToShelf` 是内部方法，
 * 仅用于把刚拖进库、还没进书架的新书登记一次，拿不到就按未收录处理。
 */
interface BzReaderPluginLike {
  repo?: { byPath?: (path: string) => unknown };
  openBook?: (book: unknown) => Promise<void> | void;
  addPathsToShelf?: (paths: string[]) => Promise<void>;
}

export default class BzHomePlugin extends Plugin {
  registry = new EntryRegistry();
  /** BSP v1：第三方状态卡的总线；岛只是它的第一个表面 */
  surface: SurfaceHost;
  copies = new Map<string, CopyRuntime>();
  activeId = 'main';
  private data: PluginData = {};
  private companionStates = new Map<string, CompanionState>();
  /** bz 本体的落位状态：16 条内置域入口共用这一份 */
  private bzState: CompanionState | null = null;
  /** 正在走「启用并打开」的入口 id：入口行显示「启用中…」并防连点 */
  private enabling = new Set<string>();
  private companionRefreshAt = 0;
  private saveTimer: number | null = null;
  /** 启动后延迟跑的几个一次性动作：卸载时要一起撤掉 */
  private bootTimers: number[] = [];
  /** 公告：同一会话只检查一次（用户打开浮窗 / 设置层时触发，不在 onload 定时弹） */
  private announcementChecked = false;
  /** 卸载标记：布局就绪等外部回调可能在卸载后才到 */
  private unloaded = false;
  /** 内测激活卡：未激活时只开它，激活后置空 */
  private activationGate: ActivationGate | null = null;
  /** 时间线：与 bz 内容首页同源的动态采集（各域数据现算，后台按域汇入） */
  private timeline: TimelineStore | null = null;
  /** 工作台动作日志（时间线 store 无公开写入口，先落内存，汇入面板时间线） */
  private wbActions = new Map<string, PanelTimelineItem[]>();
  /** 点过入口后稍等域数据落盘，再补一轮 */
  private timelineRefreshTimer: number | null = null;
  /** 库内 md 变动后的合并重算（只在面板可见时跑） */
  private timelineInvalidateTimer: number | null = null;
  private motionQuery: MediaQueryList | null = null;
  /** 启动只跑一次 */
  private started = false;
  /** 更新检查的会话状态：结果来自 localStorage，检查中只在本会话里 */
  private updateChecking = false;
  private updateCheckedAt = 0;
  private updateLatest = '';
  private updateFailed = false;
  /** 已注册的命令 id：切语言时先撤再注册，命令名跟着界面语言走 */
  private commandIds: string[] = [];
  /** 库内文件索引：首次打开添加页时构建，库变更后置脏重建 */
  vaultIndex: VaultIndex;

  private onMotionChange = (): void => this.applyBodyAttrs();

  async onload(): Promise<void> {
    const raw = ((await this.loadData().catch(() => null)) as PluginData | null) ?? {};
    // 先定格语言再规范化数据：默认名字 / 默认提示都按用户当前语言落
    initLocale(isLangPref(raw.lang) ? raw.lang : 'auto');
    this.data = this.normalizeData(raw);
    this.register(() => onLocaleChange(() => this.onLocaleChanged()));
    this.addSettingTab(new HomeSettingsTab(this.app, this));
    // 更新状态是会话级缓存，设置页与提示条都读这一份
    const update = readUpdateState();
    this.updateLatest = update.latest;
    this.updateCheckedAt = update.checkedAt;
    this.timeline = new TimelineStore(this.app, {
      days: () => this.timelineDays,
      clearedAt: () => this.data.behaviorClearedAt || 0,
      onChange: () => this.onTimelineChange(),
    });
    /* 状态卡总线先于任何宿主起来：restore() 可能马上把某份副本停成岛 */
    this.surface = new SurfaceHost({
      app: this.app,
      settings: {
        enabled: () => this.islandEnabled,
        style: () => this.islandStyle,
        dwellMs: () => this.islandDwellMs,
        privacy: () => this.islandPrivacy,
        isProviderAllowed: (id) => this.isProviderAllowed(id),
        setProviderAllowed: (id, allowed) => this.setProviderAllowed(id, allowed),
      },
      onEffect: (kind) => {
        for (const rt of this.copies.values()) rt.host.applySurfaceEffect(kind);
      },
    });
    this.surface.install();
    this.register(() => this.surface.destroy());
    this.applyBodyAttrs();
    // 系统「减少动效」开关变化时刷新 body 档位（effectiveMotion 会按 reduce 落到 off）
    if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
      this.motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
      this.motionQuery.addEventListener('change', this.onMotionChange);
    }

    // 上一次启用/热重载可能留下没收回的浮层（插件被禁用时视图还在、dispose 没轮到）：
    // 先把自己家的残留 DOM 收干净，否则会出现两份面板叠在一起
    this.scrubStaleDom();

    // 内测版：没有激活记录时不注册入口 / 视图，只留一条和正式版同名的「打开入口面板」。
    // 用户（或 bz 的首页入口）照常调这条命令，看到的才是激活卡；不在布局就绪时自动弹，
    // 避免把 Obsidian 整个挡住。
    if (!this.activationInfo()) {
      this.activationGate = new ActivationGate({
        hasBz: this.bzPresent(),
        takeover: this.data.takeover !== false,
        onActivated: (record, takeover) => {
          /* 只存占位 + 本库名：原文留在 data.json 会跟着同步 / 备份外泄 */
          this.data.activation = sealActivationRecord(record, this.vaultKey());
          if (this.bzPresent()) this.data.takeover = takeover;
          this.flushData();
          this.activationGate = null;
          // 让位给 startup() 注册的正式 open 命令，名字相同、行为换成真面板。
          // 与 reregisterCommands 同一条内部通道：Plugin 没有公开的 removeCommand
          const commands = (this.app as unknown as { commands?: { removeCommand?: (id: string) => void } }).commands;
          commands?.removeCommand?.(`${this.manifest.id}:open`);
          void this.startup().then(() => {
            // 激活完成先给用户看到面板：首次启动的浮窗已经由 restore() 挂出，
            // 这里用 reveal 确保它留在屏幕上，不能再走 open() 的「已显示就收起」。
            this.activeRuntime()?.host.reveal();
          });
        },
      });
      this.addCommand({
        id: 'open',
        name: t('打开入口面板'),
        callback: () => this.activationGate?.show(),
      });
      return;
    }

    await this.startup();
  }

  /** 正常启动：只跑一次 */
  private async startup(): Promise<void> {
    if (this.started) return;
    this.started = true;

    this.registerCompanions();
    this.registerBzDomains();
    this.registry.discover(this.app, new Set(COMPANIONS.map((spec) => spec.command)));
    this.loadCustomEntries();

    this.vaultIndex = new VaultIndex(this.app);
    // 库内增 / 删 / 改名后置脏：下次搜索或取路径时重建，不在事件里同步扫盘
    const onVaultChanged = (): void => {
      this.vaultIndex.invalidate();
      this.invalidateTimeline();
    };
    // 删除 / 改名会改变入口指针的有效性：索引置脏之外还要重画，失效标记不能等下次渲染
    const onVaultStructureChanged = (): void => {
      onVaultChanged();
      this.refreshEntries();
    };
    this.registerEvent(this.app.vault.on('create', onVaultChanged));
    this.registerEvent(this.app.vault.on('modify', onVaultChanged));
    this.registerEvent(this.app.vault.on('delete', onVaultStructureChanged));
    this.registerEvent(this.app.vault.on('rename', onVaultStructureChanged));

    for (const copy of this.data.copies || []) this.createRuntime(copy);
    const [firstCopy] = this.copies.keys();
    this.activeId = this.data.active && this.copies.has(this.data.active)
      ? this.data.active
      : (firstCopy || 'main');

    // 布局就绪后再扫一次：别的插件可能比本插件晚 onload，那时命令表还没铺满
    this.app.workspace.onLayoutReady(() => {
      if (this.unloaded) return;
      this.registry.discover(this.app, new Set(COMPANIONS.map((spec) => spec.command)));
      this.renderAll();
      this.warmTimeline();
    });

    this.registerCommands();
    this.registerEvent(this.app.workspace.on('active-leaf-change', () => {
      for (const rt of this.copies.values()) rt.host.onActiveLeafChange();
    }));
    this.registerEvent(this.app.workspace.on('file-menu', (menu, file) => {
      if (!(file instanceof TFile)) return;
      menu.addItem((item) => item
        .setTitle(t('添加到 bz home'))
        .setIcon('layout-grid')
        .onClick(() => this.activeRuntime()?.paper.openAddForPath(file.path)));
    }));

    this.installBridge();

    for (const rt of this.copies.values()) await rt.host.restore();
    void this.refreshCompanions();
    this.bootstrapOnline();
  }

  /* ---------------- 在线数据 / 更新 / 公告 ---------------- */

  /** 布局就绪后的后台动作：三条源探活、拉在线数据与名单、查版本、首开日志、公告 */
  private bootstrapOnline(): void {
    void probeSources();
    void refreshBzrData();
    void refreshPatrons();
    const refreshAboutPages = (): void => this.refreshAboutPages();
    this.register(onBzrDataChange(() => {
      refreshAboutPages();
    }));
    this.register(onPatronsChange(() => refreshAboutPages()));
    /* 延迟动作统一登记：卸载时能撤，回调里也要认 unloaded */
    const boot = (fn: () => void, ms: number): void => {
      this.bootTimers.push(window.setTimeout(() => {
        if (this.unloaded) return;
        fn();
      }, ms));
    };
    boot(() => void this.refreshUpdateCheck().catch(() => {
      this.updateFailed = true;
      this.renderAll();
      this.refreshAboutPages();
    }), 1500);
    boot(() => this.maybeShowChangelog(), 700);
  }

  /** 查一次线上版本；force 用于设置页「立即检查」 */
  async checkForUpdates(force = false): Promise<void> {
    if (this.updateChecking) return;
    const current = this.manifest.version;
    if (!force) {
      const state = readUpdateState();
      if (!shouldCheck(state, Date.now())) return;
    }
    this.updateChecking = true;
    this.renderAll();
    this.refreshAboutPages();
    try {
      if (force) {
        /* 手点：绕过节流直接打三源；失败要说出来 */
        const latest = await fetchLatestVersion();
        if (latest) {
          const state = readUpdateState();
          const checkedAt = Date.now();
          writeUpdateState({ ...state, latest, checkedAt });
          this.updateLatest = latest;
          this.updateCheckedAt = checkedAt;
          this.updateFailed = false;
          if (hasUpdate(current, latest) && shouldNotify(readUpdateState(), latest)) markNotified(latest);
        } else {
          this.updateFailed = true;
        }
      } else {
        /* 后台：ensureLatestVersion 只在这 24 小时内成功拉过时返回缓存。
           它拿不到新内容时会回退旧 latest，不能把那次当成「刚查成功」，
           否则一次离线就会被记成 checkedAt=now，白白推迟 24 小时。 */
        const before = readUpdateState();
        const latest = await ensureLatestVersion();
        const after = readUpdateState();
        if (latest && after.checkedAt !== before.checkedAt) {
          this.updateLatest = latest;
          this.updateCheckedAt = after.checkedAt;
          this.updateFailed = false;
          if (hasUpdate(current, latest) && shouldNotify(after, latest)) markNotified(latest);
        }
      }
    } finally {
      this.updateChecking = false;
      this.renderAll();
      this.refreshAboutPages();
    }
  }

  /** 更新检查有结果时，正在看的「关于」页也要从「检查中」变成结果 */
  private refreshAboutPages(): void {
    for (const rt of this.copies.values()) rt.paper.refreshAbout();
  }

  private refreshUpdateCheck(): Promise<void> {
    return this.checkForUpdates(false);
  }

  /** 面板提示条与设置页共用的更新状态 */
  updateInfo(): { latest: string; checking: boolean; checkedAt: number; failed: boolean } {
    return {
      latest: this.updateLatest,
      checking: this.updateChecking,
      checkedAt: this.updateCheckedAt,
      failed: this.updateFailed,
    };
  }

  /** 顶部提示条要显示的最新版本；被「忽略这一版」压掉的不显示 */
  updateBanner(): { latest: string; current: string } | null {
    const latest = this.updateLatest;
    const current = this.manifest.version;
    if (!latest || !hasUpdate(current, latest)) return null;
    if (readUpdateState().ignored === latest) return null;
    return { latest, current };
  }

  /**
   * 提示条动作：去市场下载 / 去 GitHub 下载 / 忽略这一版。
   *
   * 与 bz Reader / bz Review / bz Bill 同一套口径（2026-12-30 作者定）：
   * 提示条只给能走的出口，不再挂「看日志」——本地日志只有已装版本，
   * 拿它冒充新版更新内容会撒谎，用户想更新还是得自己摸去设置页。
   */
  updateBannerAction(kind: 'market' | 'github' | 'ignore'): void {
    if (kind === 'ignore') {
      const latest = this.updateLatest;
      if (latest) {
        ignoreVersion(latest);
        this.renderAll();
      }
      return;
    }
    if (kind === 'market') {
      openPluginMarket(this.app, 'bz home');
      return;
    }
    void this.openExternal(RELEASES_URL);
  }

  /** 升级后首开：新装只记账；同版不弹；降级也只记账 */
  private maybeShowChangelog(): void {
    const version = this.manifest.version;
    const seen = this.data.changelogSeen || '';
    if (!seen) {
      this.data.changelogSeen = version;
      this.scheduleSave();
      return;
    }
    if (seen === version) return;
    this.data.changelogSeen = version;
    this.scheduleSave();
    if (hasRelease(version)) this.activeRuntime()?.paper.openAbout('log');
  }

  /**
   * 公告：用户打开工作台浮窗 / 设置层时触发，同一会话只检查一次。
   * 不在 onload / 定时器里弹；时间窗 / 插件 / 档位 / 语言过滤在 resolveAnnouncement 里做。
   */
  checkAnnouncementOnSurface(): void {
    if (this.unloaded || this.announcementChecked) return;
    this.announcementChecked = true;
    void this.runAnnouncementCheck();
  }

  private async runAnnouncementCheck(): Promise<void> {
    const parsed = currentBzrData().announcement;
    if (!parsed) return;
    const tier = await this.announcementTier();
    if (this.unloaded) return;
    const resolved = resolveAnnouncement(parsed, {
      now: new Date(),
      plugin: 'bz-home',
      tier,
      locale: locale(),
    });
    if (!resolved) return;
    const adapter = (this.app.vault as { adapter?: AnnouncementSeenAdapter }).adapter;
    const configDir = typeof this.app.vault.configDir === 'string' ? this.app.vault.configDir : '';
    const ids = await readAnnouncementSeenIds(adapter, configDir);
    if (this.unloaded) return;
    if (isAnnouncementSeen(ids, resolved.id, this.data.announcementSeen || '')) return;
    // 弹之前先记账：共享列表 + 本插件自己的 announcementSeen 兜底
    this.data.announcementSeen = resolved.id;
    this.scheduleSave();
    await recordAnnouncementSeen(adapter, configDir, ids, resolved.id);
    showAnnouncement({
      app: this.app,
      data: resolved,
      onClose: () => {
        /* 关闭只记账，不重弹 */
      },
      onAction: (action) => this.runAnnouncementAction(action),
    });
  }

  /** bz-home 档位：四域全 free → basic；任一域 pro → pro；任一域 / home 自身 patron → sponsor；拿不到算 basic */
  private async announcementTier(): Promise<AnnouncementTier> {
    try {
      const ent = await loadEntitlement(this.app, { patron: this.activationInfo()?.kind === 'patron' });
      if (ent.patron) return 'sponsor';
      if (ent.reader === 'pro' || ent.review === 'pro' || ent.bill === 'pro' || ent.sync === 'pro') return 'pro';
      return 'basic';
    } catch {
      return 'basic';
    }
  }

  /** 公告站内动作：settings 打开本插件设置；changelog 打开本插件更新日志 */
  private runAnnouncementAction(action: AnnouncementAction): void {
    const rt = this.mainRuntime() ?? this.activeRuntime();
    if (action === 'settings') {
      if (rt) rt.paper.openSettings('general');
      else this.openHomeSettings();
      return;
    }
    if (rt) rt.paper.openAbout('log');
    else new Notice(t('先在入口面板里打开设置'));
  }

  /** 界面语言：auto 跟随 Obsidian，zh / en 强制 */
  get langPref(): LangPref {
    return isLangPref(this.data.lang) ? this.data.lang : 'auto';
  }

  setLangPref(pref: LangPref): void {
    this.data.lang = pref;
    initLocale(pref);
    this.scheduleSave();
    this.applyBodyAttrs();
    this.reregisterCommands();
    /* 内置入口的名字 / 副题在注册时取过 t()，换语言要重注册一遍 */
    this.registerCompanions();
    this.renderAll();
    for (const rt of this.copies.values()) rt.paper.refreshAbout();
    /* 时间线动作文案是采集时生成的：换语言必须重算，否则旧条目还停在旧语言 */
    this.timeline?.invalidate();
    void this.timeline?.refresh(true);
  }

  private onLocaleChanged(): void {
    this.reregisterCommands();
    this.renderAll();
  }

  /** QQ 群号：在线数据优先，没配用内置号 */
  qqGroupNumber(): string {
    return currentBzrData().links.qqGroup || '1130883117';
  }

  /** 原生设置页的跳转入口：优先打开当前副本的设置层 */
  openHomeSettings(): void {
    const rt = this.mainRuntime();
    if (rt) rt.paper.openSettings('general');
    else new Notice(t('先在入口面板里打开设置'));
  }

  /** 空岛点击：直接进灵动岛设置，不再弹完整入口面板 */
  openIslandSettings(): void {
    const rt = this.mainRuntime();
    if (rt) rt.paper.openSettings('island');
    else new Notice(t('先在入口面板里打开设置'));
  }

  /** 支持者名单 / 版本号给原生设置页的跳转行做副标题 */
  patronCount(): number {
    return currentPatrons().length;
  }

  repoUrl(): string {
    return REPO_URL;
  }

  /** 清掉上一轮插件实例留在 DOM 里的外壳（浮层、缩略触发物、落点层、临时类） */
  private scrubStaleDom(): void {
    /* 两套前缀都清：旧版是 bz-home-*，这一版起统一到 bzhm-host-* */
    const junk = [
      '.bz-home-float-layer', '.bz-home-pop-layer', '.bz-home-bottom', '.bz-home-island',
      '.bz-home-edge', '.bz-home-statusbar', '.bz-home-ribbon', '.bz-home-header-action',
      '.bz-home-drop-zone', '.bz-home-drop-hint', '.bz-home-drop-wash', '.bz-home-motion-ghost',
      '.bz-home-host', '.bzhm-mdl-layer',
      '.bzhm-host-float-layer', '.bzhm-host-pop-layer', '.bzhm-host-bottom', '.bz-home-island-panel',
      '.bzhm-host-edge', '.bzhm-host-statusbar', '.bzhm-host-ribbon', '.bzhm-host-header-action',
      '.bzhm-host-drop-zone', '.bzhm-host-drop-hint', '.bzhm-host-drop-wash', '.bzhm-host-motion-ghost',
      '.bzhm-host-host',
    ];
    /* 启动期整页扫描很贵：这批选择器合并成一条查询只走一遍 DOM，
       以前逐个 querySelectorAll 要扫五十多遍。 */
    document.querySelectorAll(junk.join(',')).forEach((el) => el.remove());
    const classes = ['bz-home-spot', 'bz-home-tab-glow', 'bz-home-view-content--tab',
      'bz-home-view-content--side', 'bz-home-host--drag-ghost', 'bz-home-host--dragging',
      'bz-home-trigger-enter--bottom', 'bz-home-trigger-enter--island',
      'bz-home-trigger-enter--edge-left', 'bz-home-trigger-enter--edge-right',
      'bz-home-trigger-enter--ribbon', 'bz-home-trigger-enter--statusbar',
      'bz-home-trigger-enter--header',
      'bzhm-host-spot', 'bzhm-host-tab-glow', 'bzhm-host-view-content--tab',
      'bzhm-host-view-content--side', 'bzhm-host-host--drag-ghost', 'bzhm-host-host--dragging',
      'bzhm-host-trigger-enter--bottom', 'bzhm-host-trigger-enter--island',
      'bzhm-host-trigger-enter--edge-left', 'bzhm-host-trigger-enter--edge-right',
      'bzhm-host-trigger-enter--ribbon', 'bzhm-host-trigger-enter--statusbar',
      'bzhm-host-trigger-enter--header'];
    document.querySelectorAll(classes.map((cls) => `.${cls}`).join(','))
      .forEach((el) => el.classList.remove(...classes));
    document.querySelectorAll('.workspace-leaf-content[data-type^="bz-home-view"]').forEach((el) => el.removeAttribute('data-type'));
  }

  onunload(): void {
    this.unloaded = true;
    closeChangelogModal();
    for (const id of this.bootTimers) window.clearTimeout(id);
    this.bootTimers = [];
    if (this.motionQuery) {
      this.motionQuery.removeEventListener('change', this.onMotionChange);
      this.motionQuery = null;
    }
    if (this.timelineRefreshTimer !== null) {
      window.clearTimeout(this.timelineRefreshTimer);
      this.timelineRefreshTimer = null;
    }
    if (this.timelineInvalidateTimer !== null) {
      window.clearTimeout(this.timelineInvalidateTimer);
      this.timelineInvalidateTimer = null;
    }
    this.timeline?.dispose();
    this.timeline = null;
    if ((window as unknown as Record<string, unknown>)[BRIDGE_KEY]) {
      delete (window as unknown as Record<string, unknown>)[BRIDGE_KEY];
    }
    for (const rt of this.copies.values()) rt.host.dispose();
    this.flushData();
  }

  /* ---------------- 副本 ---------------- */

  viewTypeOf(copyId: string): string {
    return homeViewType(copyId);
  }

  getCopyData(copyId: string): CopyData {
    return this.copies.get(copyId)?.data
      ?? (this.data.copies || []).find((c) => c.id === copyId)
      ?? { id: copyId, name: t('主面板') };
  }

  copyName(copyId: string): string {
    return this.getCopyData(copyId).name;
  }

  activeRuntime(): CopyRuntime | null {
    const rt = this.copies.get(this.activeId);
    if (rt) return rt;
    const first = this.copies.values().next();
    return first.done ? null : first.value;
  }

  /** 主面板：命令面板与 bz 首页固定打开这一份；失效时回退第一份 */
  get mainCopyId(): string {
    const id = this.data.mainId;
    if (id && this.copies.has(id)) return id;
    const [first] = this.copies.keys();
    return first || 'main';
  }

  mainRuntime(): CopyRuntime | null {
    return this.copies.get(this.mainCopyId) ?? this.activeRuntime();
  }

  setMainCopy(copyId: string): boolean {
    if (!this.copies.has(copyId)) return false;
    this.data.mainId = copyId;
    // 主面板只是命令面板的默认落点，不抢「当前活动」：关着的副本设为主面板后
    // 仍应让眼前这份继续显示使用中，等命令真正把它打开再切活动态。
    this.scheduleSave();
    return true;
  }

  /** 从副本设置页打开：确保打开，不 toggle */
  revealCopy(copyId: string): void {
    const rt = this.copies.get(copyId);
    if (!rt) return;
    this.setActiveCopy(copyId);
    this.touchCopy(copyId);
    rt.host.reveal();
  }

  closeCopy(copyId: string): void {
    this.copies.get(copyId)?.host.close();
  }

  setActiveCopy(copyId: string): void {
    if (!this.copies.has(copyId) || this.activeId === copyId) return;
    this.activeId = copyId;
    this.data.active = copyId;
    this.touchCopy(copyId);
    this.scheduleSave();
  }

  /** 当前副本被关掉：把活动态让给还开着的副本；一个都没开就停在主面板 */
  fallbackActive(fromId: string): void {
    if (this.activeId !== fromId) return;
    const shown = [...this.copies.values()].find((rt) => rt.data.id !== fromId && rt.host.isShown());
    const next = shown?.data.id ?? this.mainCopyId;
    if (next === this.activeId) return;
    this.activeId = next;
    this.data.active = next;
    this.scheduleSave();
  }

  /** 全部入口按用户排位排好（含本副本隐藏的）：设置页与面板共用同一套顺序 */
  orderedEntries(): BzHomeEntry[] {
    const list = this.registry.all();
    const order = this.data.entryOrder || [];
    if (!order.length) return list;
    const rank = new Map(order.map((id, i) => [id, i]));
    // 稳定排序：用户排过的按用户顺序，没排过的保持原 order（新装的入口落在末尾）
    return list.sort((a, b) => (rank.get(a.id) ?? Number.MAX_SAFE_INTEGER)
      - (rank.get(b.id) ?? Number.MAX_SAFE_INTEGER));
  }

  /** 这份副本实际显示的入口：全局注册表减去本副本隐藏的 id */
  entriesFor(copyId: string): BzHomeEntry[] {
    const hidden = new Set(this.getCopyData(copyId).hidden || []);
    return this.orderedEntries().filter((e) => !hidden.has(e.id));
  }

  /** 设置页「入口」拖动排序后写回；全局生效，所有副本的入口列同步重画 */
  setEntryOrder(ids: string[]): void {
    const next = [...new Set(ids.filter((id) => typeof id === 'string' && id))];
    const prev = this.data.entryOrder || [];
    if (next.length === prev.length && next.every((id, i) => id === prev[i])) return;
    this.data.entryOrder = next;
    this.refreshEntries();
    this.scheduleSave();
  }

  /**
   * 底栏图标拖拽后回写：只替换 visibleIds 占据的那些排位，
   * 隐藏入口的位次保持不动（否则隐藏的入口会被挤到最后）。
   */
  reorderEntries(visibleIds: string[]): void {
    const visible = [...new Set(visibleIds.filter(Boolean))];
    if (visible.length < 2) return;
    const registryIds = this.registry.list().map((e) => e.id);
    const ranked = this.data.entryOrder || [];
    // 以「用户当前顺序」为底：排过的保持原位，没排过的（新装入口）接在后面。
    // 不能直接拿 registry.list() 当底，否则隐藏入口会被拉回权重位，用户的旧排位被打乱。
    const seen = new Set<string>();
    const base: string[] = [];
    for (const id of [...ranked, ...registryIds]) {
      if (seen.has(id)) continue;
      seen.add(id);
      base.push(id);
    }
    const set = new Set(visible);
    const next: string[] = [];
    let i = 0;
    for (const id of base) {
      if (set.has(id)) next.push(visible[i++] ?? id);
      else next.push(id);
    }
    this.setEntryOrder(next);
  }

  patchCopy(copyId: string, patch: Partial<CopyData>): void {
    const rt = this.copies.get(copyId);
    if (!rt) return;
    Object.assign(rt.data, patch);
    this.scheduleSave();
  }

  /** 读副本当前归一化后的工作台配置；缺省回退全新缺省 */
  workbenchConfig(copyId: string): WorkbenchConfig {
    const rt = this.copies.get(copyId);
    return rt?.data.workbench ?? freshWorkbench();
  }

  /** 某触发物的入口行为配置；非触发形态返回 null */
  workbenchTrigger(copyId: string, kind: string): { mode: 'float' | 'page'; page: PageId } | null {
    const cfg = this.workbenchConfig(copyId);
    const t = cfg.triggers[kind as TriggerKey];
    return t ? { mode: t.mode, page: t.page } : null;
  }

  /** 工作台改动回写：持久化 + 刷新本副本面板与设置层 */
  private applyWorkbench(copyId: string, next: WorkbenchConfig): void {
    const rt = this.copies.get(copyId);
    if (!rt) return;
    rt.data.workbench = cloneWorkbench(next);
    this.scheduleSave();
    rt.panel.render();
    rt.paper.refreshIfOpen();
  }

  /** 工作台动作落内存时间线（store 无公开写入口，见 wbActions 说明） */
  private workbenchLog(copyId: string, domain: Domain, text: string): void {
    const list = this.wbActions.get(copyId) ?? [];
    const at = Date.now();
    list.unshift({
      day: t('今天'),
      time: this.timelineTime(at),
      name: t(DOMAIN_LABEL[domain]),
      title: text,
      sub: '',
      at,
    });
    this.wbActions.set(copyId, list.slice(0, 18));
    this.refreshTimeline();
  }

  /* ---------------- 图标自定义链接 ---------------- */

  getIconLink(copyId: string): IconLink | undefined {
    return this.getCopyData(copyId).iconLink;
  }

  /** 写入 / 清空图标自定义链接；null 或 undefined 恢复为打开入口面板 */
  setIconLink(copyId: string, link: IconLink | null): void {
    const rt = this.copies.get(copyId);
    if (!rt) return;
    const clean = link ? normalizeIconLink(link) : undefined;
    if (clean) rt.data.iconLink = clean;
    else delete rt.data.iconLink;
    this.scheduleSave();
  }

  /** 命令表元信息：拿不到返回 undefined，兜底图标 / 名称由调用方给 */
  private commandMetaOf(commandId: string): { name?: string; icon?: string } | undefined {
    if (!commandId) return undefined;
    const api = (this.app as unknown as { commands?: { commands?: Record<string, unknown> } }).commands;
    return api?.commands?.[commandId] as { name?: string; icon?: string } | undefined;
  }

  /** 按 id 取一条活入口（bz 功能链接执行时用） */
  getEntry(id: string): BzHomeEntry | undefined {
    return id ? this.registry.get(id) : undefined;
  }

  /**
   * 「链接至 bz 功能」二级菜单的数据：本副本当前可见的 bz 主界面，跟面板同一顺序。
   * 只收主界面（配套三件套 owner=companion，bz 系插件只认 known.ts 登记的主入口），
   * 账单审核 / 视图 / 分析 / AI 对话这类子命令和用户自建入口都不混进来。
   */
  bzFeatureEntries(copyId: string): BzHomeEntry[] {
    return this.entriesFor(copyId).filter((entry) => isBzMainEntry(entry));
  }

  /** 目标换成一条 bz 入口：保持动态，名字 / 图标跟着那个入口走，不写死 */
  iconLinkEntry(link: IconLink): BzHomeEntry | undefined {
    const target = link.target;
    if (target.kind !== 'entry') return undefined;
    const entry = this.registry.get(target.entryId || '');
    if (!entry) return undefined;
    return {
      ...entry,
      name: link.name?.trim() || entry.name,
      icon: link.icon?.trim() || entry.icon,
    };
  }

  /** 解析图标链接的显示名与图标：自定义优先，缺省按目标推导 */
  resolveIconLink(link: IconLink): { name: string; icon: string } {
    const target = link.target;
    const linked = target.kind === 'entry' ? this.registry.get(target.entryId || '') : undefined;
    const name = link.name?.trim()
      || (target.kind === 'command'
        ? this.commandMetaOf(target.command || '')?.name?.trim() || t('命令')
        : target.kind === 'entry'
          ? linked?.name || t('bz 功能')
          : target.kind === 'link'
            ? nameFromLink(target.url || '') || t('链接')
            : nameFromPath(target.path || ''));
    const icon = link.icon?.trim()
      || (target.kind === 'command'
        ? this.commandMetaOf(target.command || '')?.icon || TARGET_ICON.command
        : target.kind === 'entry'
          ? linked?.icon || TARGET_ICON.entry
          : TARGET_ICON[target.kind]);
    return { name, icon };
  }

  /** 右栏形态下拉：开着的副本直接迁移；关着的只记下次打开形态 */
  placeCopy(copyId: string, kind: HostKind): void {
    const rt = this.copies.get(copyId);
    if (!rt) return;
    if (!rt.host.isShown()) {
      this.setCopyKind(copyId, kind);
      return;
    }
    void rt.host.place(kind).then(() => this.refreshSettingsLayers());
  }

  setCopyEntryHidden(copyId: string, entryId: string, hidden: boolean): void {
    const rt = this.copies.get(copyId);
    if (!rt) return;
    const set = new Set(rt.data.hidden || []);
    if (hidden) set.add(entryId);
    else set.delete(entryId);
    rt.data.hidden = [...set];
    this.refreshEntries();
    this.scheduleSave();
  }

  isCopyEntryHidden(copyId: string, entryId: string): boolean {
    return (this.getCopyData(copyId).hidden || []).includes(entryId);
  }

  resetCopyEntries(copyId: string): void {
    const rt = this.copies.get(copyId);
    if (!rt) return;
    rt.data.hidden = [];
    this.refreshEntries();
    this.scheduleSave();
  }

  /** 改副本名：先校验再落盘；返回 null 表示成功，否则是给用户看的错误文案 */
  renameCopy(copyId: string, raw: string): string | null {
    const rt = this.copies.get(copyId);
    if (!rt) return t('副本不存在');
    const next = String(raw ?? '').replace(/\s+/g, ' ').trim();
    if (!next) return t('名称不能为空');
    if ([...next].length > 20) return t('名称最多 {n} 个字', { n: 20 });
    const lowered = next.toLocaleLowerCase();
    for (const [id, other] of this.copies) {
      if (id !== copyId && other.data.name.trim().toLocaleLowerCase() === lowered) {
        return t('已有同名副本');
      }
    }
    rt.data.name = next;
    rt.panel.setCopyName(next);
    // 触发物标题带副本名：改名后图标区 / 状态栏 / 页眉的悬浮提示跟着换
    rt.host.refreshIconTrigger();
    this.scheduleSave();
    this.refreshSettingsLayers();
    return null;
  }

  /** 兼容旧调用：非法名字静默忽略，界面统一走 renameCopy 拿错误文案 */
  setCopyName(copyId: string, name: string): void {
    this.renameCopy(copyId, name);
  }

  setCopyIcon(copyId: string, icon: string | undefined): void {
    const rt = this.copies.get(copyId);
    if (!rt) return;
    const clean = String(icon ?? '').trim();
    if (clean) rt.data.icon = clean;
    else delete rt.data.icon;
    rt.host.refreshIconTrigger();
    this.scheduleSave();
    this.refreshSettingsLayers();
  }

  setCopyColor(copyId: string, color: string | undefined): void {
    const rt = this.copies.get(copyId);
    if (!rt) return;
    const clean = String(color ?? '').trim();
    if (/^#[0-9a-f]{6}$/i.test(clean)) rt.data.color = clean;
    else delete rt.data.color;
    rt.host.refreshIconTrigger();
    this.scheduleSave();
    this.refreshSettingsLayers();
  }

  /** 设置页点形态名：开着的副本立即换宿主，关着的副本只记下次打开用哪种 */
  setCopyKind(copyId: string, kind: HostKind): void {
    const rt = this.copies.get(copyId);
    if (!rt) return;
    rt.data.kind = kind;
    rt.host.setKind(kind);
    this.scheduleSave();
    this.refreshSettingsLayers();
  }

  copySplit(copyId: string): number {
    return this.copies.get(copyId)?.panel.getSplit() ?? 0.46;
  }

  setCopySplit(copyId: string, value: number): void {
    const rt = this.copies.get(copyId);
    if (!rt) return;
    const next = Math.min(0.8, Math.max(0.2, Number(value) || 0.46));
    rt.data.split = next;
    rt.panel.setSplit(next);
    this.scheduleSave();
  }

  /** 副本级浮窗尺寸；null / 非法值回到全局预设 */
  setCopyFloatSize(copyId: string, size: { w: number; h: number } | null): void {
    const rt = this.copies.get(copyId);
    if (!rt) return;
    const w = Number(size?.w);
    const h = Number(size?.h);
    const next = Number.isFinite(w) && Number.isFinite(h) && w >= 300 && h >= 260
      ? { w: Math.min(Math.round(w), 4000), h: Math.min(Math.round(h), 3000) }
      : null;
    rt.data.floatSize = next;
    rt.host.setFloatSize(next);
    this.scheduleSave();
  }

  resetCopyBounds(copyId: string): void {
    this.copies.get(copyId)?.host.resetFloatBounds();
  }

  /** 打开 / 切到某份副本时记一笔最近时间 */
  touchCopy(copyId: string): void {
    const rt = this.copies.get(copyId);
    if (!rt) return;
    const now = Date.now();
    if (now - (rt.data.lastOpenedAt || 0) < 5000) return;
    rt.data.lastOpenedAt = now;
    this.scheduleSave();
  }

  /** 设置页开着时，副本行 / 形态名跟着数据即时刷新 */
  refreshSettingsLayers(): void {
    for (const rt of this.copies.values()) rt.paper.refreshIfOpen();
  }

  /** 复制一份：入口显隐、外观、尺寸、位置都跟着源副本，落在浮窗并错开一点 */
  duplicateCopy(sourceId: string): CopyRuntime | null {
    const src = this.copies.get(sourceId);
    if (!src) return null;
    const id = this.newCopyId();
    let float: { x: number; y: number } | null = null;
    if (src.data.float) float = { x: src.data.float.x + 28, y: src.data.float.y + 28 };
    else {
      // 源副本没拖过时按实际位置错开；源是侧栏 / 关着就借当前可见的主面板，再不行落视口中间偏右下
      const own = (src.data.kind || src.host.kind) === 'float' && src.host.isShown()
        ? src.panel.get()
        : null;
      const main = this.copies.get(this.mainCopyId);
      const anchor = own ?? (main?.host.isShown() ? main.panel.get() : null);
      const rect = anchor?.getBoundingClientRect();
      if (rect && rect.width > 0) {
        float = { x: rect.x + 28, y: rect.y + 28 };
      } else {
        const w = src.data.floatSize?.w ?? 840;
        const h = src.data.floatSize?.h ?? 600;
        float = {
          x: Math.max(8, (window.innerWidth - w) / 2 + 28),
          y: Math.max(8, (window.innerHeight - h) / 2 + 28),
        };
      }
    }
    // 「主面板 副本 副本」这种叠词没有信息量：去掉尾部副本标记，用编号递增
    const base = src.data.name.replace(/(?:\s*副本|\s+copy)(?:\s+\d+)?$/i, '') || src.data.name;
    const copy: CopyData = {
      id,
      name: this.uniqueName(t('{base} 副本', { base })),
      kind: 'float',
      float,
      floatSize: src.data.floatSize ? { ...src.data.floatSize } : null,
      icon: src.data.icon,
      color: src.data.color,
      split: src.data.split,
      open: true,
      hidden: [...(src.data.hidden || [])],
      workbench: src.data.workbench ? cloneWorkbench(src.data.workbench) : freshWorkbench(),
    };
    const rt = this.createRuntimeAfterInsert(copy);
    this.activeId = id;
    this.touchCopy(id);
    this.scheduleSave();
    rt.host.showFloat();
    new Notice(t('已复制为「{name}」', { name: copy.name }));
    return rt;
  }

  /** 新建一份空副本：默认显示全部入口 */
  createCopy(): CopyRuntime {
    const copy: CopyData = {
      id: this.newCopyId(),
      name: this.uniqueName(t('面板')),
      kind: 'float',
      float: null,
      floatSize: null,
      open: true,
      hidden: [],
    };
    const rt = this.createRuntimeAfterInsert(copy);
    this.activeId = copy.id;
    this.touchCopy(copy.id);
    this.scheduleSave();
    rt.host.showFloat();
    return rt;
  }

  /** 先落进 data.copies，再建 runtime：HostManager 构造时要从数据里接住位置和尺寸 */
  private createRuntimeAfterInsert(copy: CopyData): CopyRuntime {
    this.data.copies = [...(this.data.copies || []), copy];
    return this.createRuntime(copy);
  }

  deleteCopy(copyId: string): boolean {
    if (this.copies.size <= 1) {
      new Notice(t('至少留一个面板，不能删除最后一个'));
      return false;
    }
    if (copyId === this.mainCopyId) {
      new Notice(t('主面板不能删除'));
      return false;
    }
    const rt = this.copies.get(copyId);
    if (!rt) return false;
    rt.paper.dispose();
    rt.host.destroy();
    this.copies.delete(copyId);
    this.data.copies = (this.data.copies || []).filter((c) => c.id !== copyId);
    if (this.activeId === copyId) {
      this.activeId = this.mainCopyId;
      this.data.active = this.activeId;
    }
    this.scheduleSave();
    new Notice(t('已删除「{name}」', { name: rt.data.name }));
    return true;
  }

  private newCopyId(): string {
    let id = `copy-${Date.now().toString(36)}`;
    let n = 2;
    while (this.copies.has(id)) id = `copy-${Date.now().toString(36)}-${n++}`;
    return id;
  }

  private uniqueName(base: string): string {
    const names = new Set([...this.copies.values()].map((r) => r.data.name));
    if (!names.has(base)) return base;
    let n = 2;
    while (names.has(`${base} ${n}`)) n += 1;
    return `${base} ${n}`;
  }

  private createRuntime(copy: CopyData): CopyRuntime {
    const paper = new PaperOverlay(this.app, this, copy.id);
    hydrateHomeMem(copy.home);
    const wbService = new WorkbenchService({
      app: this.app,
      homeState: {
        save: (state) => {
          copy.home = snapshotHomeMem();
          this.scheduleSave();
        },
      },
      copyText: (text) => { void navigator.clipboard?.writeText(text); },
      runCommand: (id) => {
        const commands = (this.app as unknown as {
          commands?: { executeCommandById?: (cmd: string) => unknown };
        }).commands;
        try { commands?.executeCommandById?.(id); return true; } catch { return false; }
      },
      openEntry: (entryId) => {
        const entry = this.registry.get(entryId);
        if (entry) { void this.runEntry(entry, copy.id); return; }
        /* 首页默认入口被删/隐藏时，工作台快捷入口仍直连对应的插件命令 */
        void wbService.act('home', 'launch', { key: entryId }).then((res) => {
          if (!res.ok && res.message) new Notice(res.message);
        });
      },
      toast: (msg) => new Notice(msg),
      log: (domain, text) => this.workbenchLog(copy.id, domain, text),
      openUrl: (url) => { void this.openExternal(url); },
      // 赞助人码跨插件通用：bz home 自身是赞助人激活时，三域付费组件一律解锁
      patron: () => this.activationInfo()?.kind === 'patron',
    });
    const wbBridge: WorkbenchBridge = {
      config: () => this.workbenchConfig(copy.id),
      service: wbService,
      onChange: (next) => this.applyWorkbench(copy.id, next),
      entitlement: () => wbService.entitlement(),
      openSettings: () => paper.openSettings('workbench'),
      openPicker: () => this.copies.get(copy.id)?.panel.openWorkbenchPicker(),
      onEditChange: (on) => this.copies.get(copy.id)?.panel.syncWorkbenchEditing(on),
      companionStatus: (domain) => {
        if (domain === 'home') return 'ok';
        const spec = domain === 'bz' ? BZ_PLUGIN : companionOf(`bz-${domain}`);
        if (!spec) return 'ok';
        const state = domain === 'bz' ? this.bzState : this.companionStates.get(spec.id);
        if (!state) return 'ok';
        if (!isCompanionHealthy(state)) return 'missing';
        return state.enabled ? 'ok' : 'disabled';
      },
      openInstallGuide: (domain, opts) => {
        void this.openWorkbenchGuide(domain, !!opts?.openIfReady);
      },
      confirmReplace: (opts) => {
        new ConfirmModal(this.app, opts).open();
      },
    };
    const panel = new Panel({
      entries: () => this.entriesFor(copy.id),
      notice: () => this.entryNotice(),
      noticeAction: () => { void this.entryNoticeAction(); },
      busy: (entry) => this.enabling.has(entry.id),
      entriesTotal: () => this.orderedEntries().length,
      resetEntries: () => {
        this.resetCopyEntries(copy.id);
        paper.refreshIfOpen();
      },
      run: (entry) => {
        void this.runEntry(entry, copy.id).catch((err: unknown) => {
          new Notice(t('执行「{name}」失败：{err}', { name: entry.name, err: String((err as Error)?.message || err) }));
        });
      },
      badge: (entry) => this.badgeOf(entry),
      dim: (entry) => this.isDim(entry),
      badgeKind: (entry) => this.badgeKind(entry),
      badgeAction: (entry) => this.badgeAction(entry),
      hot: (entry) => this.hotOf(entry),
      duplicate: () => this.duplicateCopy(copy.id),
      close: () => this.copies.get(copy.id)?.host.close(),
      add: () => paper.openAdd(),
      settings: () => paper.openSettings('general'),
      update: () => this.updateBanner(),
      updateAction: (kind) => this.updateBannerAction(kind),
      recent: () => this.recentFor(copy.id),
      timeline: () => this.timelineFor(copy.id),
      timelineLevel: () => this.timelineLevel(),
      timelineHot: () => this.hotCount(copy.id),
      timelineError: () => this.timeline?.isError === true,
      timelinePending: () => this.recordTimeline && this.timeline?.isPending === true,
      timelineProgress: () => this.timeline?.progressText || '',
      timelineKick: () => this.kickTimeline(),
      destroy: () => paper.dispose(),
      quick: (kind) => this.runQuick(kind),
      copyName: copy.name,
      headStyle: () => this.headStyle,
      split: copy.split,
      onSplitChange: (value) => this.setCopySplit(copy.id, value),
      place: (kind) => this.placeCopy(copy.id, kind as HostKind),
      workbench: wbBridge,
    });
    const host = new HostManager(this, panel, copy.id);
    const rt: CopyRuntime = { data: copy, panel, host, paper, wbService, wbBridge };
    this.copies.set(copy.id, rt);
    void this.migrateLegacyHomeTodos(copy, wbService);
    this.registerView(
      this.viewTypeOf(copy.id),
      (leaf) => new HomeView(leaf, host, this.viewTypeOf(copy.id), () => this.copyName(copy.id)),
    );
    return rt;
  }

  /**
   * 旧版首页待办（copy.home.todos）升级迁移：写入 bz 备忘录后清空本地遗留列表。
   * 只在 bzApi.memo 可用时迁移；bz 未安装/接口不可用则原样保留，等下次启动再试。
   */
  private async migrateLegacyHomeTodos(copy: CopyData, wbService: WorkbenchService): Promise<void> {
    const legacy = (copy.home?.todos ?? []).filter((t) => t && !t.done && String(t.text ?? '').trim());
    if (!legacy.length) return;
    const plugins = (this.app as unknown as { plugins?: { plugins?: Record<string, unknown> } }).plugins?.plugins;
    const api = (plugins?.bz as {
      bzApi?: {
        memo?: {
          list?: () => Promise<Array<{ title?: string }>>;
          add?: (text: string) => Promise<unknown>;
        };
      };
    } | undefined)?.bzApi?.memo;
    if (!api || typeof api.list !== 'function' || typeof api.add !== 'function') return;
    try {
      const existing = await api.list();
      const seen = new Set((Array.isArray(existing) ? existing : []).map((x) => String(x?.title ?? '').trim()));
      const remaining: typeof legacy = [];
      for (const todo of legacy) {
        const text = String(todo.text ?? '').trim().slice(0, 200);
        if (!text || seen.has(text)) continue;
        const added = await api.add(text);
        if (added) seen.add(text);
        else remaining.push(todo);
      }
      copy.home = copy.home ?? { todos: [], note: '', countdown: { label: '', date: '' }, pomo: null };
      copy.home.todos = remaining;
      this.scheduleSave();
      await wbService.refresh();
    } catch {
      /* 迁移失败不伤人：保留 copy.home.todos，下次启动重试 */
    }
  }

  /** 整份重画：不可见副本只标脏，下次 show 时由宿主流程再画；不做全量 innerHTML 重建 */
  renderAll(): void {
    for (const rt of this.copies.values()) {
      if (!rt.host.isVisible()) {
        rt.panel.markDirty();
        continue;
      }
      rt.panel.render();
      rt.host.refreshChrome();
    }
  }

  /** 只刷新可见副本的入口列（注册表 / 显隐 / 顺序 / 徽章状态变化） */
  private refreshEntries(): void {
    for (const rt of this.copies.values()) {
      if (!rt.host.isVisible()) { rt.panel.markDirty(); continue; }
      rt.panel.renderEntries();
    }
  }

  /** 只刷新可见副本的时间线（后台汇入 / 打开记录 / 周历筛选变化） */
  private refreshTimeline(): void {
    for (const rt of this.copies.values()) {
      if (!rt.host.isVisible()) { rt.panel.markDirty(); continue; }
      rt.panel.renderTimeline();
    }
  }

  /** 只刷新可见副本的 meta 行与 live dot（动静计数 / 汇入状态变化） */
  private refreshMeta(): void {
    for (const rt of this.copies.values()) {
      if (!rt.host.isVisible()) { rt.panel.markDirty(); continue; }
      rt.panel.renderMeta();
      rt.host.refreshChrome();
    }
  }

  /** 只刷新可见副本的头行（设置里换头行形态） */
  private refreshHead(): void {
    for (const rt of this.copies.values()) {
      if (!rt.host.isVisible()) { rt.panel.markDirty(); continue; }
      rt.panel.renderHead();
    }
  }

  /* ---------------- 入口执行 ---------------- */

  async runEntry(entry: BzHomeEntry, copyId: string): Promise<void> {
    this.setActiveCopy(copyId);
    // 自定义入口指向的笔记被删 / 改名：不吞成一句 toast，弹纸感窗让用户删掉或重新指定
    if (this.isCustomEntry(entry.id) && !entry.run && !this.targetAlive(entry)) {
      this.activeRuntime()?.paper.openDeadEntryDialog(entry.id);
      return;
    }
    this.pushRecent(entry.id);
    this.refreshTimeline();
    this.refreshMeta();
    if (entry.run) {
      await entry.run();
      return;
    }
    const target = targetOf(entry);
    if (!target) {
      new Notice(t('「{name}」没有配置执行目标', { name: entry.name }));
      return;
    }
    if (target.kind === 'entry') {
      // 图标链接到 bz 功能：执行时再取活的入口，保留安装 / 启用 / run 回调那一整套
      const linked = this.registry.get(target.entryId || '');
      if (!linked) {
        new Notice(t('「{name}」暂时不可用', { name: entry.name }));
        return;
      }
      await this.runEntry(linked, copyId);
      return;
    }
    if (target.kind === 'command') {
      if (!target.command) {
        new Notice(t('「{name}」缺少命令', { name: entry.name }));
        return;
      }
      try {
        const commands = (this.app as unknown as {
          commands: { executeCommandById: (id: string) => unknown };
        }).commands;
        commands.executeCommandById(target.command);
      } catch (e) {
        new Notice(t('执行「{name}」失败：{err}', { name: entry.name, err: String((e as Error)?.message || e) }));
      }
      return;
    }
    if (target.kind === 'link') {
      await this.openExternal(target.url || '');
      return;
    }
    if (target.kind === 'script') {
      await this.runScript(entry, target);
      return;
    }
    await this.openVaultTarget(entry, target);
  }

  private async openVaultTarget(entry: BzHomeEntry, target: EntryTarget): Promise<void> {
    const path = target.path || '';
    const file = this.app.vault.getAbstractFileByPath(path);
    if (!(file instanceof TFile)) {
      new Notice(t('找不到文件：{path}', { path: path || t('（空路径）') }));
      return;
    }
    if (READER_EXTENSIONS.has(file.extension.toLowerCase())) {
      const result = await this.openBookWithReader(path);
      if (result === 'opened') return;
      if (result === 'no-reader') {
        new Notice(t('打开「{name}」需要安装并启用 bz Reader', { name: file.name }));
        return;
      }
      if (result === 'not-indexed') {
        new Notice(t('bz Reader 还没收录「{name}」，请先在 Reader 书架中导入', { name: file.name }));
        return;
      }
      /* 书类文件只交给 Reader：失败时不再让 Obsidian 去开二进制，避免打开一堆乱码 */
      new Notice(t('bz Reader 打开「{name}」失败，请到 Reader 里重试或检查文件', { name: file.name }));
      return;
    }
    // 视频不进 Obsidian 标签页：交系统默认播放器，失败再回退 Electron shell
    if (target.kind === 'video') {
      await this.openWithDefaultPlayer(file);
      return;
    }
    try {
      const leaf = this.app.workspace.getLeaf('tab');
      await leaf.openFile(file);
    } catch (e) {
      const fallback = (this.app as unknown as {
        openWithDefaultApp?: (path: string) => Promise<void> | void;
      }).openWithDefaultApp;
      if (typeof fallback === 'function') {
        try {
          await fallback.call(this.app, path);
          return;
        } catch {
          /* 落到下面统一提示 */
        }
      }
      new Notice(t('打开「{name}」失败：{err}', { name: entry.name, err: String((e as Error)?.message || e) }));
    }
  }

  /** 视频走系统默认播放器：先 Obsidian 的 openWithDefaultApp，失败回退 Electron shell.openPath */
  private async openWithDefaultPlayer(file: TFile): Promise<void> {
    const fallback = (this.app as unknown as {
      openWithDefaultApp?: (path: string) => Promise<void> | void;
    }).openWithDefaultApp;
    if (typeof fallback === 'function') {
      try {
        await fallback.call(this.app, file.path);
        return;
      } catch {
        /* 落到下面 shell 回退 */
      }
    }
    const req = (window as unknown as { require?: (id: string) => unknown }).require;
    const shell = req?.('electron') as { shell?: { openPath?: (p: string) => Promise<string> } } | undefined;
    if (shell?.shell?.openPath) {
      try {
        const adapter = this.app.vault.adapter as unknown as { getFullPath?: (p: string) => string };
        const full = adapter.getFullPath ? adapter.getFullPath(file.path) : file.path;
        const err = await shell.shell.openPath(full);
        if (!err) return;
      } catch {
        /* 落到统一提示 */
      }
    }
    new Notice(t('打开「{name}」失败：未找到可用的默认播放器', { name: file.name }));
  }

  /**
   * 把书交给 bz Reader：先查书架，查不到就登记一次再查。
   * 返回具体原因，让调用方决定是提示安装、提示导入，还是走普通打开。
   */
  private async openBookWithReader(
    path: string,
  ): Promise<'opened' | 'no-reader' | 'not-indexed' | 'failed'> {
    const plugins = (this.app as unknown as {
      plugins?: { plugins?: Record<string, BzReaderPluginLike | undefined> };
    }).plugins?.plugins;
    const reader = plugins?.['bz-reader'];
    if (!reader) return 'no-reader';
    try {
      let book = reader.repo?.byPath?.(path);
      if (!book && typeof reader.addPathsToShelf === 'function') {
        await reader.addPathsToShelf([path]);
        book = reader.repo?.byPath?.(path);
      }
      if (!book || typeof reader.openBook !== 'function') return 'not-indexed';
      await reader.openBook(book);
      return 'opened';
    } catch (e) {
      console.warn('[bz-home] bz Reader 打开失败：', path, e);
      return 'failed';
    }
  }

  private async openExternal(raw: string): Promise<void> {
    const url = raw.trim();
    if (!isSafeExternalUrl(url)) {
      new Notice(t('只支持 http(s) / obsidian / mailto 链接'));
      return;
    }
    const req = (window as unknown as { require?: (id: string) => unknown }).require;
    try {
      const electron = req?.('electron') as { shell?: { openExternal?: (u: string) => Promise<void> } } | undefined;
      if (electron?.shell?.openExternal) {
        await electron.shell.openExternal(url);
        return;
      }
    } catch {
      /* 桌面端拿不到 electron 就退回 window.open */
    }
    window.open(url, '_blank');
  }

  private async runScript(entry: BzHomeEntry, target: EntryTarget): Promise<void> {
    const path = target.path || '';
    if (!path.toLowerCase().endsWith('.js')) {
      new Notice(t('脚本入口只执行 .js 文件'));
      return;
    }
    const file = this.app.vault.getAbstractFileByPath(path);
    if (!(file instanceof TFile)) {
      new Notice(t('找不到脚本：{path}', { path }));
      return;
    }
    if (this.data.confirmScripts !== false) {
      const ok = await this.confirmScript(entry.name, path);
      if (!ok) return;
    }
    const req = (window as unknown as { require?: (id: string) => unknown }).require;
    if (typeof req !== 'function') {
      new Notice(t('当前环境不支持执行脚本（需要桌面端）'));
      return;
    }
    try {
      // 走桌面端 require 加载库内 .js，替代 new Function（社区目录把 Function 构造器判为动态执行）。
      // 库内文件经 FileSystemAdapter 拿绝对路径；每次执行前清 require.cache，保证重跑拿到最新内容。
      const adapter = file.vault.adapter as unknown as {
        getFullPath?: (path: string) => string;
      };
      const fullPath = typeof adapter.getFullPath === 'function' ? adapter.getFullPath(file.path) : '';
      if (!fullPath) {
        new Notice(t('当前环境不支持执行脚本（需要桌面端）'));
        return;
      }
      const requireWithCache = req as unknown as {
        (id: string): unknown;
        cache?: Record<string, unknown>;
      };
      if (requireWithCache.cache) delete requireWithCache.cache[fullPath];
      const loaded = requireWithCache(fullPath) as { default?: unknown } | undefined;
      const exported: unknown = loaded && typeof loaded === 'object' && 'default' in loaded
        ? loaded.default
        : loaded;
      if (typeof exported !== 'function') {
        new Notice(t('脚本没有导出可执行的函数：{name}', { name: entry.name }));
        return;
      }
      const run = exported as (app: unknown, entry: BzHomeEntry, require: (id: string) => unknown) => unknown;
      await run(this.app, entry, req);
      new Notice(t('脚本已执行：{name}', { name: entry.name }));
    } catch (e) {
      console.error('[bz-home] script failed', e);
      new Notice(t('脚本执行失败：{err}', { err: String((e as Error)?.message || e) }));
    }
  }

  private confirmScript(name: string, path: string): Promise<boolean> {
    return new Promise((resolve) => {
      let settled = false;
      const finish = (ok: boolean) => {
        if (settled) return;
        settled = true;
        resolve(ok);
      };
      new ConfirmModal(this.app, {
        title: t('执行库内脚本'),
        body: t('「{name}」会执行 {path} 里的 JavaScript。脚本能读写本机文件、调用 Obsidian API，只运行你信任的脚本。', { name, path }),
        cta: t('执行'),
        onConfirm: () => finish(true),
        onCancel: () => finish(false),
      }).open();
    });
  }

  /* ---------------- 手动内容入口 ---------------- */

  addEntryFromForm(form: {
    name: string;
    kind: EntryTargetKind;
    path?: string;
    url?: string;
    icon?: string;
    color?: string;
    desc?: string;
  }): boolean {
    const name = form.name.trim();
    if (!name) {
      new Notice(t('给入口起个名字'));
      return false;
    }
    let target: EntryTarget;
    if (form.kind === 'command') {
      const command = (form.path || '').trim();
      if (!command) {
        new Notice(t('命令入口需要命令 id'));
        return false;
      }
      target = { kind: 'command', command };
    } else if (form.kind === 'link') {
      const url = (form.url || '').trim();
      if (!isSafeExternalUrl(url)) {
        new Notice(t('链接只支持 http(s) / obsidian / mailto'));
        return false;
      }
      target = { kind: 'link', url };
    } else {
      const path = (form.path || '').trim();
      if (!path) {
        new Notice(t('先选一个库内文件'));
        return false;
      }
      if (form.kind === 'script' && !path.toLowerCase().endsWith('.js')) {
        new Notice(t('脚本入口只接受 .js 文件'));
        return false;
      }
      target = { kind: form.kind, path };
    }
    const stored: StoredEntry = {
      id: `user-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      name,
      icon: form.icon || TARGET_ICON[form.kind],
      color: form.color || TARGET_COLOR[form.kind],
      desc: form.desc || (target.kind === 'link' ? descFromLink(target.url || '') : target.path) || '',
      target,
    };
    /* 命令可能从旧的设置弹层或外部 API 再进来一次：并到已有入口，不再落第二条 */
    if (stored.target.kind === 'command') {
      const existing = (this.data.custom || []).find(
        (entry) => entry.target?.kind === 'command' && entry.target.command === stored.target.command,
      );
      if (existing) {
        this.mergeCommandEntry(existing, stored, stored.target.command || '');
        const index = (this.data.custom || []).indexOf(existing);
        this.registry.unregister(existing.id);
        this.registerStoredEntry(existing, index);
        this.scheduleSave();
        this.refreshEntries();
        new Notice(t('入口已存在「{name}」', { name: existing.name }));
        return true;
      }
    }
    this.data.custom = [...(this.data.custom || []), stored];
    this.registerStoredEntry(stored, (this.data.custom.length - 1));
    this.scheduleSave();
    this.refreshEntries();
    new Notice(t('已添加入口「{name}」', { name }));
    return true;
  }

  removeCustomEntry(entryId: string): void {
    this.data.custom = (this.data.custom || []).filter((e) => e.id !== entryId);
    this.registry.unregister(entryId);
    for (const rt of this.copies.values()) {
      if ((rt.data.hidden || []).includes(entryId)) {
        rt.data.hidden = (rt.data.hidden || []).filter((id) => id !== entryId);
      }
    }
    this.scheduleSave();
    this.refreshEntries();
  }

  /** 自定义入口改名 / 改副标题 / 改图标与颜色：id、目标、排序都不动 */
  updateCustomEntry(entryId: string, patch: {
    name?: string;
    desc?: string;
    hideDesc?: boolean;
    icon?: string;
    color?: string;
  }): boolean {
    const list = this.data.custom || [];
    const stored = list.find((entry) => entry.id === entryId);
    if (!stored) return false;
    const name = (patch.name ?? stored.name).trim();
    if (!name) return false;

    stored.name = name;
    if (patch.desc !== undefined) stored.desc = patch.desc;
    if (patch.hideDesc !== undefined) stored.hideDesc = patch.hideDesc;
    if (patch.icon !== undefined) stored.icon = patch.icon.trim() || undefined;
    if (patch.color && /^#[0-9a-f]{6}$/i.test(patch.color)) stored.color = patch.color;

    const index = list.indexOf(stored);
    this.registry.unregister(entryId);
    this.registerStoredEntry(stored, index);
    this.scheduleSave();
    this.refreshEntries();
    return true;
  }

  isCustomEntry(entryId: string): boolean {
    return (this.data.custom || []).some((e) => e.id === entryId);
  }

  getCustomEntries(): StoredEntry[] {
    return [...(this.data.custom || [])];
  }

  private loadCustomEntries(): void {
    let migrated = false;
    for (const entry of this.data.custom || []) {
      /* 早期添加层还不知道 EPUB 该用绿书图标：已经落盘的入口在加载时补一次，
         用户不用删掉重加。只改「还是文件默认色/默认图标」的记录，不覆盖自定义。 */
      const path = entry.target?.path || '';
      if (
        entry.target?.kind === 'file'
        && /\.epub$/i.test(path)
        && (!entry.color || entry.color.toLowerCase() === TARGET_COLOR.file.toLowerCase())
      ) {
        entry.color = '#2F9E5F';
        if (!entry.icon || entry.icon === TARGET_ICON.file) entry.icon = 'book';
        migrated = true;
      }
      /* 旧版链接入口拿 obsidian:// 的 action 当名字（open），副标题也存整条 URL。
         加载时换成「复习笔记」「库内笔记 · 复习笔记」；用户自己起的名字 / 写的说明不动。 */
      if (entry.target?.kind === 'link' && entry.target.url) {
        const url = entry.target.url;
        if (isMachineLinkName(entry.name, url)) {
          const friendly = nameFromLink(url);
          if (friendly && friendly !== entry.name) {
            entry.name = friendly;
            migrated = true;
          }
        }
        if (!entry.hideDesc && (!entry.desc || isUrlText(entry.desc))) {
          const friendly = descFromLink(url);
          if (friendly && friendly !== entry.desc) {
            entry.desc = friendly;
            migrated = true;
          }
        }
      }
    }
    if (this.mergeDuplicateLinkEntries()) migrated = true;
    if (this.mergeDuplicateCommandEntries()) migrated = true;
    (this.data.custom || []).forEach((entry, index) => this.registerStoredEntry(entry, index));
    if (migrated) this.scheduleSave();
  }

  /** 同一条链接被反复粘贴时只留一条；副本显隐、全局排序、最近记录一起收口 */
  private mergeDuplicateLinkEntries(): boolean {
    const seen = new Map<string, DuplicateEntryGroup>();
    const next: StoredEntry[] = [];
    for (const entry of this.data.custom || []) {
      const url = entry.target?.kind === 'link' ? (entry.target.url || '').trim() : '';
      if (!url) {
        next.push(entry);
        continue;
      }
      const key = this.linkMergeKey(url);
      const group = seen.get(key);
      if (!group) {
        seen.set(key, { keep: entry, dropped: [] });
        next.push(entry);
        continue;
      }
      this.mergeLinkEntry(group.keep, entry, url);
      group.dropped.push(entry);
    }

    const groups = [...seen.values()].filter((g) => g.dropped.length > 0);
    return this.applyMergedEntryGroups(next, groups);
  }

  /** 同一条命令被反复添加时只留一条；保留第一条，后来条目的自定义信息补进来 */
  private mergeDuplicateCommandEntries(): boolean {
    const seen = new Map<string, DuplicateEntryGroup>();
    const next: StoredEntry[] = [];
    for (const entry of this.data.custom || []) {
      const command = entry.target?.kind === 'command' ? (entry.target.command || '').trim() : '';
      if (!command) {
        next.push(entry);
        continue;
      }
      const group = seen.get(command);
      if (!group) {
        seen.set(command, { keep: entry, dropped: [] });
        next.push(entry);
        continue;
      }
      this.mergeCommandEntry(group.keep, entry, command);
      group.dropped.push(entry);
    }
    const groups = [...seen.values()].filter((g) => g.dropped.length > 0);
    return this.applyMergedEntryGroups(next, groups);
  }

  /** 合并后统一收口：自定义列表、副本显隐、全局排序、最近记录 */
  private applyMergedEntryGroups(next: StoredEntry[], groups: DuplicateEntryGroup[]): boolean {
    if (!groups.length) return false;

    this.data.custom = next;
    const removed = new Set<string>();
    for (const g of groups) for (const e of g.dropped) removed.add(e.id);

    for (const copy of this.data.copies || []) {
      const hidden = new Set(copy.hidden || []);
      for (const g of groups) {
        const ids = [g.keep.id, ...g.dropped.map((e) => e.id)];
        const anyVisible = ids.some((id) => !hidden.has(id));
        ids.forEach((id) => hidden.delete(id));
        /* 这一份副本里全被藏起来了才继续藏；只要有一条显示着，合并后就保持显示 */
        if (!anyVisible) hidden.add(g.keep.id);
      }
      copy.hidden = [...hidden];
    }

    if (this.data.entryOrder?.length) {
      this.data.entryOrder = this.data.entryOrder.filter((id) => !removed.has(id));
    }

    if (this.data.recent?.length) {
      const latest = new Map<string, number>();
      for (const g of groups) {
        for (const e of g.dropped) {
          const hit = this.data.recent.find((r) => r.id === e.id);
          if (hit) latest.set(g.keep.id, Math.max(latest.get(g.keep.id) || 0, hit.at));
        }
      }
      this.data.recent = this.data.recent.filter((r) => !removed.has(r.id));
      for (const [id, at] of latest) {
        const existing = this.data.recent.find((r) => r.id === id);
        if (existing) existing.at = Math.max(existing.at, at);
        else this.data.recent.push({ id, at });
      }
      this.data.recent = this.data.recent.sort((a, b) => b.at - a.at).slice(0, 16);
    }
    return true;
  }

  /** 命令名以 Obsidian 当前命令表为准；命令已卸载时返回空串 */
  private commandName(command: string): string {
    const api = (this.app as unknown as { commands?: { commands?: Record<string, { name?: unknown }> } }).commands;
    const name = api?.commands?.[command]?.name;
    return typeof name === 'string' ? name : '';
  }

  /** 保留第一条；后来那条如果是用户改过的名字 / 说明，就补到保留项上 */
  private mergeCommandEntry(into: StoredEntry, from: StoredEntry, command: string): void {
    const defaultName = this.commandName(command);
    const intoName = (into.name || '').trim();
    const fromName = (from.name || '').trim();
    if (fromName && fromName !== defaultName && (!intoName || intoName === defaultName)) {
      into.name = from.name;
    }
    const defaultDesc = command;
    const intoDesc = (into.desc || '').trim();
    const fromDesc = (from.desc || '').trim();
    if (fromDesc && fromDesc !== defaultDesc && (!intoDesc || intoDesc === defaultDesc)) {
      into.desc = from.desc;
    }
    if (!into.icon && from.icon) into.icon = from.icon;
    if (!into.color && from.color) into.color = from.color;
  }

  /** 同一条链接的合并键：obsidian:// 按动作 + 库 + 解码后的笔记路径比较，避免编码差异 */
  private linkMergeKey(url: string): string {
    const info = linkInfoOf(url);
    if (info?.scheme === 'obsidian') {
      return `obsidian://${info.action.toLowerCase()}?vault=${info.vault}&file=${info.file}`;
    }
    return url;
  }

  /** 保留第一条；后来那条如果带用户自己起的名字 / 说明 / 图标，就补到保留项上 */
  private mergeLinkEntry(into: StoredEntry, from: StoredEntry, url: string): void {
    const defaultName = nameFromLink(url);
    const defaultDesc = descFromLink(url);
    const intoName = (into.name || '').trim();
    const fromName = (from.name || '').trim();
    if (fromName && fromName !== defaultName && (!intoName || intoName === defaultName)) {
      into.name = from.name;
    }
    const intoDesc = (into.desc || '').trim();
    const fromDesc = (from.desc || '').trim();
    if (
      !into.hideDesc
      && fromDesc
      && fromDesc !== defaultDesc
      && (!intoDesc || intoDesc === defaultDesc || isUrlText(intoDesc))
    ) {
      into.desc = from.desc;
    }
    if (!into.icon && from.icon) into.icon = from.icon;
    if (!into.color && from.color) into.color = from.color;
  }

  private registerStoredEntry(entry: StoredEntry, index: number): void {
    this.registry.register({
      id: entry.id,
      name: entry.name,
      icon: entry.icon || TARGET_ICON[entry.target.kind],
      color: entry.color || TARGET_COLOR[entry.target.kind],
      desc: entry.desc,
      hideDesc: entry.hideDesc,
      target: entry.target,
      owner: 'user',
      order: CUSTOM_ORDER + index,
    });
  }

  /** 设置页「添加入口」：先选文件，再落进纸感添加层 */
  pickFileForEntry(_onAdded?: () => void): void {
    new FileSuggestModal(this.app, (file) => {
      this.activeRuntime()?.paper.openAddForPath(file.path);
    }).open();
  }

  /* ---------------- 内置三个配套插件 ---------------- */

  /** 三条内置入口：名字 / 图标 / 命令固定，状态异步补上（先渲染，读完再灰） */
  private registerCompanions(): void {
    COMPANIONS.forEach((spec) => {
      this.registry.register({
        id: spec.id,
        name: t(spec.entryName),
        icon: spec.icon,
        color: COMPANION_COLOR[spec.id],
        desc: t(spec.desc),
        owner: 'companion',
        order: COMPANION_ORDER[spec.id] ?? 900,
        run: () => void this.openCompanion(spec),
      });
    });
  }

  /** BZ 本体 16 个内容首页入口：不看装没装，固定占位；没装时行尾标「未安装」 */
  private registerBzDomains(): void {
    Object.entries(KNOWN_ENTRIES).forEach(([id, known]) => {
      this.registry.register({
        id,
        name: t(known.name),
        icon: known.icon,
        color: known.color,
        desc: '',
        command: id,
        owner: 'bz',
        order: known.order,
        run: () => void this.openBzDomain(id),
      });
    });
  }

  /** 是不是 bz 本体的那 16 条内置域入口（手动入口/外部注册同 id 不算） */
  private isBzDomainEntry(entry: BzHomeEntry): boolean {
    return entry.owner === 'bz' && !!knownOf(entry.id);
  }

  /**
   * 设置页「入口」用：BZ 内置入口当前状态（含 3 个配套插件与 bz 本体 16 个功能）。
   * 非 BZ 内置入口或状态尚未刷新时返回 null，按普通入口显示。
   */
  bzEntryStatus(entry: BzHomeEntry): 'missing' | 'disabled' | 'ready' | null {
    if (companionOf(entry.id)) {
      const state = this.companionStates.get(entry.id);
      if (!state) return null;
      if (!isCompanionHealthy(state)) return 'missing';
      return state.enabled ? 'ready' : 'disabled';
    }
    if (this.isBzDomainEntry(entry)) {
      if (!this.bzState) return null;
      if (!isCompanionHealthy(this.bzState)) return 'missing';
      return this.bzState.enabled ? 'ready' : 'disabled';
    }
    return null;
  }

  /** 行尾灰字：内置插件看安装状态；内容入口优先用自定义说明，没写才标类型 */
  private badgeOf(entry: BzHomeEntry): string {
    const spec = companionOf(entry.id);
    if (spec) {
      const state = this.companionStates.get(entry.id);
      if (!state) return t(spec.desc);
      if (!isCompanionHealthy(state)) return t('未安装');
      if (!state.enabled) return t('未启用');
      return t(spec.desc);
    }
    if (this.isBzDomainEntry(entry)) {
      if (!this.bzState) return '';
      if (!isCompanionHealthy(this.bzState)) return t('未安装');
      if (!this.bzState.enabled) return t('未启用');
    }
    if (entry.hideDesc) return '';
    /* 目标没了：先说「已失效」，别让人点了才知道 */
    if (!this.targetAlive(entry)) return t('已失效');
    const desc = (entry.desc || '').trim();
    if (desc) return desc;
    return badgeOfTarget(entry);
  }

  /** 该入口对应的插件是不是半装（目录在、manifest 坏了）：徽章仍是未安装，悬停换成重新安装 */
  private entryBroken(entry: BzHomeEntry): boolean {
    if (companionOf(entry.id)) return this.companionStates.get(entry.id)?.broken === true;
    if (this.isBzDomainEntry(entry)) return this.bzState?.broken === true;
    return false;
  }

  /** 徽章状态色：未安装琥珀 / 未启用灰 / 自定义入口失效灰；其余内容入口不着色 */
  private badgeKind(entry: BzHomeEntry): BadgeKind {
    if (companionOf(entry.id)) {
      const state = this.companionStates.get(entry.id);
      if (!state) return undefined;
      if (!isCompanionHealthy(state)) return 'warn';
      if (!state.enabled) return 'off';
      // 配套入口只有 run 回调、没有命令 target，状态健康启用就是可用，不能再查 targetAlive
      return undefined;
    }
    if (this.isBzDomainEntry(entry)) {
      if (!this.bzState) return undefined;
      if (!isCompanionHealthy(this.bzState)) return 'warn';
      if (!this.bzState.enabled) return 'off';
      return this.targetAlive(entry) ? undefined : 'off';
    }
    if (this.targetAlive(entry)) return undefined;
    // 自定义入口的笔记被删 / 改名：不是「未启用」，点击弹修复窗（删掉 / 重新指定）
    return this.isCustomEntry(entry.id) ? 'dead' : 'off';
  }

  /** hover 行时徽章换成的下一步文案 */
  private badgeAction(entry: BzHomeEntry): string | undefined {
    const kind = this.badgeKind(entry);
    if (kind === 'warn') return this.entryBroken(entry) ? t('点击重新安装 →') : t('点击安装 →');
    if (kind === 'off') return t('点击启用 →');
    if (kind === 'dead') return t('点击修复 →');
    return undefined;
  }

  /** 只有「没装好」才灰（装了但禁用着不灰，与 bz 首页同判据） */
  private isDim(entry: BzHomeEntry): boolean {
    if (companionOf(entry.id)) {
      const state = this.companionStates.get(entry.id);
      return !!state && !isCompanionHealthy(state);
    }
    if (this.isBzDomainEntry(entry)) {
      if (!this.bzState) return false;
      if (!isCompanionHealthy(this.bzState)) return true;
      if (!this.bzState.enabled) return false;
    }
    return !this.targetAlive(entry);
  }

  /** 目标还在不在：命令查命令表、文件查库、链接始终算在、功能入口查入口表 */
  private targetAlive(entry: BzHomeEntry): boolean {
    // 自动发现的 BZ 入口只带扁平 command、没有 target：走 targetOf 回退，否则全被误判失效
    const target = targetOf(entry);
    if (!target) return false;
    if (target.kind === 'link') return !!target.url;
    if (target.kind === 'command') {
      const commands = (this.app as unknown as {
        commands?: { commands?: Record<string, unknown> };
      }).commands;
      if (!commands?.commands) return true;
      return !!target.command && !!commands.commands[target.command];
    }
    if (target.kind === 'entry') return !!target.entryId && !!this.getEntry(target.entryId);
    return !!target.path && !!this.app.vault.getAbstractFileByPath(target.path);
  }

  /** 彩点口径：今天有动静的入口才落色（读书/复习有可继续的内容，日记本就是今天） */
  private hotOf(entry: BzHomeEntry): boolean {
    if (entry.id === 'bz-diary-open') return !this.isDim(entry);
    if (entry.id === 'bz-reader' || entry.id === 'bz-review') return !this.isDim(entry);
    return false;
  }

  private pushRecent(id: string): void {
    if (!this.recordTimeline) return;
    const list = (this.data.recent || []).filter((r) => r.id !== id);
    list.unshift({ id, at: Date.now() });
    this.data.recent = list.slice(0, 16);
    this.scheduleSave();
    // 域动作落盘有延迟：打开入口后等一拍再补一轮，读到就换成动作级
    this.scheduleTimelineRefreshAfterAction();
  }

  /** 「最近」：按这份副本可见的入口过滤，最多 4 条 */
  private recentFor(copyId: string): PanelRecent[] {
    const visible = new Map(this.entriesFor(copyId).map((e) => [e.id, e]));
    const out: PanelRecent[] = [];
    for (const r of [...(this.data.recent || [])].sort((a, b) => b.at - a.at)) {
      const entry = visible.get(r.id);
      if (!entry) continue;
      out.push({ entry, time: this.relativeTime(r.at) });
      if (out.length >= 4) break;
    }
    return out;
  }

  private relativeTime(at: number): string {
    const now = Date.now();
    const min = Math.floor(Math.max(0, now - at) / 60000);
    if (min < 1) return t('刚刚');
    if (min < 60) return t('{n} 分钟前', { n: min });
    const today = new Date();
    const startToday = new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime();
    if (at >= startToday) return t('{n} 小时前', { n: Math.max(1, Math.floor(min / 60)) });
    if (at >= startToday - 86400000) return t('昨天');
    const days = Math.floor((startToday - at) / 86400000);
    if (days < 7) {
      return locale() === 'en'
        ? ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][new Date(at).getDay()]
        : t('周{wd}', { wd: '日一二三四五六'[new Date(at).getDay()] });
    }
    if (days < 14) return t('上周');
    return t('{n} 周前', { n: Math.floor(days / 7) });
  }

  /** 时间线：动态现算的 L2 优先；没有数据时回退本机打开记录（L1），正文不搬 */
  private timelineFor(copyId: string): PanelTimelineItem[] {
    if (!this.recordTimeline) return [];
    const dynamic = this.timeline?.items() ?? [];
    // 还在后台汇入：先让面板显示「正在汇入…」，不要先闪一段 L1 再被顶掉
    const pending = this.timeline?.isPending || (this.timeline && !this.timeline.hasRun);
    const base = dynamic.length ? dynamic : pending ? [] : this.recentTimeline(copyId);
    const actions = this.wbActions.get(copyId) ?? [];
    return [...actions, ...base];
  }

  private recentTimeline(copyId: string): PanelTimelineItem[] {
    const visible = new Map(this.entriesFor(copyId).map((e) => [e.id, e]));
    const cutoff = Date.now() - this.timelineDays * 86400000;
    const out: PanelTimelineItem[] = [];
    for (const r of [...(this.data.recent || [])].sort((a, b) => b.at - a.at)) {
      if (r.at < cutoff) continue;
      const entry = visible.get(r.id);
      if (!entry) continue;
      const target = targetOf(entry);
      const verb = target?.kind === 'command' || target?.kind === 'script' ? t('运行') : t('打开');
      out.push({
        day: this.timelineDay(r.at),
        time: this.timelineTime(r.at),
        name: entry.name,
        title: verb,
        sub: entry.hideDesc ? t('入口') : (badgeOfTarget(entry) || entry.desc || t('入口')),
        color: entry.color || (target ? TARGET_COLOR[target.kind] : undefined),
        at: r.at,
      });
      if (out.length >= 18) break;
    }
    return out;
  }

  /** 设置页导出用：当前实际显示的时间线（有现算结果就是 L2） */
  timelineRecords(): PanelTimelineItem[] {
    return this.timelineFor(this.activeId);
  }

  private timelineTime(at: number): string {
    const d = new Date(at);
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    if (at >= today) return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
    if (at >= today - 86400000) return t('昨天');
    return t('{m}月{d}日', { m: d.getMonth() + 1, d: d.getDate() });
  }

  private timelineDay(at: number): string {
    const d = new Date(at);
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    if (at >= today) return t('今天');
    if (at >= today - 86400000) return t('昨天');
    return t('{m}月{d}日', { m: d.getMonth() + 1, d: d.getDate() });
  }

  private timelineLevel(): string {
    if (!this.recordTimeline) return t('L1 · 打开记录');
    return (this.timeline?.items().length ?? 0) > 0 ? t('L2 · 动作级') : t('L1 · 打开记录');
  }

  /** 面板 show 时催一次：会话缓存立即用，没有才在后台现算 */
  private kickTimeline(): void {
    if (!this.recordTimeline) return;
    this.timeline?.kick();
  }

  /** 时间线有变化（某域算完 / 全部算完 / 清空）：可见面板只补时间线，不整份重画 */
  private onTimelineChange(): void {
    this.refreshTimeline();
    this.refreshMeta();
  }

  /** 布局就绪后闲时预热：用户点开面板时大概率已经有会话缓存 */
  private warmTimeline(): void {
    if (!this.recordTimeline) return;
    const run = (): void => {
      if (this.recordTimeline) void this.timeline?.refresh(false);
    };
    const idle = (window as unknown as { requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number }).requestIdleCallback;
    if (typeof idle === 'function') idle(run, { timeout: 1200 });
    else window.setTimeout(run, 1200);
  }

  /** 库内 md 变了：标脏；面板正好开着就等输入停下来再补一轮 */
  private invalidateTimeline(): void {
    if (!this.timeline) return;
    this.timeline.invalidate();
    if (this.timelineInvalidateTimer !== null) window.clearTimeout(this.timelineInvalidateTimer);
    this.timelineInvalidateTimer = window.setTimeout(() => {
      this.timelineInvalidateTimer = null;
      if (this.recordTimeline && this.anyPanelVisible()) void this.timeline?.refresh(false);
    }, 2500);
  }

  private anyPanelVisible(): boolean {
    for (const rt of this.copies.values()) {
      if (rt.host.isVisible()) return true;
    }
    return false;
  }

  /** 点过入口后域数据可能稍后才落盘：等一拍再补一轮，别让时间线停在打开动作 */
  private scheduleTimelineRefreshAfterAction(): void {
    if (this.timelineRefreshTimer !== null) window.clearTimeout(this.timelineRefreshTimer);
    this.timelineRefreshTimer = window.setTimeout(() => {
      this.timelineRefreshTimer = null;
      this.timeline?.invalidate();
      void this.timeline?.refresh(true);
    }, 1500);
  }

  resetSplit(copyId: string): void {
    this.setCopySplit(copyId, 0.46);
  }

  /** 导出副本布局：只带副本名、形态、位置、尺寸、显隐、图标、颜色、分栏 */
  copyLayout(onlyId?: string): CopyLayoutFile {
    const list = onlyId
      ? [this.getCopyData(onlyId)]
      : [...this.copies.values()].map((rt) => rt.data);
    const copies: CopyLayoutItem[] = list.map((data) => {
      const out: CopyLayoutItem = { name: data.name, kind: data.kind || 'float' };
      if (data.float) out.float = { x: data.float.x, y: data.float.y };
      if (data.floatSize) out.floatSize = { w: data.floatSize.w, h: data.floatSize.h };
      if (data.hidden?.length) out.hidden = [...data.hidden];
      if (data.icon) out.icon = data.icon;
      if (data.color) out.color = data.color;
      if (typeof data.split === 'number') out.split = data.split;
      return out;
    });
    return {
      app: 'bz home',
      kind: 'copies',
      version: 1,
      exportedAt: new Date().toISOString(),
      mainName: this.copyName(this.mainCopyId),
      copies,
    };
  }

  /**
   * 导入副本布局：按名字合并。同名副本更新配置，其余新增；新副本一律先关着，
   * 不替用户一次性打开一屏面板。返回新增 / 更新数量或给用户看的错误文案。
   */
  importCopyLayout(raw: unknown): { added: number; updated: number; error?: string } {
    const obj = raw as Partial<CopyLayoutFile> | null;
    if (!obj || typeof obj !== 'object' || !Array.isArray(obj.copies)) {
      return { added: 0, updated: 0, error: t('JSON 文件格式不对') };
    }
    if (obj.kind && obj.kind !== 'copies') {
      return { added: 0, updated: 0, error: t('JSON 文件格式不对') };
    }
    const items = obj.copies.slice(0, 24);
    if (!items.length) return { added: 0, updated: 0, error: t('没有可导入的副本') };

    const seen = new Set<string>();
    const normalized: Array<{ name: string; item: CopyLayoutItem }> = [];
    for (const item of items) {
      const name = String(item?.name ?? '').replace(/\s+/g, ' ').trim();
      if (!name || [...name].length > 20) return { added: 0, updated: 0, error: t('布局里有非法副本名') };
      const key = name.toLocaleLowerCase();
      if (seen.has(key)) return { added: 0, updated: 0, error: t('布局里有重名副本') };
      seen.add(key);
      normalized.push({ name, item });
    }

    const existing = new Map<string, CopyRuntime>();
    for (const rt of this.copies.values()) existing.set(rt.data.name.trim().toLocaleLowerCase(), rt);

    let added = 0;
    let updated = 0;
    for (const { name, item } of normalized) {
      const kind = typeof item.kind === 'string' && Object.prototype.hasOwnProperty.call(KIND_NAME, item.kind)
        ? item.kind as HostKind
        : 'float';
      const float = item.float && Number.isFinite(item.float.x) && Number.isFinite(item.float.y)
        ? { x: item.float.x, y: item.float.y }
        : null;
      const size = item.floatSize && Number.isFinite(item.floatSize.w) && Number.isFinite(item.floatSize.h)
        && item.floatSize.w >= 300 && item.floatSize.h >= 260
        ? { w: Math.round(item.floatSize.w), h: Math.round(item.floatSize.h) }
        : null;
      const hidden = Array.isArray(item.hidden) ? item.hidden.filter((id): id is string => typeof id === 'string') : [];
      const icon = typeof item.icon === 'string' ? item.icon.trim() : '';
      const color = typeof item.color === 'string' && /^#[0-9a-f]{6}$/i.test(item.color) ? item.color : '';
      const split = typeof item.split === 'number' && Number.isFinite(item.split)
        ? Math.min(0.8, Math.max(0.2, item.split))
        : undefined;
      const hit = existing.get(name.toLocaleLowerCase());
      if (hit) {
        hit.data.kind = kind;
        hit.data.float = float;
        hit.data.floatSize = size;
        hit.data.hidden = hidden;
        if (icon) hit.data.icon = icon; else delete hit.data.icon;
        if (color) hit.data.color = color; else delete hit.data.color;
        if (typeof split === 'number') hit.data.split = split;
        hit.panel.setCopyName(name);
        if (typeof split === 'number') hit.panel.setSplit(split);
        hit.host.setKind(kind);
        hit.host.setFloatSize(size);
        hit.host.refreshIconTrigger();
        hit.panel.render();
        updated += 1;
      } else {
        const copy: CopyData = {
          id: this.newCopyId(),
          name: this.uniqueName(name),
          kind,
          float,
          floatSize: size,
          open: false,
          hidden,
          split: split ?? 0.46,
        };
        if (icon) copy.icon = icon;
        if (color) copy.color = color;
        const rt = this.createRuntimeAfterInsert(copy);
        rt.panel.setSplit(split ?? 0.46);
        rt.host.setKind(kind);
        added += 1;
      }
    }

    const mainName = String(obj.mainName ?? '').trim().toLocaleLowerCase();
    if (mainName) {
      for (const rt of this.copies.values()) {
        if (rt.data.name.trim().toLocaleLowerCase() === mainName) {
          this.setMainCopy(rt.data.id);
          break;
        }
      }
    }
    this.refreshEntries();
    this.scheduleSave();
    this.refreshSettingsLayers();
    return { added, updated };
  }

  /** 灵动岛等缩略宿主用：今天有动静的入口数 */
  hotCount(copyId?: string): number {
    if (!this.recordTimeline || !this.timeline) return 0;
    if (this.timeline.hasData) return this.timeline.hotCount();
    if (this.timeline.isPending || !this.timeline.hasRun) return 0;
    return this.entriesFor(copyId || this.activeId).filter((e) => this.hotOf(e)).length;
  }

  /**
   * 灵动岛空闲小组件（今天）：只读 bz home 自己的记录——
   * 入口打开次数（data.recent）与时间线；不读别的插件的私有数据，
   * 所以域卡给的是「今天从首页打开了几次」+「最近一次什么时候」，
   * 而不是「读了 3 分钟 / 待复习 8 条」那种业务量。
   */
  islandIdleSummary(copyId: string): IslandIdleSummary {
    const start = new Date();
    start.setHours(0, 0, 0, 0);
    const dayStart = start.getTime();
    const opens = [...(this.data.recent || [])]
      .filter((r) => r.at >= dayStart)
      .sort((a, b) => b.at - a.at);
    const visible = new Map(this.entriesFor(copyId).map((e) => [e.id, e]));

    const domains = ISLAND_IDLE_DOMAINS.map((d) => {
      const hits = opens.filter((r) => r.id === d.key);
      const last = hits[0];
      return {
        key: d.key,
        name: t(d.name),
        icon: d.icon,
        color: d.color,
        meta: hits.length ? t('{n} 次', { n: hits.length }) : '—',
        sub: last ? t('{time} 打开', { time: this.timelineTime(last.at) }) : t('安静'),
        live: hits.length > 0,
      };
    });

    const dynamic = this.timelineFor(copyId).slice(0, 2);
    const recent = dynamic.length
      ? dynamic.map((it) => ({
          text: it.title,
          sub: it.name,
          time: it.time,
          color: it.color || '#C9A46B',
        }))
      : opens.slice(0, 2).map((r) => {
          const entry = visible.get(r.id);
          return {
            text: t('打开 {name}', { name: entry?.name || r.id }),
            sub: t('入口'),
            time: this.timelineTime(r.at),
            color: entry?.color || '#C9A46B',
          };
        });

    /* 头部口径要和卡片一致：卡片有动静但时间线 hotCount 是 0 时，不能写「还没有动静」 */
    const liveCount = domains.filter((d) => d.live).length;
    const hot = Math.max(this.hotCount(copyId), liveCount);
    const now = new Date();
    const date = locale() === 'en'
      ? `${now.getMonth() + 1}.${now.getDate()} ${['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][now.getDay()]}`
      : `${now.getMonth() + 1}.${now.getDate()} 周${'日一二三四五六'[now.getDay()]}`;
    return {
      empty: !domains.some((d) => d.live) && recent.length === 0,
      date,
      sub: `${date} · ${hot > 0 ? t('{n} 个域有动静', { n: hot }) : t('还没有动静')}`,
      domains,
      recent,
    };
  }

  private runQuick(kind: QuickKind): void {
    if (kind === 'settings') {
      this.activeRuntime()?.paper.openSettings('general');
      return;
    }
    if (kind === 'search') {
      const ok = this.execCommand('global-search:open');
      if (!ok) new Notice(t('全局搜索没有启用'));
      return;
    }
    void this.createQuickNote();
  }

  private execCommand(id: string): boolean {
    try {
      const commands = (this.app as unknown as {
        commands?: { executeCommandById?: (id: string) => unknown };
      }).commands;
      return commands?.executeCommandById?.(id) !== false;
    } catch {
      return false;
    }
  }

  private async createQuickNote(): Promise<void> {
    const folder = this.app.workspace.getActiveFile()?.parent?.path || '';
    const base = folder ? `${folder}/${t('未命名')}` : t('未命名');
    let path = `${base}.md`;
    let n = 1;
    while (this.app.vault.getAbstractFileByPath(path)) path = `${base} ${++n}.md`;
    try {
      const file = await this.app.vault.create(path, '');
      await this.app.workspace.getLeaf('tab').openFile(file);
    } catch (e) {
      new Notice(t('新建笔记失败：{err}', { err: String((e as Error)?.message || e) }));
    }
  }

  /** 入口列顶提示条：bz 本体没装 / 没启用时给一条直达安装或启用的入口（配套三件套缺不触发） */
  private entryNotice(): PanelNotice | null {
    const st = this.bzState;
    if (!st) return null;
    const n = Object.keys(KNOWN_ENTRIES).length;
    if (!isCompanionHealthy(st)) {
      return {
        kind: 'missing',
        title: t('bz 还没装'),
        desc: t('装好 bz 后，{n} 个功能入口会亮起来', { n }),
        action: t('安装 bz'),
      };
    }
    if (!st.enabled) {
      return {
        kind: 'disabled',
        title: t('bz 未启用'),
        desc: t('启用后，{n} 个功能入口就能用', { n }),
        action: t('启用 bz'),
      };
    }
    return null;
  }

  /** 点提示条：没装 → bz 安装窗（装完留在原地）；未启用 → 启用 bz 并刷新入口 */
  private async entryNoticeAction(): Promise<void> {
    if (this.enabling.has('__bz-notice__')) return;
    this.enabling.add('__bz-notice__');
    try {
      const spec = BZ_PLUGIN;
      let state: CompanionState;
      try {
        state = await readCompanionState(this.app, spec);
        this.bzState = state;
      } catch {
        state = this.bzState ?? { id: spec.id, dir: '', installed: false, version: '', enabled: false, broken: false };
      }
      if (!isCompanionHealthy(state)) {
        new CompanionInstallModal({
          app: this.app,
          spec,
          broken: state.broken,
          stay: true,
          onInstalled: async () => {
            this.companionRefreshAt = 0;
            await this.refreshCompanions();
            new Notice(t('bz 已装好，{n} 个功能入口已亮起', { n: Object.keys(KNOWN_ENTRIES).length }));
          },
        }).open();
        return;
      }
      if (!state.enabled) {
        const ok = await enableCompanion(this.app, spec);
        if (!ok) {
          new Notice(t('{name} 已安装，但没能自动启用：到「设置 → 第三方插件」里启用', { name: spec.name }));
          return;
        }
        this.companionRefreshAt = 0;
        await this.refreshCompanions();
        new Notice(t('已启用 bz'));
      }
    } finally {
      this.enabling.delete('__bz-notice__');
    }
  }

  /** 读三个插件的本机状态（读盘失败保持现状，点入口时会 fresh 重查） */
  private async refreshCompanions(): Promise<void> {
    await Promise.all(COMPANIONS.map(async (spec) => {
      try {
        this.companionStates.set(spec.id, await readCompanionState(this.app, spec));
      } catch {
        /* 单个失败不连累另外两个 */
      }
    }));
    try {
      this.bzState = await readCompanionState(this.app, BZ_PLUGIN);
    } catch {
      /* 读盘失败保持上次状态 */
    }
    this.refreshEntries();
    this.refreshMeta();
    for (const rt of this.copies.values()) rt.panel.refreshWorkbench();
  }

  /** 工作台卡片的引导动作：缺插件装、未启用启、付费锁打开对方激活；装好启用后留在工作台 */
  private async openWorkbenchGuide(domain: Domain, openIfReady: boolean): Promise<void> {
    if (domain === 'home') return;
    const spec = domain === 'bz' ? BZ_PLUGIN : companionOf(`bz-${domain}`);
    if (!spec) return;
    let state: CompanionState;
    try {
      state = await readCompanionState(this.app, spec);
    } catch {
      state = this.companionStates.get(spec.id)
        ?? { id: spec.id, dir: '', installed: false, version: '', enabled: false, broken: false };
    }
    if (domain === 'bz') this.bzState = state;
    else this.companionStates.set(spec.id, state);
    const loaded = !!(this.app as unknown as { plugins?: { plugins?: Record<string, unknown> } })
      .plugins?.plugins?.[spec.id];
    if (isCompanionHealthy(state) && state.enabled && loaded) {
      if (openIfReady) await this.launchCompanion(spec);
      else new Notice(t('{name} 已就绪，现在可以直接点卡片', { name: spec.name }));
      return;
    }
    if (!isCompanionHealthy(state)) {
      new CompanionInstallModal({
        app: this.app,
        spec,
        broken: state.broken,
        stay: true,
        onInstalled: () => this.afterWorkbenchInstall(spec),
      }).open();
      return;
    }
    const ok = await enableCompanion(this.app, spec);
    if (!ok) {
      new Notice(t('{name} 已安装，但没能自动启用：到「设置 → 第三方插件」里启用', { name: spec.name }));
      return;
    }
    await this.afterWorkbenchInstall(spec);
  }

  /** 工作台引导装好 / 启用后：刷新状态与卡片，留在工作台不跳转 */
  private async afterWorkbenchInstall(spec: CompanionSpec): Promise<void> {
    this.companionRefreshAt = 0;
    await this.refreshCompanions();
    new Notice(t('{name} 已就绪，工作台卡片已联动', { name: spec.name }));
  }

  /** 面板每次显示时补一次状态（安装 / 启用后不必重开插件）；4 秒内不重复读盘 */
  refreshCompanionStates(): void {
    const now = Date.now();
    if (now - this.companionRefreshAt < 4000) return;
    this.companionRefreshAt = now;
    // 顺带补扫入口：用户可能在面板关着的时候启用了别的插件
    const added = this.registry.discover(this.app, new Set(COMPANIONS.map((spec) => spec.command)));
    if (added > 0) this.refreshEntries();
    void this.refreshCompanions();
  }

  /** 点内置入口：没装 → 安装窗；装了没启用 → 先启用；再执行对方命令 */
  private async openCompanion(spec: CompanionSpec): Promise<void> {
    let state: CompanionState;
    try {
      state = await readCompanionState(this.app, spec);
      this.companionStates.set(spec.id, state);
    } catch {
      state = { id: spec.id, dir: '', installed: false, version: '', enabled: false, broken: false };
    }
    if (!isCompanionHealthy(state)) {
      this.hideForLaunch();
      new CompanionInstallModal({
        app: this.app,
        spec,
        broken: state.broken,
        onInstalled: () => this.launchCompanion(spec),
      }).open();
      return;
    }
    // 「开关写着开、实例其实没加载」也要走一遍启用（真机实测会碰到）
    const loaded = !!(this.app as unknown as { plugins?: { plugins?: Record<string, unknown> } })
      .plugins?.plugins?.[spec.id];
    if (!state.enabled || !loaded) {
      if (this.enabling.has(spec.id)) return;
      this.enabling.add(spec.id);
      this.refreshEntries();
      let ok = false;
      try {
        ok = await enableCompanion(this.app, spec);
      } finally {
        this.enabling.delete(spec.id);
        this.refreshEntries();
      }
      if (!ok) {
        new Notice(t('{name} 已安装，但没能自动启用：到「设置 → 第三方插件」里启用', { name: spec.name }));
        return;
      }
      new Notice(t('已启用「{name}」，正在打开…', { name: t(spec.entryName) }));
      void this.refreshCompanions();
    }
    await this.launchCompanion(spec);
  }

  /** 让位 → 等对方命令注册 → 执行 */
  private async launchCompanion(spec: CompanionSpec): Promise<void> {
    this.hideForLaunch();
    const ready = await waitForCommand(this.app, spec.command, COMMAND_WAIT_MS);
    if (!ready) {
      new Notice(t('{name} 已就绪，但主面板没能自动打开：从它自己的侧边栏图标或命令面板进入', { name: spec.name }));
      return;
    }
    try {
      const commands = (this.app as unknown as { commands: { executeCommandById: (id: string) => unknown } }).commands;
      commands.executeCommandById(spec.command);
    } catch (e) {
      new Notice(t('打开 {name} 失败：{err}', { name: spec.name, err: String((e as Error)?.message || e) }));
    }
  }

  private hideForLaunch(): void {
    this.activeRuntime()?.host.close({ remember: false });
  }

  /* ---------------- BZ 本体十六个域入口 ---------------- */

  /** 点 BZ 本体入口：没装 → bz 安装窗；装了没启用 → 先启用；再执行所点的那条域命令 */
  private async openBzDomain(id: string): Promise<void> {
    const entry = this.registry.get(id);
    if (!entry) return;
    let state: CompanionState;
    try {
      state = await readCompanionState(this.app, BZ_PLUGIN);
      this.bzState = state;
    } catch {
      state = { id: BZ_PLUGIN.id, dir: '', installed: false, version: '', enabled: false, broken: false };
    }
    if (!isCompanionHealthy(state)) {
      this.hideForLaunch();
      new CompanionInstallModal({
        app: this.app,
        spec: BZ_PLUGIN,
        broken: state.broken,
        onInstalled: () => this.launchBzDomain(entry),
      }).open();
      return;
    }
    const loaded = !!(this.app as unknown as { plugins?: { plugins?: Record<string, unknown> } })
      .plugins?.plugins?.[BZ_PLUGIN.id];
    if (!state.enabled || !loaded) {
      if (this.enabling.has(entry.id)) return;
      this.enabling.add(entry.id);
      this.refreshEntries();
      let ok = false;
      try {
        ok = await enableCompanion(this.app, BZ_PLUGIN);
      } finally {
        this.enabling.delete(entry.id);
        this.refreshEntries();
      }
      if (!ok) {
        new Notice(t('{name} 已安装，但没能自动启用：到「设置 → 第三方插件」里启用', { name: BZ_PLUGIN.name }));
        return;
      }
      new Notice(t('已启用「{name}」，正在打开…', { name: entry.name }));
      void this.refreshCompanions();
      await this.launchBzDomain(entry);
      return;
    }
    // 已装且启用：沿用旧行为，直接执行所点功能的命令，不让位
    const command = entry.command || entry.id;
    if (this.targetAlive(entry)) {
      try {
        const commands = (this.app as unknown as { commands: { executeCommandById: (id: string) => unknown } }).commands;
        commands.executeCommandById(command);
      } catch (e) {
        new Notice(t('执行「{name}」失败：{err}', { name: entry.name, err: String((e as Error)?.message || e) }));
      }
      return;
    }
    await this.launchBzDomain(entry);
  }

  /** 装好 / 启用后让位 → 等所点功能的命令注册 → 执行 */
  private async launchBzDomain(entry: BzHomeEntry): Promise<void> {
    const command = entry.command || entry.id;
    this.hideForLaunch();
    const ready = await waitForCommand(this.app, command, COMMAND_WAIT_MS);
    if (!ready) {
      new Notice(t('{name} 已就绪，但「{domain}」没能自动打开：从它自己的侧边栏图标或命令面板进入', {
        name: BZ_PLUGIN.name,
        domain: entry.name,
      }));
      return;
    }
    try {
      const commands = (this.app as unknown as { commands: { executeCommandById: (id: string) => unknown } }).commands;
      commands.executeCommandById(command);
    } catch (e) {
      new Notice(t('打开 {name} 失败：{err}', { name: entry.name, err: String((e as Error)?.message || e) }));
    }
  }

  /* ---------------- 命令 ---------------- */

  private registerCommands(): void {
    const activeHost = () => this.activeRuntime()?.host;
    const place = (kind: HostKind) => void activeHost()?.place(kind);
    const defs: Array<[string, string, () => void]> = [
      ['open', t('打开主面板'), () => this.copies.get(this.mainCopyId)?.host.reveal()],
      ['place-float', t('停靠：浮窗'), () => place('float')],
      ['place-left', t('停靠：左栏页'), () => place('left')],
      ['place-right', t('停靠：右栏页'), () => place('right')],
      ['place-tab', t('停靠：标签页'), () => place('tab')],
      ['place-bottom', t('停靠：底栏'), () => place('bottom')],
      ['place-island', t('停靠：灵动岛'), () => place('island')],
      ['island-demo', t('灵动岛：演示状态卡'), () => this.pushIslandDemo()],
      ['island-settings', t('灵动岛：设置'), () => this.activeRuntime()?.paper.openSettings('island')],
      ['place-edge-left', t('停靠：左贴边'), () => place('edge-left')],
      ['place-edge-right', t('停靠：右贴边'), () => place('edge-right')],
      ['place-ribbon', t('停靠：图标区'), () => place('ribbon')],
      ['place-statusbar', t('停靠：状态栏'), () => place('statusbar')],
      ['place-header', t('停靠：页眉图标'), () => place('header')],
      ['duplicate-copy', t('复制当前面板'), () => this.duplicateCopy(this.activeId)],
      ['new-copy', t('新建空白面板'), () => {
        const rt = this.createCopy();
        new Notice(t('已新建「{name}」', { name: rt.data.name }));
      }],
      ['next-copy', t('切换下一个面板'), () => {
        const ids = [...this.copies.keys()];
        if (!ids.length) return;
        const i = ids.indexOf(this.activeId);
        const next = ids[(i + 1) % ids.length];
        this.setActiveCopy(next);
        this.copies.get(next)?.host.open();
        new Notice(t('当前面板：{name}', { name: this.copyName(next) }));
      }],
      ['add-entry', t('添加内容入口'), () => this.activeRuntime()?.paper.openAdd()],
      ['add-file-entry', t('添加文件为入口'), () => this.pickFileForEntry()],
      ['add-current-note', t('把当前笔记添加为入口'), () => {
        const file = this.app.workspace.getActiveFile();
        if (!(file instanceof TFile)) {
          new Notice(t('先打开一篇笔记'));
          return;
        }
        this.activeRuntime()?.paper.openAddForPath(file.path);
      }],
      ['takeover', t('切换：bz 首页是否交给 bz home'), () => {
        if (!this.bzPresent()) {
          new Notice(t('这个库里没有 bz，不需要切换'));
          return;
        }
        this.data.takeover = !this.takeoverEnabled;
        this.flushData();
        new Notice(this.data.takeover
          ? t('bz 的首页会直接打开 bz home')
          : t('bz 的首页保持原样'));
      }],
      ['rescan-entries', t('重新扫描入口'), () => {
        const n = this.registry.discover(this.app, new Set(COMPANIONS.map((spec) => spec.command)));
        void this.refreshCompanions();
        this.refreshEntries();
        new Notice(n > 0 ? t('新增 {n} 个入口', { n }) : t('没有发现新入口'));
      }],
    ];
    this.commandIds = [];
    for (const [id, name, callback] of defs) {
      this.addCommand({ id, name, callback });
      this.commandIds.push(id);
    }
  }

  /** 语言切换后命令名要跟着换：先摘掉旧命令，再按当前语言重注册 */
  private reregisterCommands(): void {
    if (!this.commandIds.length) return;
    const commands = (this.app as unknown as { commands?: { removeCommand?: (id: string) => void } }).commands;
    for (const id of this.commandIds) commands?.removeCommand?.(`${this.manifest.id}:${id}`);
    this.commandIds = [];
    this.registerCommands();
  }

  /* ---------------- 数据 ---------------- */

  getData(): PluginData {
    return this.data;
  }

  /** 当前激活记录；旧数据 / 被手改的 data.json 都按未激活处理 */
  activationInfo(): ActivationRecord | null {
    return isActivationRecord(this.data.activation, this.vaultKey()) ? this.data.activation : null;
  }

  /** 库标识：激活记录绑在它上面，复制 data.json 到别的库不生效 */
  private vaultKey(): string {
    const name = this.app.vault.getName();
    return name ? name.slice(0, 80) : 'vault';
  }

  /** 这个库里装了 bz 吗：装了才在激活卡里多那条「检测到 bz」 */
  bzPresent(): boolean {
    const plugins = (this.app as unknown as {
      plugins?: { enabledPlugins?: Set<string> };
    }).plugins;
    return !!plugins?.enabledPlugins?.has?.('bz');
  }

  /** 激活后要不要让 bz 的首页路由直接打开 bz home（bz 那一侧读这份设置） */
  get takeoverEnabled(): boolean {
    return this.data.takeover !== false;
  }

  /** 默认形态：只决定「下次打开」落在哪，切过去后仍可用顶部横杠改 */
  get defaultForm(): 'float' | 'bottom' | 'last' {
    const value = this.data.defaultForm;
    return value === 'float' || value === 'bottom' || value === 'last' ? value : 'last';
  }

  setDefaultForm(value: 'float' | 'bottom' | 'last'): void {
    this.data.defaultForm = value;
    this.scheduleSave();
    if (value === 'float' || value === 'bottom') this.placeCopy(this.activeId, value);
  }

  /** 缩略形态：贴边条是否悬停展开；关掉后只能点开 */
  get hoverExpand(): boolean {
    return this.data.hoverExpand !== false;
  }

  setHoverExpand(value: boolean): void {
    this.data.hoverExpand = value;
    this.scheduleSave();
  }

  /** 重启后是否恢复浮窗落点与尺寸 */
  get restoreFloat(): boolean {
    return this.data.restoreFloat !== false;
  }

  setRestoreFloat(value: boolean): void {
    this.data.restoreFloat = value;
    this.scheduleSave();
  }

  /* ---------------- 灵动岛 / 状态卡 ---------------- */

  get islandEnabled(): boolean {
    return this.data.islandEnabled !== false;
  }

  setIslandEnabled(value: boolean): void {
    this.data.islandEnabled = value;
    this.scheduleSave();
    this.surface?.refresh();
  }

  get islandStyle(): IslandStyle {
    const value = this.data.islandStyle;
    return value === 'paper' || value === 'minimal' ? value : 'capsule';
  }

  setIslandStyle(value: IslandStyle): void {
    this.data.islandStyle = value;
    this.scheduleSave();
    this.surface?.refresh();
  }

  /** 卡停留多久自动收起（毫秒）；0 = 不自动收 */
  get islandDwellMs(): number {
    const seconds = Number(this.data.islandDwell);
    if (!Number.isFinite(seconds)) return 6000;
    return Math.min(30, Math.max(0, seconds)) * 1000;
  }

  setIslandDwell(seconds: number): void {
    this.data.islandDwell = Math.min(30, Math.max(0, Math.round(seconds)));
    this.scheduleSave();
    this.surface?.refresh();
  }

  get islandPrivacy(): boolean {
    return this.data.islandPrivacy !== false;
  }

  setIslandPrivacy(value: boolean): void {
    this.data.islandPrivacy = value;
    this.scheduleSave();
    this.surface?.refresh();
  }

  /**
   * 授权口径只有一条：bz 自家域装了就默认允许，第三方必须用户点头。
   * `RESERVED_PROVIDER_IDS` 是唯一的名单，不掺任何插件的业务字段。
   */
  isProviderAllowed(providerId: string): boolean {
    const stored = this.data.islandProviders?.[providerId];
    if (typeof stored === 'boolean') return stored;
    return RESERVED_PROVIDER_IDS.includes(providerId);
  }

  setProviderAllowed(providerId: string, allowed: boolean): void {
    const map = this.data.islandProviders ?? {};
    map[providerId] = allowed;
    this.data.islandProviders = map;
    this.scheduleSave();
    this.surface?.registry.setAllowed(providerId, allowed);
    /* 重新授权要让 provider 知道：它会停掉心跳等这件事 */
    if (allowed) this.surface?.reannounceProvider(providerId);
    this.surface?.refresh();
  }

  /** 设置页改一项：值不落在宿主，交给 provider 自己保存并重发卡 */
  setProviderSetting(
    providerId: string,
    key: string,
    value: SettingsValue,
  ): Promise<SurfaceActionResult> {
    return this.surface.setConfig(providerId, key, value);
  }

  /** 演示卡：设置页与命令都能叫出来，不依赖 bz Reader */
  pushIslandDemo(): void {
    const api = (window as unknown as Record<string, unknown>)['bz-home:surface'] as BzSurfaceHostApi | undefined;
    if (!api) return;
    const provider = {
      id: 'bz-home',
      name: 'bz home',
      version: this.manifest.version,
      scopes: ['demo'],
      icon: 'sparkles',
      accent: '#7c5cd6',
    };
    const reply = api.hello(provider, {
      act: () => {
        api.leave('bz-home');
        return { ok: true, message: t('收到') };
      },
    });
    if (!reply.ok) return;
    const since = Date.now() - 7 * 60_000 - 12_000;
    const card: SurfaceCard = {
      key: 'demo',
      status: 'live',
      since,
      /* 演示卡不按 ttl 过期：不然「7 分钟前开始」的时间戳会让它一上岛就过期 */
      ttl: 0,
      accent: '#7c5cd6',
      blocks: [
        { type: 'title', text: t('状态卡到了'), sub: t('这是一张演示卡，点按钮试试') },
        { type: 'progress', value: 0.42, label: t('今天的目标') },
        { type: 'timer', mode: 'up', since, running: true, label: t('本次') },
        { type: 'rows', items: [
          { k: t('来源'), v: 'bz-home' },
          { k: t('状态'), v: t('进行中'), mono: true },
        ] },
        { type: 'badge', text: t('BSP v1'), tone: 'info' },
      ],
      actions: [
        { id: 'ok', label: t('知道了'), style: 'primary', icon: 'check' },
        { id: 'later', label: t('等会'), style: 'plain' },
      ],
    };
    api.post({
      v: 1,
      kind: 'card',
      id: `demo-${Date.now()}`,
      from: 'bz-home',
      seq: 1,
      card,
    });
  }

  /** 动效档位（用户在设置里选的原始值） */
  get motionPref(): 'full' | 'lite' | 'off' {
    const value = this.data.motion;
    return value === 'lite' || value === 'off' ? value : 'full';
  }

  setMotion(value: 'full' | 'lite' | 'off'): void {
    this.data.motion = value;
    this.scheduleSave();
    this.applyBodyAttrs();
  }

  /** 实际生效的档位：系统「减少动效」时按 off 走，JS 与 CSS 都读这个值 */
  get effectiveMotion(): 'full' | 'lite' | 'off' {
    if (this.motionPref === 'off') return 'off';
    if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return 'off';
    return this.motionPref;
  }

  /** 辅助字号密度 */
  get density(): 'normal' | 'comfort' {
    return this.data.density === 'comfort' ? 'comfort' : 'normal';
  }

  setDensity(value: 'normal' | 'comfort'): void {
    this.data.density = value;
    this.scheduleSave();
    this.applyBodyAttrs();
  }

  /** 面板头行：日期牌 / 无头 / 周历；周历是唯一会按天筛时间线的一档 */
  get headStyle(): HeadStyle {
    const value = this.data.headStyle;
    return value === 'week' || value === 'none' ? value : 'plate';
  }

  setHeadStyle(value: HeadStyle): void {
    if (this.headStyle === value) return;
    this.data.headStyle = value;
    this.scheduleSave();
    this.refreshHead();
  }

  /** 首次打开浮窗用的尺寸预设；'last' 表示沿用上次尺寸 */
  get sizePreset(): '840' | '720' | 'last' {
    const value = this.data.sizePreset;
    return value === '720' || value === 'last' ? value : '840';
  }

  setSizePreset(value: '840' | '720' | 'last'): void {
    this.data.sizePreset = value;
    this.scheduleSave();
  }

  /** 把档位写到 body，CSS 与各宿主统一按属性取，不再各自读设置 */
  private applyBodyAttrs(): void {
    if (typeof document === 'undefined' || !document.body) return;
    const body = document.body;
    body.dataset.bzhmMotion = this.effectiveMotion;
    body.dataset.bzhmDensity = this.density;
    body.dataset.bzhmPlatform = Platform.isWin ? 'win' : Platform.isMacOS ? 'mac' : 'other';
  }

  /** 是否在面板里显示时间线；关掉后不再后台采集，旧数据保留在会话里 */
  get recordTimeline(): boolean {
    return this.data.recordTimeline !== false;
  }

  setRecordTimeline(value: boolean): void {
    this.data.recordTimeline = value;
    this.scheduleSave();
    this.refreshTimeline();
    this.refreshMeta();
    if (value) {
      this.timeline?.invalidate();
      void this.timeline?.refresh(true);
    }
  }

  /** 时间线保留范围（天） */
  get timelineDays(): 7 | 30 | 90 {
    const value = this.data.timelineDays;
    return value === 7 || value === 90 ? value : 30;
  }

  setTimelineDays(value: 7 | 30 | 90): void {
    this.data.timelineDays = value;
    this.scheduleSave();
    this.timeline?.invalidate();
    this.timeline?.refreshView();
    void this.timeline?.refresh(true);
  }

  clearTimeline(): void {
    this.data.recent = [];
    // 各域数据是 bz 的，不删；只把「此刻之前」的从本面板隐藏，之后新动作照常出现
    this.data.behaviorClearedAt = Date.now();
    this.scheduleSave();
    this.timeline?.refreshView();
    this.refreshTimeline();
    this.refreshMeta();
  }

  /** 设置页开关：执行脚本前要不要确认 */
  setConfirmScripts(value: boolean): void {
    this.data.confirmScripts = value;
    this.scheduleSave();
  }

  private normalizeData(raw: PluginData): PluginData {
    const data: PluginData = (raw && typeof raw === 'object') ? raw : {};
    const copies: CopyData[] = [];
    const seenIds = new Set<string>();
    if (Array.isArray(data.copies)) {
      for (const item of data.copies) {
        if (!item || typeof item.id !== 'string' || !item.id) continue;
        /* 手改 data.json 可能留下重复 id：第二份会覆盖 Map 里的 runtime，
           还会重复 registerView，直接跳过重复项。 */
        if (seenIds.has(item.id)) continue;
        seenIds.add(item.id);
        const name = String(item.name || '').trim();
        copies.push({
          id: item.id,
          name: name || t('面板'),
          kind: typeof item.kind === 'string' ? item.kind : 'float',
          float: item.float && Number.isFinite(item.float.x) && Number.isFinite(item.float.y)
            ? { x: item.float.x, y: item.float.y }
            : null,
          floatSize: item.floatSize && Number.isFinite(item.floatSize.w) && Number.isFinite(item.floatSize.h)
            ? { w: item.floatSize.w, h: item.floatSize.h }
            : null,
          open: typeof item.open === 'boolean' ? item.open : undefined,
          hidden: Array.isArray(item.hidden) ? item.hidden.map(String) : [],
          icon: typeof item.icon === 'string' && item.icon.trim() ? item.icon.trim() : undefined,
          color: typeof item.color === 'string' && /^#[0-9a-f]{6}$/i.test(item.color) ? item.color : undefined,
          split: Number.isFinite(item.split)
            ? Math.min(0.8, Math.max(0.2, Number(item.split)))
            : undefined,
          lastOpenedAt: Number.isFinite(item.lastOpenedAt) ? Number(item.lastOpenedAt) : undefined,
          gripHintDone: item.gripHintDone === true,
          gripOpens: Number.isFinite(item.gripOpens) ? Math.max(0, Math.floor(item.gripOpens as number)) : 0,
          pinned: item.pinned === true,
          /* 三种原生宿主里的位置记忆：丢了会让用户拖好的图标回到默认位 */
          headerIndex: Number.isFinite(item.headerIndex) ? Math.floor(item.headerIndex as number) : undefined,
          statusIndex: Number.isFinite(item.statusIndex) ? Math.floor(item.statusIndex as number) : undefined,
          ribbonIndex: Number.isFinite(item.ribbonIndex) ? Math.floor(item.ribbonIndex as number) : undefined,
          iconLink: normalizeIconLink(item.iconLink),
          workbench: item.workbench ? normalizeWorkbench(item.workbench, KNOWN_WIDGET_IDS) : freshWorkbench(),
          home: normalizeHomePersist(item.home),
        });
      }
    }
    if (!copies.length) {
      copies.push({
        id: 'main',
        name: t('主面板'),
        kind: typeof data.kind === 'string' ? data.kind : 'float',
        float: data.float && Number.isFinite(data.float.x) && Number.isFinite(data.float.y)
          ? { x: data.float.x, y: data.float.y }
          : null,
        floatSize: data.floatSize && Number.isFinite(data.floatSize.w) && Number.isFinite(data.floatSize.h)
          ? { w: data.floatSize.w, h: data.floatSize.h }
          : null,
        hidden: Array.isArray(data.hidden) ? data.hidden.map(String) : [],
      });
    }
    data.copies = copies;
    data.custom = Array.isArray(data.custom)
      ? data.custom
        .filter((e) => e && e.id && e.name && e.target && isEntryTargetKind(e.target.kind))
        .map((e) => ({
          ...e,
          desc: typeof e.desc === 'string' ? e.desc : undefined,
          hideDesc: e.hideDesc === true,
          icon: typeof e.icon === 'string' ? e.icon : undefined,
          color: typeof e.color === 'string' ? e.color : undefined,
        }))
      : [];
    data.recent = Array.isArray(data.recent)
      ? data.recent
        .filter((r) => r && typeof r.id === 'string' && Number.isFinite(r.at))
        .slice(0, 16)
        .map((r) => ({ id: r.id, at: r.at }))
      : [];
    data.confirmScripts = data.confirmScripts !== false;
    data.defaultForm = data.defaultForm === 'float' || data.defaultForm === 'bottom' || data.defaultForm === 'last'
      ? data.defaultForm
      : 'last';
    data.hoverExpand = data.hoverExpand !== false;
    data.restoreFloat = data.restoreFloat !== false;
    data.recordTimeline = data.recordTimeline !== false;
    data.timelineDays = data.timelineDays === 7 || data.timelineDays === 90 ? data.timelineDays : 30;
    data.entryOrder = Array.isArray(data.entryOrder)
      ? [...new Set(data.entryOrder.filter((id) => typeof id === 'string' && id))]
      : [];
    data.behaviorClearedAt = typeof data.behaviorClearedAt === 'number' && Number.isFinite(data.behaviorClearedAt)
      ? data.behaviorClearedAt
      : 0;
    data.motion = data.motion === 'lite' || data.motion === 'off' ? data.motion : 'full';
    data.islandEnabled = data.islandEnabled !== false;
    data.islandStyle = data.islandStyle === 'paper' || data.islandStyle === 'minimal'
      ? data.islandStyle
      : 'capsule';
    data.islandDwell = Number.isFinite(data.islandDwell)
      ? Math.min(30, Math.max(0, Math.round(Number(data.islandDwell))))
      : 6;
    data.islandPrivacy = data.islandPrivacy !== false;
    data.islandProviders = data.islandProviders && typeof data.islandProviders === 'object'
      ? Object.fromEntries(
        Object.entries(data.islandProviders).filter(([, v]) => typeof v === 'boolean'),
      )
      : {};
    /* 0.1.1 起细化设置由插件自己保存：清掉旧的 islandApps，避免死数据 */
    delete (data as { islandApps?: unknown }).islandApps;
    data.density = data.density === 'comfort' ? 'comfort' : 'normal';
    data.headStyle = data.headStyle === 'week' || data.headStyle === 'none' ? data.headStyle : 'plate';
    data.sizePreset = data.sizePreset === '720' || data.sizePreset === 'last' ? data.sizePreset : '840';
    /* 激活记录：旧版存了原文的换成占位；换库复制的记录直接作废 */
    if (data.activation !== undefined) {
      if (isActivationRecord(data.activation, this.vaultKey())) {
        data.activation = sealActivationRecord(data.activation, this.vaultKey());
      } else {
        delete data.activation;
      }
    }
    data.takeover = data.takeover !== false;
    data.lang = isLangPref(data.lang) ? data.lang : 'auto';
    data.changelogSeen = typeof data.changelogSeen === 'string' ? data.changelogSeen : '';
    data.announcementSeen = typeof data.announcementSeen === 'string' ? data.announcementSeen : '';
    data.active = typeof data.active === 'string' && copies.some((c) => c.id === data.active)
      ? data.active
      : copies[0].id;
    /* 老数据没有 open：只让当前副本回来一份，避免多份浮窗一起弹 */
    for (const copy of copies) {
      if (typeof copy.open !== 'boolean') copy.open = copy.id === data.active;
    }
    /* 主面板缺省是第一个；手改数据删掉它时回退第一个 */
    data.mainId = typeof data.mainId === 'string' && copies.some((c) => c.id === data.mainId)
      ? data.mainId
      : copies[0].id;
    return data;
  }

  private scheduleSave(): void {
    if (this.saveTimer !== null) window.clearTimeout(this.saveTimer);
    this.saveTimer = window.setTimeout(() => {
      this.saveTimer = null;
      this.flushData();
    }, 200);
  }

  private flushData(): void {
    if (this.saveTimer !== null) {
      window.clearTimeout(this.saveTimer);
      this.saveTimer = null;
    }
    if (this.copies.size) {
      this.data.copies = [...this.copies.values()].map((rt) => rt.data);
      this.data.active = this.activeId;
    }
    delete this.data.kind;
    delete this.data.float;
    delete this.data.floatSize;
    delete this.data.hidden;
    void this.saveData(this.data).catch((e) => console.error('[bz-home] save failed', e));
  }

  /* ---------------- 全局桥 ---------------- */

  private installBridge(): void {
    const surface = (window as unknown as Record<string, unknown>)['bz-home:surface'] as BzSurfaceHostApi | undefined;
    const bridge: BzHomeBridge = {
      version: 1,
      register: (entry: BzHomeEntry) => {
        this.registry.register(entry);
        this.refreshEntries();
      },
      unregister: (id: string) => {
        this.registry.unregister(id);
        this.refreshEntries();
      },
      unregisterOwner: (owner: string) => {
        this.registry.unregisterByOwner(owner);
        this.refreshEntries();
      },
      list: () => this.registry.list(),
      open: () => this.copies.get(this.mainCopyId)?.host.open(),
      reveal: () => this.copies.get(this.mainCopyId)?.host.reveal(),
      isOpen: () => this.copies.get(this.mainCopyId)?.host.isShown() ?? false,
      close: () => this.copies.get(this.mainCopyId)?.host.close(),
      surface,
    };
    (window as unknown as Record<string, unknown>)[BRIDGE_KEY] = bridge;
  }
}

/* ---------------- 命令等待 ---------------- */

interface CommandsLike {
  commands?: Record<string, unknown>;
  executeCommandById?: (id: string) => unknown;
}

function commandReady(app: unknown, id: string): boolean {
  const registry: Record<string, unknown> | undefined
    = (app as { commands?: CommandsLike })?.commands?.commands;
  if (!registry) return false;
  const has: unknown = Object.prototype.hasOwnProperty.call(registry, id);
  return has === true;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

async function waitForCommand(app: unknown, id: string, timeoutMs: number): Promise<boolean> {
  const deadline = Date.now() + timeoutMs;
  do {
    if (commandReady(app, id)) return true;
    await sleep(200);
  } while (Date.now() < deadline);
  return commandReady(app, id);
}
