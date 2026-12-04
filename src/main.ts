/**
 * bz home — 通用入口 + 可停靠外壳。
 *
 * 本身不渲染任何域的内容：入口来自「内置的三个配套插件」+
 * 「自动发现其他插件的 *-open 命令」+「手动添加的笔记/文件/链接/脚本」+
 * 「其他插件通过 window.bzHome.register 主动注册」。
 *
 * 每个「副本」是一套独立的 Panel + HostManager + view type：
 * 多份面板可以同时停在浮窗 / 侧栏 / 标签页 / 底栏 / 灵动岛……，
 * 每份副本各自隐藏不同的入口。
 */
import { Notice, Plugin, TFile } from 'obsidian';
import {
  BRIDGE_KEY,
  EntryRegistry,
  type BzHomeBridge,
  type BzHomeEntry,
  type EntryTarget,
  type EntryTargetKind,
} from './registry';
import { Panel } from './panel';
import { HostManager, type HostKind } from './host/host';
import { HomeView, homeViewType } from './host/view';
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
import {
  TARGET_COLOR,
  TARGET_ICON,
  badgeOfTarget,
  inferTargetKind,
  isSafeExternalUrl,
  nameFromPath,
  targetOf,
} from './targets';
import { AddEntryModal, FileSuggestModal } from './add-entry-modal';
import { ConfirmModal } from './confirm-modal';
import { CopyEntriesModal } from './copy-entries-modal';

export interface CopyData {
  id: string;
  name: string;
  kind?: string;
  float?: { x: number; y: number } | null;
  floatSize?: { w: number; h: number } | null;
  /** 这份副本不显示的入口 id */
  hidden?: string[];
}

export interface StoredEntry {
  id: string;
  name: string;
  icon?: string;
  color?: string;
  desc?: string;
  target: EntryTarget;
}

export interface PluginData {
  copies?: CopyData[];
  active?: string;
  custom?: StoredEntry[];
  confirmScripts?: boolean;
  /** 旧版单面板字段，仅用于迁移 */
  kind?: string;
  float?: { x: number; y: number } | null;
  floatSize?: { w: number; h: number } | null;
  hidden?: string[];
}

export interface CopyRuntime {
  data: CopyData;
  panel: Panel;
  host: HostManager;
}

/** 内置插件入口等的命令注册上限：刚启用时 commands 表要等 onload 跑完 */
const COMMAND_WAIT_MS = 12000;
/** 手动入口排在内置域之后、自动发现命令之前 */
const CUSTOM_ORDER = 400;

export default class BzHomePlugin extends Plugin {
  registry = new EntryRegistry();
  copies = new Map<string, CopyRuntime>();
  activeId = 'main';
  private data: PluginData = {};
  private companionStates = new Map<string, CompanionState>();
  private companionRefreshAt = 0;
  private saveTimer: number | null = null;
  private scriptConfirmed = false;

  async onload(): Promise<void> {
    this.data = this.normalizeData(
      ((await this.loadData().catch(() => null)) as PluginData | null) ?? {},
    );

    this.registerCompanions();
    this.registry.discover(this.app, new Set(COMPANIONS.map((spec) => spec.command)));
    this.loadCustomEntries();

    for (const copy of this.data.copies || []) this.createRuntime(copy);
    this.activeId = this.data.active && this.copies.has(this.data.active)
      ? this.data.active
      : (this.copies.keys().next().value || 'main');

    // 布局就绪后再扫一次：别的插件可能比本插件晚 onload，那时命令表还没铺满
    this.app.workspace.onLayoutReady(() => {
      this.registry.discover(this.app, new Set(COMPANIONS.map((spec) => spec.command)));
      this.renderAll();
    });

    this.registerCommands();
    this.registerEvent(this.app.workspace.on('active-leaf-change', () => {
      for (const rt of this.copies.values()) rt.host.onActiveLeafChange();
    }));
    this.registerEvent(this.app.workspace.on('file-menu', (menu, file) => {
      if (!(file instanceof TFile)) return;
      const kind = inferTargetKind(file.path);
      menu.addItem((item) => item
        .setTitle('添加到 bz home')
        .setIcon('layout-grid')
        .onClick(() => new AddEntryModal(this.app, this, {
          name: nameFromPath(file.path),
          path: file.path,
          kind,
        }).open()));
    }));

    this.installBridge();
    this.addSettingTab(new BzHomeSettingTab(this));

    for (const rt of this.copies.values()) await rt.host.restore();
    void this.refreshCompanions();
  }

