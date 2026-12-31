import { afterEach, describe, expect, it, vi } from 'vitest';
import { __setIconIds } from 'obsidian';
import { CopyRowMenu, CopyEditOverlay, type CopyMenuActions } from '../src/copy-edit-overlay';
import { t } from '../src/i18n';

__setIconIds([
  'lucide-pen', 'lucide-layout', 'lucide-star',
  ...Array.from({ length: 200 }, (_, i) => `lucide-icon-${String(i).padStart(3, '0')}`),
]);

function actions(over: Partial<CopyMenuActions> = {}): CopyMenuActions {
  return {
    isMain: false,
    onRename: vi.fn(),
    onDuplicate: vi.fn(),
    onSettings: vi.fn(),
    onReset: vi.fn(),
    onExport: vi.fn(),
    onDelete: vi.fn(),
    ...over,
  };
}

function copyData(over: Record<string, unknown> = {}) {
  return { name: '侧栏', icon: '', color: undefined, kind: 'float', floatSize: undefined, ...over };
}

function pluginStub(data = copyData(), renameError = '', floatOrder: string[] = ['entries', 'timeline', 'workspace']) {
  return {
    sizePreset: '840',
    getCopyData: vi.fn(() => data),
    copySplit: vi.fn(() => 0.46),
    workbenchConfig: vi.fn(() => ({ pages: { float: { order: floatOrder, hidden: [] } } })),
    renameCopy: vi.fn(() => renameError),
    setCopyIcon: vi.fn(),
    setCopyColor: vi.fn(),
    setCopyKind: vi.fn(),
    setCopyFloatSize: vi.fn(),
    setCopySplit: vi.fn(),
  };
}

afterEach(() => {
  document.body.replaceChildren();
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe('副本行菜单', () => {
  it('主副本没有删除项，其余五项齐全', () => {
    const menu = new CopyRowMenu();
    menu.showAt(10, 10, actions({ isMain: true }));
    expect(document.querySelectorAll('[data-copy-menu]')).toHaveLength(5);
    expect(document.querySelector('[data-copy-menu="delete"]')).toBeNull();
    expect(document.querySelector('.bzhm-menu-sep')).toBeNull();
  });

  it('非主副本多出分隔线与删除项', () => {
    const menu = new CopyRowMenu();
    menu.showAt(10, 10, actions());
    expect(document.querySelectorAll('[data-copy-menu]')).toHaveLength(6);
    expect(document.querySelector('.bzhm-menu-sep')).not.toBeNull();
  });

  it('六种动作各调各的回调，点空白不调', () => {
    const a = actions();
    const menu = new CopyRowMenu();
    menu.showAt(10, 10, a);
    const el = document.querySelector('.bzhm-menu--copy') as HTMLElement;
    el.click();
    for (const key of ['rename', 'duplicate', 'settings', 'reset', 'export']) {
      menu.showAt(10, 10, a);
      (document.querySelector(`[data-copy-menu="${key}"]`) as HTMLElement).click();
    }
    menu.showAt(10, 10, a);
    (document.querySelector('[data-copy-menu="delete"]') as HTMLElement).click();
    expect(a.onRename).toHaveBeenCalledTimes(1);
    expect(a.onDuplicate).toHaveBeenCalledTimes(1);
    expect(a.onSettings).toHaveBeenCalledTimes(1);
    expect(a.onReset).toHaveBeenCalledTimes(1);
    expect(a.onExport).toHaveBeenCalledTimes(1);
    expect(a.onDelete).toHaveBeenCalledTimes(1);
  });

  it('Esc / 外部按下 / 滚动 / 缩放 / 失焦都关闭', () => {
    const menu = new CopyRowMenu();
    menu.showAt(10, 10, actions());
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(document.querySelector('.bzhm-menu--copy')).toBeNull();

    menu.showAt(10, 10, actions());
    document.body.dispatchEvent(new Event('pointerdown', { bubbles: true }));
    expect(document.querySelector('.bzhm-menu--copy')).toBeNull();

    menu.showAt(10, 10, actions());
    document.dispatchEvent(new Event('scroll'));
    expect(document.querySelector('.bzhm-menu--copy')).toBeNull();

    menu.showAt(10, 10, actions());
    window.dispatchEvent(new Event('resize'));
    expect(document.querySelector('.bzhm-menu--copy')).toBeNull();

    menu.showAt(10, 10, actions());
    window.dispatchEvent(new Event('blur'));
    expect(document.querySelector('.bzhm-menu--copy')).toBeNull();
  });

  it('方向键在条目间循环', () => {
    const menu = new CopyRowMenu();
    menu.showAt(10, 10, actions());
    const el = document.querySelector('.bzhm-menu--copy') as HTMLElement;
    const items = Array.from(el.querySelectorAll<HTMLElement>('.bzhm-menu-item'));
    el.focus();
    el.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));
    expect(document.activeElement).toBe(items[0]);
    el.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true }));
    expect(document.activeElement).toBe(items[items.length - 1]);
  });
});

