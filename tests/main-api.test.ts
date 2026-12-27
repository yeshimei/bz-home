import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { __notices } from 'obsidian';
import BzHomePlugin from '../src/main';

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
      },
      on: vi.fn(() => ({})),
      getFiles: vi.fn(() => []),
      getAbstractFileByPath: vi.fn(() => null),
      getName: vi.fn(() => '库'),
    },
    commands: {
      commands: {},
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
  activation: { v: 2, code: 'stored', kind: 'beta', at: 0, id: 'beta-0', vault: '库' },
  copies: [{ id: 'main', name: '主面板', kind: 'float', open: true }],
  lang: 'zh',
};

const plugins: BzHomePlugin[] = [];

async function boot(over: Record<string, unknown> = {}) {
  const app = makeApp();
  const plugin = new BzHomePlugin(app as never, { id: 'bz-home', version: '1.0.0' } as never);
  (plugin as unknown as { __data: unknown }).__data = { ...data, ...over };
  await plugin.onload();
  plugins.push(plugin);
  return { app, plugin };
}

beforeEach(() => { __notices.length = 0; });

afterEach(() => {
  while (plugins.length) {
    try { plugins.pop()?.onunload(); } catch { /* 已卸载 */ }
  }
  localStorage.clear();
  document.body.replaceChildren();
  vi.restoreAllMocks();
});

describe('设置项读写', () => {
  it('形态、动效、密度、头行、尺寸、时间线都能落库', async () => {
    const { plugin } = await boot();

    plugin.setDefaultForm('float');
    expect(plugin.defaultForm).toBe('float');
    plugin.setDefaultForm('bottom');
    expect(plugin.defaultForm).toBe('bottom');
    plugin.setDefaultForm('nope' as never);
    expect(plugin.defaultForm).toBe('last');

    plugin.setHoverExpand(false);
    expect(plugin.hoverExpand).toBe(false);
    plugin.setRestoreFloat(false);
    expect(plugin.restoreFloat).toBe(false);
    plugin.setRecordTimeline(false);
    expect(plugin.recordTimeline).toBe(false);
    plugin.setConfirmScripts(false);
    plugin.setTimelineDays(7);
    expect(plugin.timelineDays).toBe(7);
    plugin.setTimelineDays(90);
    expect(plugin.timelineDays).toBe(90);
    plugin.setTimelineDays(45 as never);
    expect(plugin.timelineDays).toBe(30);

    plugin.setMotion('lite');
    expect(plugin.motionPref).toBe('lite');
    plugin.setMotion('off');
    expect(plugin.motionPref).toBe('off');
    expect(plugin.effectiveMotion).toBe('off');
    plugin.setMotion('full');
    expect(plugin.effectiveMotion).toBe('full');
    plugin.setDensity('comfort');
    expect(plugin.density).toBe('comfort');
    plugin.setDensity('normal');
    expect(plugin.density).toBe('normal');
    plugin.setHeadStyle('none');
    expect(plugin.headStyle).toBe('none');
    plugin.setHeadStyle('week');
    expect(plugin.headStyle).toBe('week');
    plugin.setSizePreset('720');
    expect(plugin.sizePreset).toBe('720');
    plugin.setSizePreset('last');
    expect(plugin.sizePreset).toBe('last');
    plugin.setLangPref('en');
    expect(plugin.langPref).toBe('en');

    expect(plugin.qqGroupNumber()).toMatch(/^\d+$/);
    expect(plugin.repoUrl()).toContain('http');
    expect(plugin.patronCount()).toBeGreaterThanOrEqual(0);
  });

  it('灵动岛开关、样式、停留与 provider 白名单', async () => {
    const { plugin } = await boot();
    plugin.setIslandEnabled(false);
    expect(plugin.islandEnabled).toBe(false);
    plugin.setIslandStyle('minimal');
    expect(plugin.islandStyle).toBe('minimal');
    plugin.setIslandStyle('paper');
    expect(plugin.islandStyle).toBe('paper');
    plugin.setIslandDwell(99);
    expect(plugin.islandDwellMs).toBe(30_000);
    plugin.setIslandDwell(-3);
    expect(plugin.islandDwellMs).toBe(0);
    plugin.setIslandPrivacy(false);
    expect(plugin.islandPrivacy).toBe(false);
    plugin.setProviderAllowed('demo', true);
    expect(plugin.isProviderAllowed('demo')).toBe(true);
    plugin.setProviderAllowed('demo', false);
    expect(plugin.isProviderAllowed('demo')).toBe(false);
  });
});