  onunload(): void {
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
      ?? { id: copyId, name: '主面板' };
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

  setActiveCopy(copyId: string): void {
    if (!this.copies.has(copyId) || this.activeId === copyId) return;
    this.activeId = copyId;
    this.data.active = copyId;
    this.scheduleSave();
  }

  /** 这份副本实际显示的入口：全局注册表减去本副本隐藏的 id */
  entriesFor(copyId: string): BzHomeEntry[] {
    const hidden = new Set(this.getCopyData(copyId).hidden || []);
    return this.registry.list().filter((e) => !hidden.has(e.id));
  }

  patchCopy(copyId: string, patch: Partial<CopyData>): void {
    const rt = this.copies.get(copyId);
    if (!rt) return;
    Object.assign(rt.data, patch);
    this.scheduleSave();
  }

  /** 右栏形态下拉：直接迁移到目标形态 */
  placeCopy(copyId: string, kind: HostKind): void {
    void this.copies.get(copyId)?.host.place(kind);
  }

  setCopyEntryHidden(copyId: string, entryId: string, hidden: boolean): void {
    const rt = this.copies.get(copyId);
    if (!rt) return;
    const set = new Set(rt.data.hidden || []);
    if (hidden) set.add(entryId);
    else set.delete(entryId);
    rt.data.hidden = [...set];
    rt.panel.render();
    this.scheduleSave();
  }

  isCopyEntryHidden(copyId: string, entryId: string): boolean {
    return (this.getCopyData(copyId).hidden || []).includes(entryId);
  }

  resetCopyEntries(copyId: string): void {
    const rt = this.copies.get(copyId);
    if (!rt) return;
    rt.data.hidden = [];
    rt.panel.render();
    this.scheduleSave();
  }

  setCopyName(copyId: string, name: string): void {
    const rt = this.copies.get(copyId);
    const next = name.trim();
    if (!rt || !next) return;
    rt.data.name = next;
    rt.panel.setCopyName(next);
    this.scheduleSave();
  }

  /** 复制一份：入口显隐跟着源副本，落在浮窗，位置错开一点 */
  duplicateCopy(sourceId: string): CopyRuntime | null {
    const src = this.copies.get(sourceId);
    if (!src) return null;
    const id = this.newCopyId();
    let float: { x: number; y: number } | null = null;
    if (src.data.float) float = { x: src.data.float.x + 28, y: src.data.float.y + 28 };
    else if (src.data.kind === 'float') {
      // 源副本从没拖过：按它当前居中的实际位置错开，别让两份完全叠住
      const rect = src.panel.get()?.getBoundingClientRect();
      if (rect) float = { x: rect.x + 28, y: rect.y + 28 };
    }
    // 「主面板 副本 副本」这种叠词没有信息量：去掉尾部副本标记，用编号递增
    const base = src.data.name.replace(/\s*副本(\s+\d+)?$/, '') || src.data.name;
    const copy: CopyData = {
      id,
      name: this.uniqueName(`${base} 副本`),
      kind: 'float',
      float,
      floatSize: src.data.floatSize ? { ...src.data.floatSize } : null,
      hidden: [...(src.data.hidden || [])],
    };
    const rt = this.createRuntimeAfterInsert(copy);
    this.activeId = id;
    this.scheduleSave();
    rt.host.showFloat();
    new Notice(`已复制为「${copy.name}」`);
    return rt;
  }

  /** 新建一份空副本：默认显示全部入口 */
  createCopy(): CopyRuntime {
    const copy: CopyData = {
      id: this.newCopyId(),
      name: this.uniqueName('面板'),
      kind: 'float',
      float: null,
      floatSize: null,
      hidden: [],
    };
    const rt = this.createRuntimeAfterInsert(copy);
    this.activeId = copy.id;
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
      new Notice('至少留一个面板，不能删除最后一个');
      return false;
    }
    const rt = this.copies.get(copyId);
    if (!rt) return false;
    rt.host.destroy();
    this.copies.delete(copyId);
    this.data.copies = (this.data.copies || []).filter((c) => c.id !== copyId);
    if (this.activeId === copyId) this.activeId = this.copies.keys().next().value || 'main';
    this.scheduleSave();
    new Notice(`已删除「${rt.data.name}」`);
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
    const panel = new Panel({
      entries: () => this.entriesFor(copy.id),
      run: (entry) => this.runEntry(entry, copy.id),
      badge: (entry) => this.badgeOf(entry),
      dim: (entry) => this.isDim(entry),
      duplicate: () => this.duplicateCopy(copy.id),
      copyName: copy.name,
      place: (kind) => this.placeCopy(copy.id, kind as HostKind),
    });
    const host = new HostManager(this, panel, copy.id);
    const rt: CopyRuntime = { data: copy, panel, host };
    this.copies.set(copy.id, rt);
    this.registerView(
      this.viewTypeOf(copy.id),
      (leaf) => new HomeView(leaf, host, this.viewTypeOf(copy.id), () => this.copyName(copy.id)),
    );
    return rt;
  }

