import { afterEach, describe, expect, it, vi } from 'vitest';
import { Platform } from 'obsidian';
import { HostManager, KIND_NAME, kindLabel } from '../src/host/host';
import { HomeView, HOME_VIEW_PREFIX, HOME_VIEW_TYPE, homeViewType } from '../src/host/view';
import { t } from '../src/i18n';

function makePanel() {
  const root = document.createElement('div');
  root.className = 'bzhm-host';
  const panel = document.createElement('div');
  panel.className = 'bzhm-panel';
  root.appendChild(panel);
  return {
    root,
    panel,
    get: vi.fn(() => root),
    ensure: vi.fn(() => root),
    setHost: vi.fn(),
    render: vi.fn(),
    setCopyName: vi.fn(),
    toggleFormMenuAt: vi.fn(),
    closeShapeMenu: vi.fn(),
    destroy: vi.fn(),
  };
}

function makePlugin(over: Record<string, unknown> = {}) {
  const workspace = {
    iterateAllLeaves: vi.fn(),
    getLeavesOfType: vi.fn(() => []),
    getLeftLeaf: vi.fn(() => null),
    getRightLeaf: vi.fn(() => null),
    revealLeaf: vi.fn(async () => {}),
    activeLeaf: null,
    on: vi.fn(),
    offref: vi.fn(),
  };
  return {
    app: { workspace },
    manifest: { id: 'bz-home' },
    restoreFloat: true,
    sizePreset: '840',
    getCopyData: vi.fn(() => ({ kind: 'float', float: { x: 40, y: 50 }, floatSize: { w: 700, h: 500 } })),
    patchCopy: vi.fn(),
    touchCopy: vi.fn(),
    setActiveCopy: vi.fn(),
    fallbackActive: vi.fn(),
    refreshCompanionStates: vi.fn(),
    viewTypeOf: (id: string) => (id === 'main' ? HOME_VIEW_TYPE : `${HOME_VIEW_PREFIX}-${id}`),
    ...over,
  };
}

const hosts: HostManager[] = [];

function makeHost(pluginOver: Record<string, unknown> = {}) {
  const plugin = makePlugin(pluginOver);
  const panel = makePanel();
  const host = new HostManager(plugin as never, panel as never, 'main');
  hosts.push(host);
  return { host, plugin, panel };
}

afterEach(() => {
  while (hosts.length) hosts.pop()?.destroy();
  document.body.replaceChildren();
  vi.useRealTimers();
  vi.restoreAllMocks();
  Platform.isMobile = false;
});

describe('形态名', () => {
  it('11 种形态都有中文名，并跟随语言', () => {
    expect(Object.keys(KIND_NAME)).toHaveLength(11);
    expect(kindLabel('float')).toBe(t('浮窗'));
    expect(kindLabel('edge-left')).toBe(t('左贴边'));
    expect(kindLabel('nope' as never)).toBe(t('浮窗'));
  });
});

