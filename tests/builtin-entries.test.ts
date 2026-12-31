import { afterEach, describe, expect, it, vi } from 'vitest';
import { __notices } from 'obsidian';
import BzHomePlugin from '../src/main';
import { PaperOverlay } from '../src/paper-overlays';
import { isBzMainEntry, type BzHomeEntry } from '../src/registry';

const BZ_ORDER = [
  'bz-diary-open',
  'bz-memo-open',
  'bz-cinema-open',
  'bz-reader',
  'bz-review',
  'bz-pomodoro-open',
  'bz-favorites-open',
  'bz-bill',
  'bz-sync',
  'bz-clipbook-open',
  'bz-people-open',
  'bz-knowledge-open',
  'bz-bookshelf-open',
  'bz-gameshelf-open',
  'bz-secondbrain-panel',
  'bz-belongings-open',
  'bz-encrypt-open',
  'bz-password-vault-open',
  'bz-dock-open',
  'bz-settings-panel-open',
];

function makeApp() {
  return {
    workspace: {
      on: vi.fn(() => ({})),
      onLayoutReady: vi.fn((cb: () => void) => cb()),
      getLeavesOfType: vi.fn(() => []),
      iterateAllLeaves: vi.fn(),
      getLeftLeaf: vi.fn(() => null),
      getRightLeaf: vi.fn(() => null),
      revealLeaf: vi.fn(async () => {}),
      activeLeaf: null,
      leftRibbon: { removeRibbonAction: vi.fn() },
    },
    vault: {
      configDir: '.obsidian',
      adapter: {
        exists: vi.fn(async () => false),
        read: vi.fn(async () => ''),
        write: vi.fn(async () => {}),
        mkdir: vi.fn(async () => {}),
        rename: vi.fn(async () => {}),
        remove: vi.fn(async () => {}),
      },
      on: vi.fn(() => ({})),
      getFiles: vi.fn(() => []),
      getAbstractFileByPath: vi.fn(() => null),
      getName: vi.fn(() => '库'),
    },
    commands: {
      commands: {} as Record<string, { name?: string; icon?: string }>,
      listCommands: vi.fn(() => []),
      executeCommandById: vi.fn(),
      removeCommand: vi.fn(),
    },
    plugins: {
      enabledPlugins: new Set<string>(),
      manifests: {} as Record<string, { version?: string; dir?: string }>,
      plugins: {} as Record<string, unknown>,
      enablePluginAndSave: undefined as ((id: string) => Promise<void>) | undefined,
    },
  };
}

const data = {
  copies: [{ id: 'main', name: '主面板', kind: 'float', open: true }],
  lang: 'zh',
};

const plugins: BzHomePlugin[] = [];

async function boot() {
  const app = makeApp();
  const plugin = new BzHomePlugin(app as never, { id: 'bz-home', version: '1.0.0' } as never);
  (plugin as unknown as { __data: unknown }).__data = { ...data };
  await plugin.onload();
  plugins.push(plugin);
  return { app, plugin };
}

function priv(plugin: BzHomePlugin) {
  return plugin as unknown as {
    refreshCompanions(): Promise<void>;
    badgeOf(entry: BzHomeEntry): string;
    badgeKind(entry: BzHomeEntry): string | undefined;
    badgeAction(entry: BzHomeEntry): string | undefined;
    isDim(entry: BzHomeEntry): boolean;
    hotOf(entry: BzHomeEntry): boolean;
    bzState: unknown;
  };
}

afterEach(() => {
  while (plugins.length) {
    try { plugins.pop()?.onunload(); } catch { /* 已卸载 */ }
  }
  localStorage.clear();
  document.body.replaceChildren();
  vi.restoreAllMocks();
});