  renderAll(): void {
    for (const rt of this.copies.values()) rt.panel.render();
  }

  /* ---------------- 入口执行 ---------------- */

  async runEntry(entry: BzHomeEntry, copyId: string): Promise<void> {
    this.setActiveCopy(copyId);
    if (entry.run) {
      await entry.run();
      return;
    }
    const target = targetOf(entry);
    if (!target) {
      new Notice(`「${entry.name}」没有配置执行目标`);
      return;
    }
    if (target.kind === 'command') {
      if (!target.command) {
        new Notice(`「${entry.name}」缺少命令`);
        return;
      }
      try {
        const commands = (this.app as unknown as {
          commands: { executeCommandById: (id: string) => unknown };
        }).commands;
        commands.executeCommandById(target.command);
      } catch (e) {
        new Notice(`执行「${entry.name}」失败：${String((e as Error)?.message || e)}`);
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
      new Notice(`找不到文件：${path || '（空路径）'}`);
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
      new Notice(`打开「${entry.name}」失败：${String((e as Error)?.message || e)}`);
    }
  }

  private async openExternal(raw: string): Promise<void> {
    const url = raw.trim();
    if (!isSafeExternalUrl(url)) {
      new Notice('只支持 http(s) / obsidian / mailto 链接');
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
      new Notice('脚本入口只执行 .js 文件');
      return;
    }
    const file = this.app.vault.getAbstractFileByPath(path);
    if (!(file instanceof TFile)) {
      new Notice(`找不到脚本：${path}`);
      return;
    }
    if (this.data.confirmScripts !== false && !this.scriptConfirmed) {
      const ok = await this.confirmScript(entry.name, path);
      if (!ok) return;
    }
    const req = (window as unknown as { require?: (id: string) => unknown }).require;
    if (typeof req !== 'function') {
      new Notice('当前环境不支持执行脚本（需要桌面端）');
      return;
    }
    try {
      const source = await this.app.vault.read(file);
      const runner = new Function(
        'app',
        'entry',
        'require',
        `"use strict";\nreturn (async () => {\n${source}\n})();`,
      );
      await runner.call(this, this.app, entry, req);
      new Notice(`脚本已执行：${entry.name}`);
    } catch (e) {
      console.error('[bz-home] 脚本执行失败', e);
      new Notice(`脚本执行失败：${String((e as Error)?.message || e)}`);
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
        title: '执行库内脚本',
        body: `「${name}」会执行 ${path} 里的 JavaScript。脚本能读写本机文件、调用 Obsidian API，`
          + '只运行你信任的脚本。',
        cta: '执行',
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
    desc?: string;
  }): boolean {
    const name = form.name.trim();
    if (!name) {
      new Notice('给入口起个名字');
      return false;
    }
    let target: EntryTarget;
    if (form.kind === 'command') {
      const command = (form.path || '').trim();
      if (!command) {
        new Notice('命令入口需要命令 id');
        return false;
      }
      target = { kind: 'command', command };
    } else if (form.kind === 'link') {
      const url = (form.url || '').trim();
      if (!isSafeExternalUrl(url)) {
        new Notice('链接只支持 http(s) / obsidian / mailto');
        return false;
      }
      target = { kind: 'link', url };
    } else {
      const path = (form.path || '').trim();
      if (!path) {
        new Notice('先选一个库内文件');
        return false;
      }
      if (form.kind === 'script' && !path.toLowerCase().endsWith('.js')) {
        new Notice('脚本入口只接受 .js 文件');
        return false;
      }
      target = { kind: form.kind, path };
    }
    const stored: StoredEntry = {
      id: `user-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      name,
      icon: form.icon || TARGET_ICON[form.kind],
      color: TARGET_COLOR[form.kind],
      desc: form.desc || (target.kind === 'link' ? target.url : target.path) || '',
      target,
    };
    this.data.custom = [...(this.data.custom || []), stored];
    this.registerStoredEntry(stored, (this.data.custom.length - 1));
    this.scheduleSave();
    this.renderAll();
    new Notice(`已添加入口「${name}」`);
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
    this.renderAll();
  }

  isCustomEntry(entryId: string): boolean {
    return (this.data.custom || []).some((e) => e.id === entryId);
  }

  getCustomEntries(): StoredEntry[] {
    return [...(this.data.custom || [])];
  }

  private loadCustomEntries(): void {
    (this.data.custom || []).forEach((entry, index) => this.registerStoredEntry(entry, index));
  }

  private registerStoredEntry(entry: StoredEntry, index: number): void {
    this.registry.register({
      id: entry.id,
      name: entry.name,
      icon: entry.icon || TARGET_ICON[entry.target.kind],
      color: entry.color || TARGET_COLOR[entry.target.kind],
      desc: entry.desc,
      target: entry.target,
      owner: 'user',
      order: CUSTOM_ORDER + index,
    });
  }

  /** 设置页「添加入口」：先选文件再开表单 */
  pickFileForEntry(onAdded?: () => void): void {
    new FileSuggestModal(this.app, (file) => {
      new AddEntryModal(this.app, this, {
        name: nameFromPath(file.path),
        path: file.path,
        kind: inferTargetKind(file.path),
      }, onAdded).open();
    }).open();
  }

  openCopyEntries(copyId: string): void {
    if (!this.copies.has(copyId)) return;
    new CopyEntriesModal(this.app, this, copyId).open();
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

  /** 行尾灰字：内置插件看安装状态；内容入口标类型 */
  private badgeOf(entry: BzHomeEntry): string {
    const spec = companionOf(entry.id);
    if (spec) return companionBadge(this.companionStates.get(entry.id), spec);
    return badgeOfTarget(entry);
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
    this.renderAll();
  }

  /** 面板每次显示时补一次状态（安装 / 启用后不必重开插件）；4 秒内不重复读盘 */
  refreshCompanionStates(): void {
    const now = Date.now();
    if (now - this.companionRefreshAt < 4000) return;
    this.companionRefreshAt = now;
    // 顺带补扫入口：用户可能在面板关着的时候启用了别的插件
    const added = this.registry.discover(this.app, new Set(COMPANIONS.map((spec) => spec.command)));
    if (added > 0) this.renderAll();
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
    this.activeRuntime()?.host.close();
  }

  /* ---------------- 命令 ---------------- */

  private registerCommands(): void {
    const activeHost = () => this.activeRuntime()?.host;
    this.addCommand({ id: 'open', name: '打开入口面板', callback: () => activeHost()?.open() });
    this.addCommand({ id: 'place-float', name: '停靠：浮窗', callback: () => activeHost()?.showFloat() });
    this.addCommand({ id: 'place-left', name: '停靠：左栏页', callback: () => void activeHost()?.openSide('left') });
    this.addCommand({ id: 'place-right', name: '停靠：右栏页', callback: () => void activeHost()?.openSide('right') });
    this.addCommand({ id: 'place-tab', name: '停靠：标签页', callback: () => void activeHost()?.openTab() });
    this.addCommand({ id: 'place-bottom', name: '停靠：底栏', callback: () => activeHost()?.mountBottom() });
    this.addCommand({ id: 'place-island', name: '停靠：灵动岛', callback: () => activeHost()?.mountIsland() });
    this.addCommand({ id: 'place-edge-left', name: '停靠：左贴边', callback: () => activeHost()?.mountEdge('left') });
    this.addCommand({ id: 'place-edge-right', name: '停靠：右贴边', callback: () => activeHost()?.mountEdge('right') });
    this.addCommand({ id: 'place-ribbon', name: '停靠：图标区', callback: () => activeHost()?.mountRibbonEntry() });
    this.addCommand({ id: 'place-statusbar', name: '停靠：状态栏', callback: () => activeHost()?.mountStatusbarEntry() });
    this.addCommand({ id: 'place-header', name: '停靠：页眉图标', callback: () => activeHost()?.mountHeaderEntry() });
    this.addCommand({
      id: 'duplicate-copy',
      name: '复制当前面板',
      callback: () => this.duplicateCopy(this.activeId),
    });
    this.addCommand({
      id: 'new-copy',
      name: '新建空白面板',
      callback: () => {
        const rt = this.createCopy();
        new Notice(`已新建「${rt.data.name}」`);
      },
    });
    this.addCommand({
      id: 'next-copy',
      name: '切换下一个面板',
      callback: () => {
        const ids = [...this.copies.keys()];
        if (!ids.length) return;
        const i = ids.indexOf(this.activeId);
        const next = ids[(i + 1) % ids.length];
        this.setActiveCopy(next);
        this.copies.get(next)?.host.open();
        new Notice(`当前面板：${this.copyName(next)}`);
      },
    });
    this.addCommand({
      id: 'add-entry',
      name: '添加内容入口',
      callback: () => new AddEntryModal(this.app, this).open(),
    });
    this.addCommand({
      id: 'add-file-entry',
      name: '添加文件为入口',
      callback: () => this.pickFileForEntry(),
    });
    this.addCommand({
      id: 'add-current-note',
      name: '把当前笔记添加为入口',
      callback: () => {
        const file = this.app.workspace.getActiveFile();
        if (!(file instanceof TFile)) {
          new Notice('先打开一篇笔记');
          return;
        }
        new AddEntryModal(this.app, this, {
          name: nameFromPath(file.path),
          path: file.path,
          kind: inferTargetKind(file.path),
        }).open();
      },
    });
    this.addCommand({
      id: 'rescan-entries',
      name: '重新扫描入口',
      callback: () => {
        const n = this.registry.discover(this.app, new Set(COMPANIONS.map((spec) => spec.command)));
        void this.refreshCompanions();
        this.renderAll();
        new Notice(n > 0 ? `新增 ${n} 个入口` : '没有发现新入口');
      },
    });
  }

  /* ---------------- 数据 ---------------- */

  getData(): PluginData {
    return this.data;
  }

  /** 设置页开关：执行脚本前要不要确认 */
  setConfirmScripts(value: boolean): void {
    this.data.confirmScripts = value;
    this.scheduleSave();
  }

  private normalizeData(raw: PluginData): PluginData {
    const data: PluginData = (raw && typeof raw === 'object') ? raw : {};
    const copies: CopyData[] = [];
    if (Array.isArray(data.copies)) {
      for (const item of data.copies) {
        if (!item || typeof item.id !== 'string' || !item.id) continue;
        copies.push({
          id: item.id,
          name: String(item.name || '面板'),
          kind: typeof item.kind === 'string' ? item.kind : 'float',
          float: item.float && Number.isFinite(item.float.x) && Number.isFinite(item.float.y)
            ? { x: item.float.x, y: item.float.y }
            : null,
          floatSize: item.floatSize && Number.isFinite(item.floatSize.w) && Number.isFinite(item.floatSize.h)
            ? { w: item.floatSize.w, h: item.floatSize.h }
            : null,
          hidden: Array.isArray(item.hidden) ? item.hidden.map(String) : [],
        });
      }
    }
    if (!copies.length) {
      copies.push({
        id: 'main',
        name: '主面板',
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
    data.custom = Array.isArray(data.custom) ? data.custom.filter((e) => e && e.id && e.name && e.target) : [];
    data.confirmScripts = data.confirmScripts !== false;
    data.active = typeof data.active === 'string' && copies.some((c) => c.id === data.active)
      ? data.active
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
    void this.saveData(this.data).catch((e) => console.error('[bz-home] 保存数据失败', e));
  }

  /* ---------------- 全局桥 ---------------- */

  private installBridge(): void {
    const bridge: BzHomeBridge = {
      version: 1,
      register: (entry: BzHomeEntry) => {
        this.registry.register(entry);
        this.renderAll();
      },
      unregister: (id: string) => {
        this.registry.unregister(id);
        this.renderAll();
      },
      unregisterOwner: (owner: string) => {
        this.registry.unregisterByOwner(owner);
        this.renderAll();
      },
      list: () => this.registry.list(),
      open: () => this.activeRuntime()?.host.open(),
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