describe('浮窗生命周期', () => {
  it('构造时读回位置与尺寸，并把形态交给面板', () => {
    const { host, panel } = makeHost();
    expect(host.kind).toBe('float');
    expect(panel.setHost).toHaveBeenCalledWith('float', t('浮窗'));
  });

  it('showFloat 挂层、套尺寸与坐标并写回配置', () => {
    const { host, plugin, panel } = makeHost();
    host.showFloat();

    const layer = document.querySelector('.bzhm-host-float-layer') as HTMLElement;
    expect(layer).not.toBeNull();
    expect(layer.contains(panel.root)).toBe(true);
    expect(layer.classList.contains('bzhm-hidden')).toBe(false);
    expect(panel.root.classList.contains('bzhm-host-host--float')).toBe(true);
    expect(panel.panel.style.width).toBe('700px');
    expect(panel.panel.style.height).toBe('500px');
    expect(panel.root.style.left).toBe('40px');
    expect(plugin.patchCopy).toHaveBeenCalledWith('main', expect.objectContaining({ open: true }));
    expect(plugin.refreshCompanionStates).toHaveBeenCalled();
    expect(host.isShown()).toBe(true);
  });

  it('用户拖窄过的浮窗尺寸原样保留，不再抬回宽规格', () => {
    vi.spyOn(window, 'innerWidth', 'get').mockReturnValue(1440);
    vi.spyOn(window, 'innerHeight', 'get').mockReturnValue(900);
    const wbCfg = { pages: { float: { order: ['entries', 'timeline', 'workspace'], hidden: [] } } };
    const { host, panel } = makeHost({
      workbenchConfig: vi.fn(() => wbCfg),
      getCopyData: vi.fn(() => ({ kind: 'float', float: null, floatSize: { w: 976, h: 728 } })),
    });
    host.showFloat();
    expect(panel.panel.style.width).toBe('976px');
    expect(panel.panel.style.height).toBe('728px');
  });

  it('含工作台且没有记忆尺寸：首次浮窗也按三栏规格 1320×820', () => {
    vi.spyOn(window, 'innerWidth', 'get').mockReturnValue(1440);
    vi.spyOn(window, 'innerHeight', 'get').mockReturnValue(900);
    const wbCfg = { pages: { float: { order: ['entries', 'timeline', 'workspace'], hidden: [] } } };
    const { host, panel } = makeHost({
      workbenchConfig: vi.fn(() => wbCfg),
      getCopyData: vi.fn(() => ({ kind: 'float', float: null, floatSize: null })),
    });
    host.showFloat();
    expect(panel.panel.style.width).toBe('1320px');
    expect(panel.panel.style.height).toBe('820px');
  });

  it('含工作台的两页组合没有记忆尺寸：默认宽度按该组合给足并排宽度', () => {
    vi.spyOn(window, 'innerWidth', 'get').mockReturnValue(1440);
    vi.spyOn(window, 'innerHeight', 'get').mockReturnValue(900);
    for (const order of [['entries', 'workspace'], ['workspace', 'timeline']]) {
      const wbCfg = { pages: { float: { order, hidden: [] } } };
      const { host, panel } = makeHost({
        workbenchConfig: vi.fn(() => wbCfg),
        getCopyData: vi.fn(() => ({ kind: 'float', float: null, floatSize: null })),
      });
      host.showFloat();
      expect(panel.panel.style.width).toBe('1120px');
      expect(panel.panel.style.height).toBe('720px');
    }
  });

  it('从标签页（笔记）形态切回浮窗时，重建骨架后仍装上左右两个缩放把手', () => {
    vi.spyOn(window, 'innerWidth', 'get').mockReturnValue(1440);
    vi.spyOn(window, 'innerHeight', 'get').mockReturnValue(900);
    const plugin = makePlugin({
      workbenchConfig: vi.fn(() => ({ pages: { float: { order: ['entries', 'workspace'], hidden: [] } } })),
      getCopyData: vi.fn(() => ({ kind: 'tab', float: null, floatSize: { w: 1000, h: 700 } })),
    });
    const panel = makePanel();
    // 模拟真实 Panel.setHost：从 tab 切到 float 会整副重建骨架（旧 panal 子节点全部被清掉）
    panel.setHost = vi.fn((kind: string) => {
      if (kind === 'float') {
        panel.panel.innerHTML = '<div class="bzhm-grip"></div><div class="bzhm-p-body"></div>';
      }
    });
    const host = new HostManager(plugin as never, panel as never, 'main');
    hosts.push(host);
    host.showFloat();
    const handles = panel.panel.querySelectorAll('.bzhm-host-resize-handle');
    expect(handles.length).toBe(2);
    expect(panel.panel.querySelector('.bzhm-host-resize-handle--br')).not.toBeNull();
    expect(panel.panel.querySelector('.bzhm-host-resize-handle--bl')).not.toBeNull();
  });

  it('用户记忆的三栏阈值附近尺寸都按原值显示', () => {
    vi.spyOn(window, 'innerWidth', 'get').mockReturnValue(1600);
    vi.spyOn(window, 'innerHeight', 'get').mockReturnValue(1000);
    const wbCfg = { pages: { float: { order: ['entries', 'timeline', 'workspace'], hidden: [] } } };
    const { host, panel } = makeHost({
      workbenchConfig: vi.fn(() => wbCfg),
      getCopyData: vi.fn(() => ({ kind: 'float', float: null, floatSize: { w: 1181, h: 700 } })),
    });
    host.showFloat();
    expect(panel.panel.style.width).toBe('1181px');
  });

  it('已够三栏宽的记忆尺寸保持用户拖过的大小', () => {
    vi.spyOn(window, 'innerWidth', 'get').mockReturnValue(1600);
    vi.spyOn(window, 'innerHeight', 'get').mockReturnValue(1000);
    const wbCfg = { pages: { float: { order: ['entries', 'timeline', 'workspace'], hidden: [] } } };
    const { host, panel } = makeHost({
      workbenchConfig: vi.fn(() => wbCfg),
      getCopyData: vi.fn(() => ({ kind: 'float', float: null, floatSize: { w: 1280, h: 760 } })),
    });
    host.showFloat();
    expect(panel.panel.style.width).toBe('1280px');
    expect(panel.panel.style.height).toBe('760px');
  });

  it('close 隐藏浮窗、记下关闭并让出「使用中」', () => {
    const { host, plugin } = makeHost();
    host.showFloat();
    host.close();
    const layer = document.querySelector('.bzhm-host-float-layer') as HTMLElement;
    expect(layer.classList.contains('bzhm-hidden')).toBe(true);
    expect(plugin.patchCopy).toHaveBeenCalledWith('main', { open: false });
    expect(plugin.fallbackActive).toHaveBeenCalledWith('main');
    expect(host.isShown()).toBe(false);
  });

  it('reveal 已显示时只抬到前台，不重复挂', () => {
    const { host, plugin, panel } = makeHost();
    host.showFloat();
    panel.ensure.mockClear();
    host.reveal();
    expect(plugin.setActiveCopy).toHaveBeenCalledWith('main');
    expect(plugin.touchCopy).toHaveBeenCalledWith('main');
    expect(panel.ensure).not.toHaveBeenCalled();
  });

  it('open 在已显示时即收起', () => {
    const { host } = makeHost();
    host.showFloat();
    host.open();
    expect(host.isShown()).toBe(false);
  });

  it('Esc 关闭浮窗，但纸感弹层开着时不动', () => {
    const { host } = makeHost();
    host.showFloat();
    document.body.createDiv({ cls: 'bzhm-mdl-layer' });
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(host.isShown()).toBe(true);

    document.querySelector('.bzhm-mdl-layer')?.remove();
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(host.isShown()).toBe(false);
  });

  it('setFloatSize 只落数据，开着时同步内联尺寸', () => {
    const { host, plugin, panel } = makeHost();
    host.showFloat();
    host.setFloatSize({ w: 760, h: 540 });
    expect(plugin.patchCopy).toHaveBeenCalledWith('main', { floatSize: { w: 760, h: 540 } });
    expect(panel.panel.style.width).toBe('760px');
    expect(panel.panel.style.height).toBe('540px');
  });

  it('resetFloatBounds 回到居中与预设尺寸', () => {
    const { host, plugin, panel } = makeHost();
    host.showFloat();
    host.resetFloatBounds();
    expect(plugin.patchCopy).toHaveBeenCalledWith('main', { float: null, floatSize: null });
    expect(panel.root.classList.contains('bzhm-host-host--positioned')).toBe(false);
    expect(panel.root.style.left).toBe('');
    expect(panel.panel.style.width).toBe('840px');
  });

  it('关着的副本 setKind 只记下次形态', () => {
    const { host, plugin, panel } = makeHost();
    host.setKind('island');
    expect(host.kind).toBe('island');
    expect(panel.setHost).toHaveBeenCalledWith('island', t('灵动岛'));
    expect(plugin.patchCopy).toHaveBeenCalledWith('main', { kind: 'island' });
  });

  it('移动端浮窗尺寸交给 CSS，不写内联', () => {
    Platform.isMobile = true;
    const { host, panel } = makeHost();
    host.showFloat();
    expect(panel.panel.style.width).toBe('');
    expect(panel.panel.style.height).toBe('');
  });

  it('旧版 dock / status 形态静默迁移', () => {
    const { host } = makeHost({ getCopyData: () => ({ kind: 'dock' }) });
    expect(host.kind).toBe('bottom');
  });

  it('destroy 摘掉监听并标记已销毁', () => {
    const { host } = makeHost();
    host.showFloat();
    host.destroy();
    expect(host.disposed).toBe(true);
    expect(document.querySelector('.bzhm-host-float-layer')).toBeNull();
  });
});

