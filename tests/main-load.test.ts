import { afterEach, describe, expect, it, vi } from 'vitest';
import BzHomePlugin from '../src/main';

function makeApp() {
  return {
    workspace: {
      on: vi.fn(() => ({})),
      onLayoutReady: vi.fn(),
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
      getName: vi.fn(() => '库'),
    },
    commands: { commands: {}, listCommands: vi.fn(() => []), removeCommand: vi.fn() },
  };
}

function activatedApp() {
  const app = makeApp();
  app.workspace.onLayoutReady = vi.fn((cb: () => void) => cb());
  return app;
}

const activatedData = {
  activation: { v: 2, code: 'stored', kind: 'beta', at: 0, id: 'beta-0', vault: '库' },
  copies: [{ id: 'main', name: '主面板', kind: 'float', open: true }],
  lang: 'zh',
};

afterEach(() => {
  localStorage.clear();
  document.body.replaceChildren();
  vi.restoreAllMocks();
});

describe('未激活时启动', () => {
  it('只注册激活卡与设置页，不建副本', async () => {
    const app = makeApp();
    const plugin = new BzHomePlugin(app as never, { id: 'bz-home', version: '1.0.0' } as never);
    await plugin.onload();

    expect(plugin.copies.size).toBe(0);
    expect(plugin.commands.map((c) => c.id)).toEqual(['open']);
    expect(plugin.settingTabs).toHaveLength(1);

    const open = plugin.commands[0] as unknown as { callback: () => void };
    expect(() => open.callback()).not.toThrow();
  });

  it('卸载后清掉全局桥与 body 标记', async () => {
    const app = makeApp();
    const plugin = new BzHomePlugin(app as never, { id: 'bz-home', version: '1.0.0' } as never);
    await plugin.onload();
    plugin.onunload();
    expect((window as unknown as Record<string, unknown>).bzHome).toBeUndefined();
  });
});

describe('已激活时启动', () => {
  async function boot() {
    const app = activatedApp();
    const plugin = new BzHomePlugin(app as never, { id: 'bz-home', version: '1.0.0' } as never);
    (plugin as unknown as { __data: unknown }).__data = activatedData;
    await plugin.onload();
    return { app, plugin };
  }

  it('建副本、注册视图与命令、挂出浮窗和桥', async () => {
    const { plugin } = await boot();

    expect([...plugin.copies.keys()]).toEqual(['main']);
    expect(plugin.views.size).toBe(1);
    expect(plugin.commands.some((c) => c.id === 'open')).toBe(true);
    expect(plugin.commands.length).toBeGreaterThan(1);
    expect(document.querySelector('.bzhm-host-float-layer')).not.toBeNull();
    const bridge = (window as unknown as Record<string, unknown>).bzHome as {
      isOpen: () => boolean;
      close: () => void;
    };
    expect(bridge?.isOpen()).toBe(true);
    bridge.close();
    expect(bridge.isOpen()).toBe(false);

    plugin.onunload();
    expect(document.querySelector('.bzhm-host-float-layer')).toBeNull();
  });

  it('本地桥可注册、列出与注销入口', async () => {
    const { plugin } = await boot();
    const bridge = (window as unknown as Record<string, unknown>).bzHome as {
      register: (e: Record<string, unknown>) => void;
      unregister: (id: string) => void;
      unregisterOwner: (owner: string) => void;
      list: () => Array<{ id: string }>;
    };
    bridge.register({
      id: 'third:demo', name: '示例', icon: 'star', owner: 'third-party', order: 1,
      target: { kind: 'command', id: 'demo' }, run: () => {},
    });
    expect(bridge.list().some((e) => e.id === 'third:demo')).toBe(true);
    bridge.unregister('third:demo');
    expect(bridge.list().some((e) => e.id === 'third:demo')).toBe(false);

    bridge.register({
      id: 'third:a', name: 'A', icon: 'star', owner: 'third-party', order: 1,
      target: { kind: 'command', id: 'demo' }, run: () => {},
    });
    bridge.unregisterOwner('third-party');
    expect(bridge.list().some((e) => e.id === 'third:a')).toBe(false);
    plugin.onunload();
  });

  it('重复 onunload 不抛', async () => {
    const { plugin } = await boot();
    plugin.onunload();
    expect(() => plugin.onunload()).not.toThrow();
  });
});