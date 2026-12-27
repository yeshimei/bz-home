import { afterEach, describe, expect, it, vi } from 'vitest';
import BzHomePlugin from '../src/main';

function makePlugin() {
  const app = {
    workspace: { on: vi.fn(() => ({})), onLayoutReady: vi.fn(), getLeavesOfType: vi.fn(() => []) },
    vault: { configDir: '.obsidian', adapter: { exists: vi.fn(async () => false), read: vi.fn(async () => ''), write: vi.fn(async () => {}), mkdir: vi.fn(async () => {}) }, on: vi.fn(() => ({})), getFiles: vi.fn(() => []), getName: vi.fn(() => '库') },
    commands: { commands: {}, listCommands: vi.fn(() => []), removeCommand: vi.fn() },
  };
  return new BzHomePlugin(app as never, { id: 'bz-home', version: '1.0.0' } as never);
}

afterEach(() => {
  document.body.replaceChildren();
  vi.restoreAllMocks();
});

describe('启动清理残留 DOM · 整页只扫一遍', () => {
  it('两批选择器各合并成一次 querySelectorAll（加 data-type 那条共 3 次），旧外壳与临时类照常清掉', () => {
    const plugin = makePlugin();
    const oldShell = document.createElement('div');
    oldShell.className = 'bz-home-bottom';
    const newShell = document.createElement('div');
    newShell.className = 'bzhm-host-host';
    const leaf = document.createElement('div');
    leaf.className = 'workspace-leaf-content bz-home-spot bzhm-host-tab-glow';
    leaf.setAttribute('data-type', 'bz-home-view-main');
    const keep = document.createElement('div');
    keep.className = 'keep-me';
    document.body.append(oldShell, newShell, leaf, keep);

    const spy = vi.spyOn(document, 'querySelectorAll');
    (plugin as unknown as { scrubStaleDom(): void }).scrubStaleDom();

    expect(spy).toHaveBeenCalledTimes(3);
    expect(document.body.contains(oldShell)).toBe(false);
    expect(document.body.contains(newShell)).toBe(false);
    expect(document.body.contains(leaf)).toBe(true);
    expect(leaf.classList.contains('bz-home-spot')).toBe(false);
    expect(leaf.classList.contains('bzhm-host-tab-glow')).toBe(false);
    expect(leaf.classList.contains('workspace-leaf-content')).toBe(true);
    expect(leaf.hasAttribute('data-type')).toBe(false);
    expect(document.body.contains(keep)).toBe(true);
  });
});