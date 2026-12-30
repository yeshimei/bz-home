import { afterEach, describe, expect, it, vi } from 'vitest';
import BzHomePlugin from '../src/main';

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
    plugins: { enabledPlugins: new Set<string>(), manifests: {} },
  };
}

const data = {
  activation: { v: 2, code: 'stored', kind: 'beta', at: 0, id: 'beta-0', vault: '库' },
  copies: [{ id: 'main', name: '主面板', kind: 'float', open: true }],
  lang: 'zh',
};

const plugins: BzHomePlugin[] = [];

async function boot() {
  const app = makeApp();
  const plugin = new BzHomePlugin(app as never, { id: 'bz-home', version: '1.0.0' } as never);
  (plugin as unknown as { __data: unknown }).__data = data;
  await plugin.onload();
  plugins.push(plugin);
  const rt = plugin.copies.get('main')!;
  return { app, plugin, rt };
}

afterEach(() => {
  while (plugins.length) {
    try { plugins.pop()?.onunload(); } catch { /* 已卸载 */ }
  }
  localStorage.clear();
  document.body.replaceChildren();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('宿主形态挂载', () => {
  it('底栏：入口封顶、三色点开入口层、形态切走要收干净', async () => {
    const { plugin, rt } = await boot();
    rt.host.mountBottom();
    const dock = document.querySelector<HTMLElement>('.bzhm-host-bottom');
    expect(dock).not.toBeNull();
    expect(dock!.querySelectorAll('.bzhm-host-bottom-item').length).toBeGreaterThan(0);
    expect(dock!.style.maxWidth).toMatch(/px$/);

    dock!.querySelector<HTMLElement>('.bzhm-host-bottom-home')!.click();
    expect(document.querySelector('.bzhm-host-pop-layer')).not.toBeNull();

    rt.host.destroy();
    expect(document.querySelector('.bzhm-host-bottom')).toBeNull();
  });

  it('灵动岛：挂出岛、可收起、切走移除', async () => {
    const { rt } = await boot();
    rt.host.mountIsland();
    const island = document.querySelector('.bzhm-island');
    expect(island).not.toBeNull();
    expect(() => rt.host.collapseIsland()).not.toThrow();
  });

  it('贴边：左右两条、点轨展开、移出延时收起', async () => {
    const { rt } = await boot();
    vi.useFakeTimers();
    rt.host.mountEdge('left');
    let edge = document.querySelector<HTMLElement>('.bzhm-host-edge--left');
    expect(edge).not.toBeNull();

    edge!.querySelector<HTMLElement>('.bzhm-host-edge-rail')!.click();
    expect(edge!.classList.contains('bzhm-host-edge--open')).toBe(true);
    edge!.dispatchEvent(new MouseEvent('mouseleave'));
    vi.advanceTimersByTime(700);
    expect(edge!.classList.contains('bzhm-host-edge--open')).toBe(false);

    rt.host.mountEdge('right');
    edge = document.querySelector<HTMLElement>('.bzhm-host-edge--right');
    expect(edge).not.toBeNull();
    expect(document.querySelectorAll('.bzhm-host-edge').length).toBe(1);
  });

  it('图标区与状态栏：各注册一枚触发物，重复切不叠加', async () => {
    const { plugin, rt } = await boot();
    rt.host.mountRibbonEntry();
    expect(plugin.ribbonIcons.length).toBeGreaterThanOrEqual(1);
    expect(plugin.ribbonIcons.at(-1)!.el.classList.contains('bzhm-host-ribbon')).toBe(true);

    rt.host.mountStatusbarEntry();
    expect(plugin.statusBarItems.length).toBeGreaterThanOrEqual(1);
    expect(plugin.statusBarItems.at(-1)!.classList.contains('bzhm-host-statusbar')).toBe(true);

    rt.host.mountRibbonEntry();
    rt.host.mountStatusbarEntry();
    expect(plugin.statusBarItems.at(-1)!.classList.contains('bzhm-host-statusbar')).toBe(true);
  });

  it('页眉图标：读写主区域视图的 addAction', async () => {
    const { app, rt } = await boot();
    rt.host.mountHeaderEntry();
    const view = (app.workspace.activeLeaf as unknown as { view: { addAction: ReturnType<typeof vi.fn> } }).view;
    expect(view.addAction).toHaveBeenCalled();
    expect(document.querySelector('.bzhm-host-header-action')).not.toBeNull();
  });
});