describe('副本', () => {
  it('新建、改名、设主、复制、删除与排序', async () => {
    const { plugin } = await boot();
    expect(plugin.mainCopyId).toBe('main');
    expect(plugin.copyName('main')).toBe('主面板');

    const created = plugin.createCopy();
    expect(plugin.copies.size).toBe(2);
    expect(plugin.copyName(created.data.id)).toBe('面板');

    expect(plugin.renameCopy(created.data.id, '  工作  ')).toBeNull();
    expect(plugin.copyName(created.data.id)).toBe('工作');
    expect(plugin.renameCopy(created.data.id, '   ')).toBeTruthy();
    expect(plugin.renameCopy('nope', 'x')).toBeTruthy();

    expect(plugin.setMainCopy(created.data.id)).toBe(true);
    expect(plugin.mainCopyId).toBe(created.data.id);
    expect(plugin.setMainCopy('nope')).toBe(false);

    const dup = plugin.duplicateCopy('main');
    expect(dup).not.toBeNull();
    expect(plugin.copies.size).toBe(3);

    expect(plugin.setCopyIcon('main', 'star')).toBeUndefined();
    expect(plugin.getCopyData('main').icon).toBe('star');
    plugin.setCopyColor('main', '#112233');
    expect(plugin.getCopyData('main').color).toBe('#112233');
    plugin.setCopyColor('main', 'red');
    expect(plugin.getCopyData('main').color).toBeUndefined();
    plugin.setCopySplit('main', 1.4);
    expect(plugin.copySplit('main')).toBe(0.8);
    plugin.resetSplit('main');
    expect(plugin.copySplit('main')).toBe(0.46);
    plugin.setCopyFloatSize('main', { w: 900, h: 640 });
    expect(plugin.getCopyData('main').floatSize).toEqual({ w: 900, h: 640 });
    plugin.resetCopyBounds('main');

    expect(plugin.deleteCopy('nope')).toBe(false);
    expect(plugin.deleteCopy(plugin.mainCopyId || 'main')).toBe(false);
    expect(plugin.setMainCopy('main')).toBe(true);
    expect(plugin.deleteCopy(created.data.id)).toBe(true);
    expect(plugin.copies.size).toBe(2);
  });

  it('导出与导入布局', async () => {
    const { plugin } = await boot();
    const dump = plugin.copyLayout();
    expect(dump.version).toBe(1);
    expect(dump.copies).toHaveLength(1);

    const result = plugin.importCopyLayout({
      version: 1,
      copies: [
        { id: 'main', name: '主面板', kind: 'bottom', hidden: ['bz'], split: 0.5 },
        { id: 'extra', name: '附加', kind: 'island', hidden: [], split: 0.3 },
      ],
    });
    expect(result.error).toBeUndefined();
    expect(result.added + result.updated).toBeGreaterThan(0);
    expect(plugin.copyName('main')).toBe('主面板');
    expect([...plugin.copies.values()].some((rt) => rt.data.name === '附加')).toBe(true);

    expect(plugin.importCopyLayout(null).error).toBeTruthy();
    expect(plugin.importCopyLayout({ version: 99 }).error).toBeTruthy();
  });

  it('入口显隐与复位', async () => {
    const { plugin } = await boot();
    expect(plugin.isCopyEntryHidden('main', 'x')).toBe(false);
    plugin.setCopyEntryHidden('main', 'x', true);
    expect(plugin.isCopyEntryHidden('main', 'x')).toBe(true);
    plugin.resetCopyEntries('main');
    expect(plugin.isCopyEntryHidden('main', 'x')).toBe(false);
  });
});

describe('自定义入口', () => {
  it('表单校验与增删改查', async () => {
    const { plugin } = await boot();

    expect(plugin.addEntryFromForm({ name: ' ', kind: 'command', path: 'x' })).toBe(false);
    expect(plugin.addEntryFromForm({ name: '命令', kind: 'command', path: '' })).toBe(false);
    expect(plugin.addEntryFromForm({ name: '链接', kind: 'link', url: 'javascript:1' })).toBe(false);
    expect(plugin.addEntryFromForm({ name: '文件', kind: 'file', path: '' })).toBe(false);
    expect(plugin.addEntryFromForm({ name: '脚本', kind: 'script', path: 'a.txt' })).toBe(false);

    expect(plugin.addEntryFromForm({ name: '命令', kind: 'command', path: 'demo:run' })).toBe(true);
    expect(plugin.getCustomEntries()).toHaveLength(1);
    const id = plugin.getCustomEntries()[0].id;
    expect(plugin.isCustomEntry(id)).toBe(true);
    expect(plugin.getEntry(id)?.name).toBe('命令');
    expect(plugin.getEntry('nope')).toBeUndefined();

    expect(plugin.updateCustomEntry(id, { name: '改名', desc: '说明', hideDesc: true, color: '#abcdef', icon: 'star' })).toBe(true);
    expect(plugin.getEntry(id)?.name).toBe('改名');
    expect(plugin.updateCustomEntry(id, { name: '  ' })).toBe(false);
    expect(plugin.updateCustomEntry('nope', { name: 'x' })).toBe(false);

    expect(plugin.removeCustomEntry('nope')).toBeUndefined();
    plugin.removeCustomEntry(id);
    expect(plugin.getCustomEntries()).toHaveLength(0);

    expect(plugin.addEntryFromForm({ name: '重复', kind: 'command', path: 'demo:run' })).toBe(true);
    expect(plugin.addEntryFromForm({ name: '重复2', kind: 'command', path: 'demo:run' })).toBe(true);
    expect(plugin.getCustomEntries()).toHaveLength(1);
  });

  it('顺序调整只保留可见 id，并可回退', async () => {
    const { plugin } = await boot();
    plugin.addEntryFromForm({ name: 'A', kind: 'link', url: 'https://a.example' });
    plugin.addEntryFromForm({ name: 'B', kind: 'link', url: 'https://b.example' });
    const ids = plugin.getCustomEntries().map((e) => e.id);
    plugin.setEntryOrder([...ids, 'ghost']);
    expect(plugin.orderedEntries().filter((e) => ids.includes(e.id)).map((e) => e.id)).toEqual(ids);
    plugin.reorderEntries([ids[1], ids[0]]);
    expect(plugin.getData().entryOrder?.slice(0, 2)).toEqual([ids[1], ids[0]]);
  });
});

