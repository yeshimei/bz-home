/**
 * bz home — 通用入口 + 可停靠外壳。
 *
 * 本身不内置任何域：入口来自「自动发现其他插件的 *-open 命令」与
 * 「其他插件通过 window.bzHome.register 主动注册」。
 * 面板只有一份，可以拖成浮窗 / 侧栏原生页 / 标签页 / 底栏 / 灵动岛 / 贴边条 /
 * 左侧图标 / 状态栏 / 右上角图标。
 */
import { Notice, Plugin } from 'obsidian';
import { BRIDGE_KEY, EntryRegistry, type BzHomeEntry, type BzHomeBridge } from './registry';
import { Panel } from './panel';
import { HostManager } from './host/host';
import { HOME_VIEW_TYPE, HomeView } from './host/view';
import { BzHomeSettingTab } from './settings';

interface PluginData {
  kind?: string;
  float?: { x: number; y: number } | null;
  hidden?: string[];
}

export default class BzHomePlugin extends Plugin {
  registry = new EntryRegistry();
  host!: HostManager;
  panel!: Panel;
  private data: PluginData = {};

  async onload(): Promise<void> {
    this.data = ((await this.loadData().catch(() => null)) as PluginData | null) ?? {};

    this.registry.discover(this.app);
    this.registry.restoreHidden(this.data.hidden);

    this.panel = new Panel({
      entries: () => this.registry.list(),
      run: (entry) => this.host.runEntry(entry),
    });
    this.host = new HostManager(this, this.panel);

    this.registerView(HOME_VIEW_TYPE, (leaf) => new HomeView(leaf, this.host));

    this.addCommand({ id: 'open', name: '打开入口面板', callback: () => this.host.open() });
    this.addCommand({ id: 'dock-float', name: '停靠：自由浮窗', callback: () => this.host.showFloat() });
    this.addCommand({ id: 'dock-left', name: '停靠：左侧边栏', callback: () => void this.host.openSide('left') });
    this.addCommand({ id: 'dock-right', name: '停靠：右侧边栏', callback: () => void this.host.openSide('right') });
    this.addCommand({ id: 'dock-tab', name: '停靠：新标签页', callback: () => void this.host.openTab() });
    this.addCommand({ id: 'dock-bottom', name: '停靠：底部工具条', callback: () => this.host.mountDock() });
    this.addCommand({ id: 'dock-island', name: '停靠：顶部灵动岛', callback: () => this.host.mountIsland() });
    this.addCommand({ id: 'dock-edge-left', name: '停靠：左侧贴边', callback: () => this.host.mountEdge('left') });
    this.addCommand({ id: 'dock-edge-right', name: '停靠：右侧贴边', callback: () => this.host.mountEdge('right') });
    this.addCommand({ id: 'dock-ribbon', name: '停靠：左侧图标区', callback: () => this.host.mountRibbonEntry() });
    this.addCommand({ id: 'dock-status', name: '停靠：状态栏', callback: () => this.host.mountStatusEntry() });
    this.addCommand({ id: 'dock-header', name: '停靠：右上角图标区', callback: () => this.host.mountHeaderEntry() });
    this.addCommand({
      id: 'rescan-entries',
      name: '重新扫描入口',
      callback: () => {
        const n = this.registry.discover(this.app);
        this.panel.render();
        new Notice(n > 0 ? `新增 ${n} 个入口` : '没有发现新入口');
      },
    });

    this.registerEvent(this.app.workspace.on('active-leaf-change', () => this.host.onActiveLeafChange()));
    this.installBridge();
    this.addSettingTab(new BzHomeSettingTab(this));

    await this.host.restore();
  }

  onunload(): void {
    if ((window as unknown as Record<string, unknown>)[BRIDGE_KEY]) {
      delete (window as unknown as Record<string, unknown>)[BRIDGE_KEY];
    }
    this.host?.dispose();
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