describe('副本设置弹层', () => {
  it('打开带入名称、形态与尺寸，预览写浮窗尺寸', () => {
    const plugin = pluginStub();
    const overlay = new CopyEditOverlay({} as never, plugin as never, 'main', vi.fn());
    overlay.open();
    expect((document.querySelector('[data-copy-edit-name]') as HTMLInputElement).value).toBe('侧栏');
    expect((document.querySelector('[data-copy-edit-kind]') as HTMLSelectElement).value).toBe('float');
    expect(document.querySelector('[data-copy-preview-name]')?.textContent).toBe('侧栏');
    expect(document.querySelector('[data-copy-preview-sub]')?.textContent).toBe(`${t('浮窗')} · 840×600`);
    expect((document.querySelector('[data-copy-edit-split]') as HTMLInputElement).value).toBe('46');
    expect((document.querySelector('[data-copy-size-field]') as HTMLElement).hidden).toBe(false);
    overlay.close();
  });

  it('尺寸预设 720 与已存尺寸优先', () => {
    const small = pluginStub(copyData());
    small.sizePreset = '720';
    const a = new CopyEditOverlay({} as never, small as never, 'main', vi.fn());
    a.open();
    expect((document.querySelector('[data-copy-edit-w]') as HTMLInputElement).value).toBe('720');
    expect((document.querySelector('[data-copy-edit-h]') as HTMLInputElement).value).toBe('520');
    a.close();

    const saved = pluginStub(copyData({ floatSize: { w: 900, h: 700 } }));
    const b = new CopyEditOverlay({} as never, saved as never, 'main', vi.fn());
    b.open();
    expect((document.querySelector('[data-copy-edit-w]') as HTMLInputElement).value).toBe('900');
    expect((document.querySelector('[data-copy-edit-h]') as HTMLInputElement).value).toBe('700');
    b.close();
  });

  it('改名实时同步预览；非浮窗形态收起尺寸字段', () => {
    const overlay = new CopyEditOverlay({} as never, pluginStub() as never, 'main', vi.fn());
    overlay.open();
    const name = document.querySelector('[data-copy-edit-name]') as HTMLInputElement;
    name.value = '新名字';
    name.dispatchEvent(new Event('input', { bubbles: true }));
    expect(document.querySelector('[data-copy-preview-name]')?.textContent).toBe('新名字');
    name.value = '  ';
    name.dispatchEvent(new Event('input', { bubbles: true }));
    expect(document.querySelector('[data-copy-preview-name]')?.textContent).toBe(t('面板'));

    const kind = document.querySelector('[data-copy-edit-kind]') as HTMLSelectElement;
    kind.value = 'left';
    kind.dispatchEvent(new Event('input', { bubbles: true }));
    expect((document.querySelector('[data-copy-size-field]') as HTMLElement).hidden).toBe(true);
    expect(document.querySelector('[data-copy-preview-sub]')?.textContent).toBe(t('左栏页'));
    overlay.close();
  });

  it('宽高夹在允许范围内并同步预览', () => {
    const overlay = new CopyEditOverlay({} as never, pluginStub() as never, 'main', vi.fn());
    overlay.open();
    const w = document.querySelector('[data-copy-edit-w]') as HTMLInputElement;
    w.value = '9999';
    w.dispatchEvent(new Event('input', { bubbles: true }));
    expect(document.querySelector('[data-copy-preview-sub]')?.textContent).toContain('4000×600');
    const h = document.querySelector('[data-copy-edit-h]') as HTMLInputElement;
    h.value = '10';
    h.dispatchEvent(new Event('input', { bubbles: true }));
    expect(document.querySelector('[data-copy-preview-sub]')?.textContent).toContain('4000×260');
    overlay.close();
  });

  it('比例滑杆限制 20–80 并更新输出', () => {
    const plugin = pluginStub();
    const overlay = new CopyEditOverlay({} as never, plugin as never, 'main', vi.fn());
    overlay.open();
    const range = document.querySelector('[data-copy-edit-split]') as HTMLInputElement;
    range.value = '95';
    range.dispatchEvent(new Event('input', { bubbles: true }));
    expect(document.querySelector('[data-copy-split-out]')?.textContent).toBe(t('入口 {a}% · 时间线 {b}%', { a: 80, b: 20 }));
    (document.querySelector('[data-copy-edit-save]') as HTMLElement).click();
    expect(plugin.setCopySplit).toHaveBeenCalledWith('main', 0.8);
  });

  it('时间线排在入口前面时，比例文案按左栏（时间线）读', () => {
    const plugin = pluginStub(copyData(), '', ['timeline', 'entries', 'workspace']);
    const overlay = new CopyEditOverlay({} as never, plugin as never, 'main', vi.fn());
    overlay.open();
    const range = document.querySelector('[data-copy-edit-split]') as HTMLInputElement;
    range.value = '70';
    range.dispatchEvent(new Event('input', { bubbles: true }));
    expect(document.querySelector('[data-copy-split-out]')?.textContent).toBe(t('时间线 {a}% · 入口 {b}%', { a: 70, b: 30 }));
    overlay.close();
  });

  it('调色盘点选 / 自定义颜色 / 跟随形态三条路', () => {
    const plugin = pluginStub(copyData({ color: '#123456' }));
    const overlay = new CopyEditOverlay({} as never, plugin as never, 'main', vi.fn());
    overlay.open();
    expect(document.querySelector('.bzhm-ee-color--custom')?.classList.contains('bzhm-is-on')).toBe(true);

    (document.querySelector('[data-copy-color="#C9A46B"]') as HTMLElement).click();
    expect((document.querySelector('[data-copy-color="#C9A46B"]') as HTMLElement).getAttribute('aria-pressed')).toBe('true');

    (document.querySelector('[data-copy-color-auto]') as HTMLElement).click();
    expect(document.querySelectorAll('.bzhm-ee-color.bzhm-is-on')).toHaveLength(0);

    const custom = document.querySelector('[data-copy-color-input]') as HTMLInputElement;
    custom.value = '#abcdef';
    custom.dispatchEvent(new Event('input', { bubbles: true }));
    expect(document.querySelector('.bzhm-ee-color--custom')?.classList.contains('bzhm-is-on')).toBe(true);

    (document.querySelector('[data-copy-edit-save]') as HTMLElement).click();
    expect(plugin.setCopyColor).toHaveBeenCalledWith('main', '#abcdef');
  });

  it('颜色没动过就存 undefined（跟随形态）', () => {
    const plugin = pluginStub(copyData({ color: undefined }));
    const overlay = new CopyEditOverlay({} as never, plugin as never, 'main', vi.fn());
    overlay.open();
    (document.querySelector('[data-copy-edit-save]') as HTMLElement).click();
    expect(plugin.setCopyColor).toHaveBeenCalledWith('main', undefined);
  });

  it('图标弹层：展开、搜索、点选后收起', () => {
    const overlay = new CopyEditOverlay({} as never, pluginStub() as never, 'main', vi.fn());
    overlay.open();
    (document.querySelector('[data-copy-icon-toggle]') as HTMLElement).click();
    const pick = document.querySelector('[data-copy-iconpick]') as HTMLElement;
    expect(pick.hidden).toBe(false);
    expect(pick.querySelectorAll('[data-copy-icon-pick]')).toHaveLength(72);

    const q = document.querySelector('[data-copy-icon-q]') as HTMLInputElement;
    q.value = 'pen';
    q.dispatchEvent(new Event('input', { bubbles: true }));
    const hits = Array.from(document.querySelectorAll<HTMLElement>('[data-copy-icon-pick]'));
    expect(hits.length).toBeGreaterThan(0);
    expect(hits.every((x) => x.dataset.copyIconPick!.includes('pen'))).toBe(true);

    (document.querySelector('[data-copy-icon-pick="pen"]') as HTMLElement).click();
    expect((document.querySelector('[data-copy-edit-icon]') as HTMLInputElement).value).toBe('pen');
    expect(document.querySelector('[data-copy-preview-ic] .bzhm-il-slot')?.getAttribute('data-il-glyph')).toBe('pen');
    expect((document.querySelector('[data-copy-iconpick]') as HTMLElement).hidden).toBe(true);
    overlay.close();
  });

  it('改名被拒不关窗，改一下输入错误提示消失，再存成功', () => {
    const plugin = pluginStub(copyData(), '名字重复');
    const onDone = vi.fn();
    const overlay = new CopyEditOverlay({} as never, plugin as never, 'main', onDone);
    overlay.open();
    const name = document.querySelector('[data-copy-edit-name]') as HTMLInputElement;
    name.value = '重名';
    name.dispatchEvent(new Event('input', { bubbles: true }));
    name.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    expect(plugin.renameCopy).toHaveBeenCalledWith('main', '重名');
    const err = document.querySelector('[data-copy-edit-err]') as HTMLElement;
    expect(err.hidden).toBe(false);
    expect(err.textContent).toBe('名字重复');
    expect(document.querySelector('[data-bzhm-mdl="copy-edit"]')).not.toBeNull();
    expect(onDone).not.toHaveBeenCalled();

    name.value = '重名二';
    name.dispatchEvent(new Event('input', { bubbles: true }));
    expect(err.hidden).toBe(true);
    expect(err.textContent).toBe('');
    overlay.close();
  });

  it('保存成功按当前值写回所有副本设置并关窗', () => {
    const plugin = pluginStub(copyData({ icon: 'star' }));
    const onDone = vi.fn();
    const overlay = new CopyEditOverlay({} as never, plugin as never, 'main', onDone);
    overlay.open();
    const name = document.querySelector('[data-copy-edit-name]') as HTMLInputElement;
    name.value = '  两个   空格  ';
    name.dispatchEvent(new Event('input', { bubbles: true }));
    (document.querySelector('[data-copy-edit-save]') as HTMLElement).click();
    expect(plugin.renameCopy).toHaveBeenCalledWith('main', '两个 空格');
    expect(plugin.setCopyIcon).toHaveBeenCalledWith('main', 'star');
    expect(plugin.setCopyColor).toHaveBeenCalledWith('main', undefined);
    expect(plugin.setCopyKind).toHaveBeenCalledWith('main', 'float');
    expect(plugin.setCopyFloatSize).toHaveBeenCalledWith('main', { w: 840, h: 600 });
    expect(plugin.setCopySplit).toHaveBeenCalledWith('main', 0.46);
    expect(onDone).toHaveBeenCalledTimes(1);
    expect(document.querySelector('[data-bzhm-mdl="copy-edit"]')).toBeNull();
  });

  it('非浮窗形态不写浮窗尺寸', () => {
    const plugin = pluginStub(copyData({ kind: 'left' }));
    const overlay = new CopyEditOverlay({} as never, plugin as never, 'main', vi.fn());
    overlay.open();
    (document.querySelector('[data-copy-edit-save]') as HTMLElement).click();
    expect(plugin.setCopyKind).toHaveBeenCalledWith('main', 'left');
    expect(plugin.setCopyFloatSize).not.toHaveBeenCalled();
  });

  it('取消、遮罩、Esc 都关窗并回调 onDone', () => {
    const onDone = vi.fn();
    const a = new CopyEditOverlay({} as never, pluginStub() as never, 'main', onDone);
    a.open();
    (document.querySelector('[data-copy-edit-cancel]') as HTMLElement).click();
    expect(onDone).toHaveBeenCalledTimes(1);

    const b = new CopyEditOverlay({} as never, pluginStub() as never, 'main', onDone);
    b.open();
    (document.querySelector('[data-bzhm-mdl="copy-edit"]') as HTMLElement).click();
    expect(onDone).toHaveBeenCalledTimes(2);

    const c = new CopyEditOverlay({} as never, pluginStub() as never, 'main', onDone);
    c.open();
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(onDone).toHaveBeenCalledTimes(3);
    expect(document.querySelector('[data-bzhm-mdl="copy-edit"]')).toBeNull();
  });

  it('打开后可把焦点放到名称并全选', async () => {
    const overlay = new CopyEditOverlay({} as never, pluginStub() as never, 'main', vi.fn());
    overlay.open(true);
    await new Promise((r) => window.setTimeout(r, 0));
    expect(document.activeElement).toBe(document.querySelector('[data-copy-edit-name]'));
    overlay.close();
  });
});