import { afterEach, describe, expect, it, vi } from 'vitest';
import BzHomePlugin from '../src/main';
import { openSupportModal } from '../src/support-modal';
import { showAnnouncement } from '../src/announcement';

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

function readyApp() {
  const app = makeApp();
  app.workspace.onLayoutReady = vi.fn((cb: () => void) => cb());
  return app;
}

const baseData = {
  copies: [{ id: 'main', name: '主面板', kind: 'float', open: true }],
  lang: 'zh',
};

afterEach(() => {
  localStorage.clear();
  document.body.replaceChildren();
  vi.restoreAllMocks();
});

describe('首次启动（无存档）', () => {
  it('直接建副本并挂出浮窗，不再要求内测激活', async () => {
    const app = readyApp();
    const plugin = new BzHomePlugin(app as never, { id: 'bz-home', version: '1.0.0' } as never);
    await plugin.onload();

    expect([...plugin.copies.keys()]).toEqual(['main']);
    expect(document.querySelector('.bzhm-host-float-layer')).not.toBeNull();
    expect(document.querySelector('.bzhm-activate-layer')).toBeNull();
    expect(plugin.commands.some((c) => c.id === 'open')).toBe(true);

    plugin.onunload();
    expect((window as unknown as Record<string, unknown>).bzHome).toBeUndefined();
  });
});

describe('启动', () => {
  async function boot() {
    const app = readyApp();
    const plugin = new BzHomePlugin(app as never, { id: 'bz-home', version: '1.0.0' } as never);
    (plugin as unknown as { __data: unknown }).__data = baseData;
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

  it('卸载时收掉支持作者与公告弹层，不留监听与残层', async () => {
    const { plugin } = await boot();
    openSupportModal({ links: { repo: '', video: '', releases: '', sponsor: '', qqGroup: '1130883117' } });
    showAnnouncement({ app: {} as never, data: { id: 'a1', lang: 'zh', title: '公告', summary: null, blocks: [] }, onClose: () => {} });
    expect(document.querySelector('.bzhm-sup-layer')).not.toBeNull();
    expect(document.querySelector('.bzhm-ann-layer')).not.toBeNull();
    plugin.onunload();
    expect(document.querySelector('.bzhm-sup-layer')).toBeNull();
    expect(document.querySelector('.bzhm-ann-layer')).toBeNull();
  });
});