describe('原生视图壳', () => {
  it('view type 主副本沿用旧名', () => {
    expect(homeViewType('main')).toBe(HOME_VIEW_TYPE);
    expect(homeViewType('s1')).toBe(`${HOME_VIEW_PREFIX}-s1`);
  });

  it('打开时补 data-type 并交给宿主；关闭时交还', async () => {
    const manager = { attachToView: vi.fn(), detachFromView: vi.fn() };
    const leaf = { app: {} } as never;
    const view = new HomeView(leaf, manager as never, HOME_VIEW_PREFIX, () => '入口');
    const host = document.createElement('div');
    host.className = 'workspace-leaf-content';
    host.appendChild(view.containerEl);
    document.body.appendChild(host);

    expect(view.getViewType()).toBe(HOME_VIEW_PREFIX);
    expect(view.getDisplayText()).toBe('入口');
    expect(view.getIcon()).toBe('layout-grid');

    await view.onOpen();
    expect(view.contentEl.classList.contains('bz-home-view-content')).toBe(true);
    expect(host.getAttribute('data-type')).toBe(HOME_VIEW_PREFIX);
    expect(manager.attachToView).toHaveBeenCalledWith(view);

    await view.onClose();
    expect(manager.detachFromView).toHaveBeenCalledWith(view);
  });
});
