/**
 * bz home — 通用入口 + 可停靠外壳。
 *
 * 本身不渲染任何域的内容：入口来自「内置的三个配套插件」+
 * 「自动发现其他插件的 *-open 命令」+「其他插件通过 window.bzHome.register 主动注册」。
 * 面板只有一份，可以拖成浮窗 / 左栏页 / 右栏页 / 标签页 / 底栏 / 灵动岛 / 左贴边 /
 * 右贴边 / 图标区 / 状态栏 / 页眉图标。
 */
import { Notice, Plugin } from 'obsidian';
import { BRIDGE_KEY, EntryRegistry, type BzHomeEntry, type BzHomeBridge } from './registry';
import { Panel } from './panel';
import { HostManager } from './host/host';
import { HOME_VIEW_TYPE, HomeView } from './host/view';
import { BzHomeSettingTab } from './settings';
import {
  COMPANIONS,
  COMPANION_COLOR,
  companionBadge,
  companionOf,
  enableCompanion,
  isCompanionHealthy,
  readCompanionState,
  type CompanionState,
  type CompanionSpec,
} from './companions';
import { CompanionInstallModal } from './install-modal';
import { COMPANION_ORDER } from './known';

interface PluginData {
  kind?: string;
  float?: { x: number; y: number } | null;
  floatSize?: { w: number; h: number } | null;
  hidden?: string[];
}

/** 内置插件入口等的命令注册上限：刚启用时 commands 表要等 onload 跑完 */
const COMMAND_WAIT_MS = 12000;

export default class BzHomePlugin extends Plugin {
  registry = new EntryRegistry();
  host!: HostManager;
  panel!: Panel;
  private data: PluginData = {};
  private companionStates = new Map<string, CompanionState>();
  private companionRefreshAt = 0;

  async onload(): Promise<void> {
    this.data = ((await this.loadData().catch(() => null)) as PluginData | null) ?? {};

    this.registerCompanions();
    this.registry.discover(this.app, new Set(COMPANIONS.map((spec) => spec.command)));
    this.registry.restoreHidden(this.data.hidden);

    this.panel = new Panel({
      entries: () => this.registry.list(),
      run: (entry) => this.host.runEntry(entry),
      badge: (entry) => this.badgeOf(entry),
      dim: (entry) => this.isDim(entry),
    });
    // 布局就绪后再扫一次：别的插件可能比本插件晚 onload，那时命令表还没铺满。
    // 注册必须放在面板建好之后——布局已就绪时这个回调会同步执行。
    this.app.workspace.onLayoutReady(() => {
      this.registry.discover(this.app, new Set(COMPANIONS.map((spec) => spec.command)));
      this.panel.render();
    });
    this.host = new HostManager(this, this.panel);

    this.registerView(HOME_VIEW_TYPE, (leaf) => new HomeView(leaf, this.host));

    this.addCommand({ id: 'open', name: '打开入口面板', callback: () => this.host.open() });
    this.addCommand({ id: 'place-float', name: '停靠：浮窗', callback: () => this.host.showFloat() });
    this.addCommand({ id: 'place-left', name: '停靠：左栏页', callback: () => void this.host.openSide('left') });
    this.addCommand({ id: 'place-right', name: '停靠：右栏页', callback: () => void this.host.openSide('right') });
    this.addCommand({ id: 'place-tab', name: '停靠：标签页', callback: () => void this.host.openTab() });
    this.addCommand({ id: 'place-bottom', name: '停靠：底栏', callback: () => this.host.mountBottom() });
    this.addCommand({ id: 'place-island', name: '停靠：灵动岛', callback: () => this.host.mountIsland() });
    this.addCommand({ id: 'place-edge-left', name: '停靠：左贴边', callback: () => this.host.mountEdge('left') });
    this.addCommand({ id: 'place-edge-right', name: '停靠：右贴边', callback: () => this.host.mountEdge('right') });
    this.addCommand({ id: 'place-ribbon', name: '停靠：图标区', callback: () => this.host.mountRibbonEntry() });
    this.addCommand({ id: 'place-statusbar', name: '停靠：状态栏', callback: () => this.host.mountStatusbarEntry() });
    this.addCommand({ id: 'place-header', name: '停靠：页眉图标', callback: () => this.host.mountHeaderEntry() });
    this.addCommand({
      id: 'rescan-entries',
      name: '重新扫描入口',
      callback: () => {
        const n = this.registry.discover(this.app, new Set(COMPANIONS.map((spec) => spec.command)));
        void this.refreshCompanions();
        this.panel.render();
        new Notice(n > 0 ? `新增 ${n} 个入口` : '没有发现新入口');
      },
    });

    this.registerEvent(this.app.workspace.on('active-leaf-change', () => this.host.onActiveLeafChange()));
    this.installBridge();
    this.addSettingTab(new BzHomeSettingTab(this));

    await this.host.restore();
    void this.refreshCompanions();
  }

