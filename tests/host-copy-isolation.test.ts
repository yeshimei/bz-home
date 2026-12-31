import { afterEach, describe, expect, it, vi } from 'vitest';
import BzHomePlugin from '../src/main';
import { IconLinkOverlay } from '../src/icon-link';

function makeApp() {
  const activeLeaf = {
    view: {
      addAction: vi.fn(() => {
        const el = document.createElement('div');
        document.body.appendChild(el);
        return el;
      }),
    },
  };
  return {
    workspace: {
      on: vi.fn(() => ({})),
      onLayoutReady: vi.fn((cb: () => void) => cb()),
      getLeavesOfType: vi.fn(() => []),
      iterateAllLeaves: vi.fn(),
      getLeftLeaf: vi.fn(() => null),
      getRightLeaf: vi.fn(() => null),
      revealLeaf: vi.fn(async () => {}),
      activeLeaf,
      getMostRecentLeaf: vi.fn(() => activeLeaf),
      leftRibbon: { removeRibbonAction: vi.fn() },
      getActiveFile: vi.fn(() => null),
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
      commands: { 'bz-home:open': { name: 'bz home: 打开主面板', icon: 'terminal' } } as Record<string, unknown>,
      listCommands: vi.fn(() => [{ id: 'bz-home:open', name: 'bz home: 打开主面板', icon: 'terminal' }]),
      executeCommandById: vi.fn(),
      removeCommand: vi.fn(),
    },
    plugins: { enabledPlugins: new Set<string>(), manifests: {} },
  };
}

const plugins: BzHomePlugin[] = [];

async function boot(data: unknown) {
  const app = makeApp();
  const plugin = new BzHomePlugin(app as never, { id: 'bz-home', version: '1.0.0' } as never);
  (plugin as unknown as { __data: unknown }).__data = data;
  await plugin.onload();
  plugins.push(plugin);
  app.commands.commands['bz-home:open'] = { name: 'bz home: 打开主面板', icon: 'terminal' };
  return { app, plugin };
}

function twoCopies(over: Record<string, unknown> = {}) {
  return {
    copies: [
      { id: 'main', name: '主面板', kind: 'float', open: false },
      { id: 'copy-b', name: '副面板', kind: 'ribbon', open: false },
    ],
    lang: 'zh',
    ...over,
  };
}

afterEach(() => {
  while (plugins.length) {
    try { plugins.pop()?.onunload(); } catch { /* 已卸载 */ }
  }
  localStorage.clear();
  document.body.replaceChildren();
  vi.useRealTimers();
  vi.restoreAllMocks();
  delete (window as unknown as Record<string, unknown>)['bz-home'];
});

describe('多副本图标触发隔离', () => {
  it('旧数据指向 bz-home:open 的图标链接会被清掉，点击打开本副本图标区入口窗', async () => {
    const { app, plugin } = await boot(twoCopies({
      copies: [
        { id: 'main', name: '主面板', kind: 'float', open: false },
        {
          id: 'copy-b', name: '副面板', kind: 'ribbon', open: false,
          iconLink: { target: { kind: 'command', command: 'bz-home:open' } },
        },
      ],
    }));
    const rt = plugin.copies.get('copy-b')!;
    expect(plugin.getIconLink('copy-b')).toBeUndefined();

    rt.host.mountRibbonEntry();
    const icon = plugin.ribbonIcons.at(-1)!.el;
    expect(icon.getAttribute('aria-label')).toContain('副面板');
    icon.click();

    expect(app.commands.executeCommandById).not.toHaveBeenCalled();
    expect(document.querySelector('.bzhm-host-pop-layer--ribbon')).not.toBeNull();
    expect(document.querySelector('.bzhm-host-pop-layer--header')).toBeNull();
    expect(plugin.copies.get('main')!.host.isShown()).toBe(false);
  });

  it('运行时被塞入 bz-home:open 链接也按本副本默认触发处理', async () => {
    const { app, plugin } = await boot(twoCopies());
    const rt = plugin.copies.get('copy-b')!;
    rt.data.iconLink = { target: { kind: 'command', command: 'bz-home:open' } };
    rt.host.mountRibbonEntry();
    const icon = plugin.ribbonIcons.at(-1)!.el;
    icon.click();

    expect(app.commands.executeCommandById).not.toHaveBeenCalled();
    expect(document.querySelector('.bzhm-host-pop-layer--ribbon')).not.toBeNull();
    expect(plugin.copies.get('main')!.host.isShown()).toBe(false);
  });

  it('保存指向 bz-home:open 的链接等于清空', async () => {
    const { plugin } = await boot(twoCopies());
    plugin.setIconLink('copy-b', { target: { kind: 'command', command: 'bz-home:open' } });
    expect(plugin.getIconLink('copy-b')).toBeUndefined();
  });

  it('链接至其他的命令候选不再出现本插件的「打开主面板」', async () => {
    vi.useFakeTimers();
    const app = makeApp();
    app.commands.listCommands.mockReturnValue([
      { id: 'bz-home:open', name: 'bz home: 打开主面板', icon: 'terminal' },
      { id: 'abc:run', name: 'Abc Run', icon: 'gear' },
    ]);
    app.commands.commands = {
      'bz-home:open': { name: 'bz home: 打开主面板', icon: 'terminal' },
      'abc:run': { name: 'Abc Run', icon: 'gear' },
    };
    const plugin = {
      manifest: { id: 'bz-home' },
      getIconLink: vi.fn(() => null),
      setIconLink: vi.fn(),
      getEntry: vi.fn(),
      vaultIndex: { search: vi.fn(() => []), byPath: vi.fn(() => null) },
    };
    const overlay = new IconLinkOverlay(app as never, plugin as never, 'copy-b');
    overlay.open();
    const search = document.querySelector('[data-il-search]') as HTMLInputElement;
    search.value = 'bz';
    search.dispatchEvent(new Event('input', { bubbles: true }));
    vi.advanceTimersByTime(130);
    expect(document.querySelector('[data-il-pick="command:bz-home:open"]')).toBeNull();

    search.value = 'abc';
    search.dispatchEvent(new Event('input', { bubbles: true }));
    vi.advanceTimersByTime(130);
    expect(document.querySelector('[data-il-pick="command:abc:run"]')).not.toBeNull();
    overlay.close();
  });
});

describe('多副本 Esc 隔离', () => {
  it('按一次 Esc 只关闭当前活动副本，其它已开副本保持打开', async () => {
    const { plugin } = await boot({
      copies: [
        { id: 'main', name: '主面板', kind: 'float', open: true },
        { id: 'copy-b', name: '副面板', kind: 'float', open: true },
      ],
      lang: 'zh',
    });
    const a = plugin.copies.get('main')!;
    const b = plugin.copies.get('copy-b')!;
    a.host.showFloat();
    b.host.showFloat();
    expect(a.host.isShown()).toBe(true);
    expect(b.host.isShown()).toBe(true);

    plugin.setActiveCopy('copy-b');
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));

    expect(b.host.isShown()).toBe(false);
    expect(a.host.isShown()).toBe(true);
  });
});