describe('入口提示条（bz 没装 / 未启用）', () => {
  type Priv = {
    refreshCompanions(): Promise<void>;
    entryNotice(): { kind: string; title: string; desc: string; action: string } | null;
    entryNoticeAction(): Promise<void>;
  };

  it('bz 没装时提示安装，点提示条弹出 bz 安装窗', async () => {
    const { plugin } = await boot();
    const p = plugin as unknown as Priv;
    expect(p.entryNotice()).toBeNull();
    await p.refreshCompanions();
    const notice = p.entryNotice()!;
    expect(notice.kind).toBe('missing');
    expect(notice.title).toBe('bz 还没装');
    expect(notice.desc).toBe('装好 bz 后，16 个功能入口会亮起来');
    expect(notice.action).toBe('安装 bz');
    await p.entryNoticeAction();
    await vi.waitFor(() => expect(document.querySelector('.bzhm-host-ext')).not.toBeNull());
    expect(document.querySelector('.bzhm-host-ext-title')?.textContent).toBe('bz');
  });

  it('bz 装了没启用时提示启用，点一下启用并刷新入口', async () => {
    const { app, plugin } = await boot();
    const p = plugin as unknown as Priv;
    app.plugins.manifests['bz'] = { version: '1.44.11' };
    app.vault.adapter.read.mockImplementation(async (path: string) =>
      path.endsWith('/bz/manifest.json') ? JSON.stringify({ id: 'bz', version: '1.44.11' }) : '');
    app.plugins.enablePluginAndSave = vi.fn(async (id: string) => {
      app.plugins.plugins[id] = {};
      app.plugins.enabledPlugins.add(id);
    });
    await p.refreshCompanions();
    const notice = p.entryNotice()!;
    expect(notice.kind).toBe('disabled');
    expect(notice.title).toBe('bz 未启用');
    expect(notice.desc).toBe('启用后，16 个功能入口就能用');
    expect(notice.action).toBe('启用 bz');
    await p.entryNoticeAction();
    expect(app.plugins.enablePluginAndSave).toHaveBeenCalledWith('bz');
    expect(__notices.some((n) => n.message === '已启用 bz')).toBe(true);
    expect(p.entryNotice()).toBeNull();
  });

  it('bz 已启用后不再有提示条；启用失败给出到设置里启用的提示', async () => {
    const { app, plugin } = await boot();
    const p = plugin as unknown as Priv;
    app.plugins.manifests['bz'] = { version: '1.44.11' };
    app.plugins.enabledPlugins.add('bz');
    app.plugins.plugins['bz'] = {};
    app.vault.adapter.read.mockImplementation(async (path: string) =>
      path.endsWith('/bz/manifest.json') ? JSON.stringify({ id: 'bz', version: '1.44.11' }) : '');
    await p.refreshCompanions();
    expect(p.entryNotice()).toBeNull();

    const second = await boot();
    second.app.plugins.manifests['bz'] = { version: '1.44.11' };
    second.app.vault.adapter.read.mockImplementation(async (path: string) =>
      path.endsWith('/bz/manifest.json') ? JSON.stringify({ id: 'bz', version: '1.44.11' }) : '');
    second.app.plugins.enablePluginAndSave = vi.fn(async () => {});
    await (second.plugin as unknown as Priv).refreshCompanions();
    await (second.plugin as unknown as Priv).entryNoticeAction();
    expect(__notices.some((n) => n.message.includes('没能自动启用'))).toBe(true);
  });
});