  onunload(): void {
    if ((window as unknown as Record<string, unknown>)[BRIDGE_KEY]) {
      delete (window as unknown as Record<string, unknown>)[BRIDGE_KEY];
    }
    this.host?.dispose();
  }

  /* ---------------- 内置三个配套插件 ---------------- */

  /** 三条内置入口：名字 / 图标 / 命令固定，状态异步补上（先渲染，读完再灰） */
  private registerCompanions(): void {
    COMPANIONS.forEach((spec) => {
      this.registry.register({
        id: spec.id,
        name: spec.entryName,
        icon: spec.icon,
        color: COMPANION_COLOR[spec.id],
        desc: spec.desc,
        owner: 'companion',
        order: COMPANION_ORDER[spec.id] ?? 900,
        run: () => void this.openCompanion(spec),
      });
    });
  }

  /** 行尾灰字：内置插件看安装状态；其余入口不给灰字（没有可信口径就不编） */
  private badgeOf(entry: BzHomeEntry): string {
    const spec = companionOf(entry.id);
    if (!spec) return '';
    return companionBadge(this.companionStates.get(entry.id), spec);
  }

  /** 只有「没装好」才灰（装了但禁用着不灰，与 bz 首页同判据） */
  private isDim(entry: BzHomeEntry): boolean {
    if (!companionOf(entry.id)) return false;
    const state = this.companionStates.get(entry.id);
    return !!state && !isCompanionHealthy(state);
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
    this.panel.render();
  }

  /** 面板每次显示时补一次状态（安装 / 启用后不必重开插件）；4 秒内不重复读盘 */
  refreshCompanionStates(): void {
    const now = Date.now();
    if (now - this.companionRefreshAt < 4000) return;
    this.companionRefreshAt = now;
    // 顺带补扫入口：用户可能在面板关着的时候启用了别的插件
    const added = this.registry.discover(this.app, new Set(COMPANIONS.map((spec) => spec.command)));
    if (added > 0) this.panel.render();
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
      const ok = await enableCompanion(this.app, spec);
      if (!ok) {
        new Notice(`${spec.name} 已安装，但没能自动启用：到「设置 → 第三方插件」里启用`);
        return;
      }
      void this.refreshCompanions();
    }
    await this.launchCompanion(spec);
  }

  /** 让位 → 等对方命令注册 → 执行 */
  private async launchCompanion(spec: CompanionSpec): Promise<void> {
    this.hideForLaunch();
    const ready = await waitForCommand(this.app, spec.command, COMMAND_WAIT_MS);
    if (!ready) {
      new Notice(`${spec.name} 已就绪，但主面板没能自动打开：从它自己的侧边栏图标或命令面板进入`);
      return;
    }
    try {
      const commands = (this.app as unknown as { commands: { executeCommandById: (id: string) => unknown } }).commands;
      commands.executeCommandById(spec.command);
    } catch (e) {
      new Notice(`打开 ${spec.name} 失败：${String((e as Error)?.message || e)}`);
    }
  }

  private hideForLaunch(): void {
    this.host.close();
  }

  /* ---------------- 数据（宿主形态 + 隐藏入口共用一个 data.json） ---------------- */

  getData(): PluginData {
    return this.data;
  }

  patchData(patch: Partial<PluginData>): void {
    this.data = { ...this.data, ...patch };
    void this.saveData(this.data).catch((e) => console.error('[bz-home] 保存数据失败', e));
  }

  /** 隐藏/显示一个入口（设置页与后续右键菜单共用） */
  setEntryHidden(id: string, hidden: boolean): void {
    this.registry.setHidden(id, hidden);
    this.patchData({ hidden: this.registry.hiddenIds() });
    this.panel.render();
  }

  /* ---------------- 全局桥 ---------------- */

  private installBridge(): void {
    const bridge: BzHomeBridge = {
      version: 1,
      register: (entry: BzHomeEntry) => {
        this.registry.register(entry);
        this.panel.render();
      },
      unregister: (id: string) => {
        this.registry.unregister(id);
        this.panel.render();
      },
      unregisterOwner: (owner: string) => {
        this.registry.unregisterByOwner(owner);
        this.panel.render();
      },
      list: () => this.registry.list(),
      open: () => this.host.open(),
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
  const commands = (app as { commands?: CommandsLike })?.commands?.commands;
  return !!commands && Object.prototype.hasOwnProperty.call(commands, id);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function waitForCommand(app: unknown, id: string, timeoutMs: number): Promise<boolean> {
  const deadline = Date.now() + timeoutMs;
  do {
    if (commandReady(app, id)) return true;
    await sleep(200);
  } while (Date.now() < deadline);
  return commandReady(app, id);
}
