import { afterEach, describe, expect, it, vi } from 'vitest';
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
      getName: vi.fn(() => '库'),
    },
    commands: { commands: {}, listCommands: vi.fn(() => []), removeCommand: vi.fn() },
  };
}

interface GateHook {
  opts: { onActivated: (record: unknown, takeover: boolean) => void };
}

afterEach(() => {
  localStorage.clear();
  document.body.replaceChildren();
  vi.restoreAllMocks();
});

describe('内测码激活', () => {
  it('首次输入有效码后直接打开浮窗并保持显示', async () => {
    const app = makeApp();
    const plugin = new BzHomePlugin(app as never, { id: 'bz-home', version: '1.0.0' } as never);
    await plugin.onload();
    expect(plugin.copies.size).toBe(0);

    const gate = (plugin as unknown as { activationGate: GateHook | null }).activationGate;
    expect(gate).not.toBeNull();
    gate!.opts.onActivated({ v: 2, code: 'stored', kind: 'beta', at: 0, id: 'beta-0' }, true);

    await vi.waitFor(() => expect(plugin.copies.size).toBe(1));
    // 等激活回调里启动流程收尾，再看浮窗最终是不是还开着
    await new Promise((resolve) => setTimeout(resolve, 20));

    const layer = document.querySelector('.bzhm-host-float-layer');
    expect(layer).not.toBeNull();
    expect(layer!.classList.contains('bzhm-hidden')).toBe(false);
    const bridge = (window as unknown as Record<string, unknown>).bzHome as { isOpen: () => boolean };
    expect(bridge.isOpen()).toBe(true);
    expect(plugin.copies.get('main')?.data.open).toBe(true);

    plugin.onunload();
  });
});