describe('BZ 入口常驻', () => {
  it('没装任何 BZ 插件时，首页仍按 BZ 首页顺序列出 20 条 BZ 功能', async () => {
    const { plugin } = await boot();
    const ids = plugin.orderedEntries().filter(isBzMainEntry).map((e) => e.id);
    expect(ids).toEqual(BZ_ORDER);
  });

  it('没装 bz 时，BZ 本体入口灰显标「未安装」，悬停提示点击安装，日记本不亮彩点', async () => {
    const { plugin } = await boot();
    await priv(plugin).refreshCompanions();
    const entries = plugin.orderedEntries();
    const diary = entries.find((e) => e.id === 'bz-diary-open')!;
    expect(priv(plugin).badgeOf(diary)).toBe('未安装');
    expect(priv(plugin).badgeKind(diary)).toBe('warn');
    expect(priv(plugin).badgeAction(diary)).toBe('点击安装 →');
    expect(priv(plugin).isDim(diary)).toBe(true);
    expect(priv(plugin).hotOf(diary)).toBe(false);

    const memo = entries.find((e) => e.id === 'bz-memo-open')!;
    expect(priv(plugin).badgeOf(memo)).toBe('未安装');
    expect(priv(plugin).isDim(memo)).toBe(true);

    const reader = entries.find((e) => e.id === 'bz-reader')!;
    expect(priv(plugin).badgeOf(reader)).toBe('未安装');
  });

  it('装了 bz 但没启用时，标「未启用」、不灰、悬停提示点击启用', async () => {
    const { app, plugin } = await boot();
    app.plugins.manifests['bz'] = { version: '1.44.11' };
    app.vault.adapter.read.mockImplementation(async (p: string) =>
      p.endsWith('/bz/manifest.json') ? JSON.stringify({ id: 'bz', version: '1.44.11' }) : '');
    await priv(plugin).refreshCompanions();
    const diary = plugin.orderedEntries().find((e) => e.id === 'bz-diary-open')!;
    expect(priv(plugin).badgeOf(diary)).toBe('未启用');
    expect(priv(plugin).badgeKind(diary)).toBe('off');
    expect(priv(plugin).badgeAction(diary)).toBe('点击启用 →');
    expect(priv(plugin).isDim(diary)).toBe(false);
  });

  it('半装 bz（目录在、清单坏了）仍标「未安装」，悬停换成「点击重新安装 →」', async () => {
    const { app, plugin } = await boot();
    app.vault.adapter.exists.mockImplementation(async (p: string) => p === '.obsidian/plugins/bz');
    await priv(plugin).refreshCompanions();
    const diary = plugin.orderedEntries().find((e) => e.id === 'bz-diary-open')!;
    expect(priv(plugin).badgeOf(diary)).toBe('未安装');
    expect(priv(plugin).badgeKind(diary)).toBe('warn');
    expect(priv(plugin).badgeAction(diary)).toBe('点击重新安装 →');
  });

  it('指向已删笔记的自定义入口：标「已失效」、悬停「点击修复 →」，点它弹修复窗不执行', async () => {
    const { app, plugin } = await boot();
    expect(plugin.addEntryFromForm({ name: '周报模板', kind: 'file', path: '已删除.md' })).toBe(true);
    const entry = plugin.getCustomEntries()[0];
    expect(priv(plugin).badgeOf(entry)).toBe('已失效');
    expect(priv(plugin).badgeKind(entry)).toBe('dead');
    expect(priv(plugin).badgeAction(entry)).toBe('点击修复 →');
    const openDead = vi.fn();
    (plugin as unknown as { activeRuntime: () => unknown }).activeRuntime = () => ({ paper: { openDeadEntryDialog: openDead } });
    await plugin.runEntry(entry, 'main');
    expect(openDead).toHaveBeenCalledWith(entry.id);
    expect(app.commands.executeCommandById).not.toHaveBeenCalled();
  });

  it('bz 已启用且命令在时，入口恢复正常（无状态字、不灰、日记本亮彩点）', async () => {
    const { app, plugin } = await boot();
    app.plugins.manifests['bz'] = { version: '1.44.11' };
    app.plugins.enabledPlugins.add('bz');
    app.commands.commands['bz-diary-open'] = { name: '日记本' };
    app.vault.adapter.read.mockImplementation(async (p: string) =>
      p.endsWith('/bz/manifest.json') ? JSON.stringify({ id: 'bz', version: '1.44.11' }) : '');
    await priv(plugin).refreshCompanions();
    const diary = plugin.orderedEntries().find((e) => e.id === 'bz-diary-open')!;
    expect(priv(plugin).badgeOf(diary)).toBe('');
    expect(priv(plugin).badgeKind(diary)).toBeUndefined();
    expect(priv(plugin).badgeAction(diary)).toBeUndefined();
    expect(priv(plugin).isDim(diary)).toBe(false);
    expect(priv(plugin).hotOf(diary)).toBe(true);
  });

  it('点未安装的 BZ 功能会弹出 bz 的安装引导窗，不执行命令', async () => {
    const { app, plugin } = await boot();
    await priv(plugin).refreshCompanions();
    const diary = plugin.orderedEntries().find((e) => e.id === 'bz-diary-open')!;
    await plugin.runEntry(diary, 'main');
    await vi.waitFor(() => expect(document.querySelector('.bzhm-host-ext')).not.toBeNull());
    expect(document.querySelector('.bzhm-host-ext-title')?.textContent).toBe('bz');
    expect(document.querySelector('.bzhm-host-ext-sub')?.textContent).toContain('主插件');
    const note = document.querySelector('.bzhm-host-ext-note')?.textContent || '';
    expect(note).toContain('GitHub');
    expect(note).not.toContain('社区插件市场');
    expect(app.commands.executeCommandById).not.toHaveBeenCalled();
  });

  it('点已停用的 BZ 功能会先启用 bz，再执行所点功能的命令', async () => {
    const { app, plugin } = await boot();
    app.plugins.manifests['bz'] = { version: '1.44.11' };
    app.vault.adapter.read.mockImplementation(async (p: string) =>
      p.endsWith('/bz/manifest.json') ? JSON.stringify({ id: 'bz', version: '1.44.11' }) : '');
    app.plugins.enablePluginAndSave = vi.fn(async (id: string) => {
      app.plugins.plugins[id] = {};
      app.plugins.enabledPlugins.add(id);
      app.commands.commands['bz-diary-open'] = { name: '日记本' };
    });
    await priv(plugin).refreshCompanions();
    const diary = plugin.orderedEntries().find((e) => e.id === 'bz-diary-open')!;
    await plugin.runEntry(diary, 'main');
    await vi.waitFor(() => expect(app.commands.executeCommandById).toHaveBeenCalledWith('bz-diary-open'));
    expect(app.plugins.enablePluginAndSave).toHaveBeenCalledWith('bz');
    expect(document.querySelector('.bzhm-host-ext')).toBeNull();
  });

  it('点已启用且正常的 BZ 功能直接执行命令，不弹安装窗', async () => {
    const { app, plugin } = await boot();
    app.plugins.manifests['bz'] = { version: '1.44.11' };
    app.plugins.enabledPlugins.add('bz');
    app.plugins.plugins['bz'] = {};
    app.commands.commands['bz-memo-open'] = { name: '备忘录' };
    app.vault.adapter.read.mockImplementation(async (p: string) =>
      p.endsWith('/bz/manifest.json') ? JSON.stringify({ id: 'bz', version: '1.44.11' }) : '');
    await priv(plugin).refreshCompanions();
    const memo = plugin.orderedEntries().find((e) => e.id === 'bz-memo-open')!;
    await plugin.runEntry(memo, 'main');
    await vi.waitFor(() => expect(app.commands.executeCommandById).toHaveBeenCalledWith('bz-memo-open'));
    expect(document.querySelector('.bzhm-host-ext')).toBeNull();
  });

  it('设置 → 入口页列出完整 20 张 BZ 卡片，未安装的标「未安装」并走同一套安装引导', async () => {
    const { app, plugin } = await boot();
    await priv(plugin).refreshCompanions();
    const overlay = new PaperOverlay(app as never, plugin as never, 'main');
    overlay.openSettings('entries');
    expect(document.querySelectorAll('.bzhm-bz-chip')).toHaveLength(20);
    const chip = document.querySelector('[data-bz-chip="bz-diary-open"]') as HTMLElement;
    expect(chip.classList.contains('is-missing')).toBe(true);
    expect(chip.querySelector('.bzhm-bz-st')?.textContent).toBe('未安装');
    expect((document.querySelector('[data-entry-id="bz-diary-open"]') as HTMLElement).textContent).toContain('未安装');
    expect(document.querySelector('[data-bz-chip="bz-reader"] .bzhm-bz-st')?.textContent).toBe('未安装');
    chip.click();
    await vi.waitFor(() => expect(document.querySelector('.bzhm-host-ext')).not.toBeNull());
    expect(document.querySelector('.bzhm-host-ext-title')?.textContent).toBe('bz');
  });

  it('配套插件已装好并启用时，悬停不再误报「点击启用」', async () => {
    const { plugin } = await boot();
    await priv(plugin).refreshCompanions();
    const reader = plugin.orderedEntries().find((e) => e.id === 'bz-reader')!;
    expect(priv(plugin).badgeOf(reader)).toBe('未安装');
    expect(priv(plugin).badgeKind(reader)).toBe('warn');
    expect(priv(plugin).badgeAction(reader)).toBe('点击安装 →');
    (plugin as unknown as { companionStates: Map<string, unknown> }).companionStates.set('bz-reader', {
      id: 'bz-reader', dir: '.obsidian/plugins/bz-reader', installed: true, enabled: true, version: '1.9.1', broken: false,
    });
    expect(priv(plugin).badgeKind(reader)).toBeUndefined();
    expect(priv(plugin).badgeAction(reader)).toBeUndefined();
  });

  it('bz sync 还没发布：配套入口标「即将上线」，点开只提示不弹安装窗', async () => {
    const { plugin } = await boot();
    await priv(plugin).refreshCompanions();
    const sync = plugin.orderedEntries().find((e) => e.id === 'bz-sync')!;
    expect(priv(plugin).badgeOf(sync)).toBe('即将上线');
    expect(priv(plugin).badgeKind(sync)).toBeUndefined();
    expect(priv(plugin).badgeAction(sync)).toBeUndefined();
    expect(priv(plugin).isDim(sync)).toBe(true);
    __notices.length = 0;
    await plugin.runEntry(sync, 'main');
    await vi.waitFor(() => expect(__notices.some((n) => n.message.includes('即将上线'))).toBe(true));
    expect(document.querySelector('.bzhm-host-ext')).toBeNull();
  });

  it('设置入口页：bz sync 标「即将上线」虚线态，点击不触发安装引导', async () => {
    const { app, plugin } = await boot();
    await priv(plugin).refreshCompanions();
    const overlay = new PaperOverlay(app as never, plugin as never, 'main');
    overlay.openSettings('entries');
    const chip = document.querySelector<HTMLElement>('[data-bz-chip="bz-sync"]')!;
    expect(chip.classList.contains('is-soon')).toBe(true);
    expect(chip.querySelector('.bzhm-bz-st')?.textContent).toBe('即将上线');
    expect((document.querySelector('[data-entry-id="bz-sync"]') as HTMLElement).textContent).toContain('即将上线');
    expect(document.querySelector('[data-bz-summary]')?.textContent).toContain('即将上线 1');
    chip.click();
    expect(document.querySelector('.bzhm-host-ext')).toBeNull();
  });

  it('图标「链接至 bz 功能」列出全部 20 条，点到未安装的也走安装引导', async () => {
    const { plugin } = await boot();
    await priv(plugin).refreshCompanions();
    const list = plugin.bzFeatureEntries('main');
    expect(list.map((e) => e.id)).toEqual(BZ_ORDER);
    await plugin.runEntry(list[0], 'main');
    await vi.waitFor(() => expect(document.querySelector('.bzhm-host-ext-title')?.textContent).toBe('bz'));
  });
});