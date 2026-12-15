import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { __setIconIds } from 'obsidian';
import { EntryRowMenu, EntryDeleteDialog, EntryEditOverlay } from '../src/entry-edit-overlay';

__setIconIds([
  'lucide-pen',
  'lucide-trash',
  'lucide-search',
  'lucide-box',
  ...Array.from({ length: 200 }, (_, i) => `lucide-icon-${String(i).padStart(3, '0')}`),
]);

function entry(overrides: Record<string, unknown> = {}) {
  return {
    id: 'user:1',
    owner: 'user',
    name: '旧名字',
    desc: '旧副题',
    icon: '',
    color: '#123456',
    target: { kind: 'link', value: 'https://example.com' },
    ...overrides,
  } as never;
}

function pluginStub(ok = true) {
  return { updateCustomEntry: vi.fn(() => ok) } as never;
}

afterEach(() => {
  document.body.replaceChildren();
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe('行右键菜单', () => {
  it('弹出两项、落在视口内，点编辑回调', () => {
    const menu = new EntryRowMenu();
    const onEdit = vi.fn();
    menu.showAt(100000, 50, onEdit, vi.fn());
    const el = document.querySelector('.bzhm-menu--entry') as HTMLElement;
    expect(el.querySelectorAll('.bzhm-menu-item')).toHaveLength(2);
    expect(el.style.left).toBe(`${window.innerWidth - 8}px`);
    expect(el.style.top).toBe('50px');
    (el.querySelector('[data-entry-menu="edit"]') as HTMLElement).click();
    expect(onEdit).toHaveBeenCalledTimes(1);
    expect(document.querySelector('.bzhm-menu--entry')).toBeNull();
  });

  it('点删除回调，点空白不回调', () => {
    const menu = new EntryRowMenu();
    const onDelete = vi.fn();
    menu.showAt(10, 10, vi.fn(), onDelete);
    const el = document.querySelector('.bzhm-menu--entry') as HTMLElement;
    el.click();
    expect(onDelete).not.toHaveBeenCalled();
    (el.querySelector('[data-entry-menu="delete"]') as HTMLElement).click();
    expect(onDelete).toHaveBeenCalledTimes(1);
  });

  it('Esc 关闭菜单', () => {
    const menu = new EntryRowMenu();
    menu.showAt(10, 10, vi.fn(), vi.fn());
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    expect(document.querySelector('.bzhm-menu--entry')).toBeNull();
  });

  it('外部按下关闭，菜单内部按下保留', () => {
    const menu = new EntryRowMenu();
    menu.showAt(10, 10, vi.fn(), vi.fn());
    (document.querySelector('[data-entry-menu="edit"]') as HTMLElement).dispatchEvent(
      new Event('pointerdown', { bubbles: true }),
    );
    expect(document.querySelector('.bzhm-menu--entry')).not.toBeNull();
    document.body.dispatchEvent(new Event('pointerdown', { bubbles: true }));
    expect(document.querySelector('.bzhm-menu--entry')).toBeNull();
  });

  it('方向键在两项间循环', () => {
    const menu = new EntryRowMenu();
    menu.showAt(10, 10, vi.fn(), vi.fn());
    const el = document.querySelector('.bzhm-menu--entry') as HTMLElement;
    const items = Array.from(el.querySelectorAll<HTMLElement>('.bzhm-menu-item'));
    el.focus();
    el.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));
    expect(document.activeElement).toBe(items[0]);
    el.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));
    expect(document.activeElement).toBe(items[1]);
    el.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true }));
    expect(document.activeElement).toBe(items[0]);
    el.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true }));
    expect(document.activeElement).toBe(items[1]);
  });

  it('滚动、窗口缩放、失焦都关闭', () => {
    const menu = new EntryRowMenu();
    menu.showAt(10, 10, vi.fn(), vi.fn());
    document.dispatchEvent(new Event('scroll'));
    expect(document.querySelector('.bzhm-menu--entry')).toBeNull();

    menu.showAt(10, 10, vi.fn(), vi.fn());
    window.dispatchEvent(new Event('resize'));
    expect(document.querySelector('.bzhm-menu--entry')).toBeNull();

    menu.showAt(10, 10, vi.fn(), vi.fn());
    window.dispatchEvent(new Event('blur'));
    expect(document.querySelector('.bzhm-menu--entry')).toBeNull();
  });
});

describe('删除确认', () => {
  it('显示转义后的名字，取消关闭', () => {
    const dialog = new EntryDeleteDialog();
    dialog.open('<b>坏名字</b>', vi.fn());
    expect(document.querySelector('.bzhm-ee-confirm-title')?.textContent).toContain('<b>坏名字</b>');
    (document.querySelector('[data-ee-confirm-cancel]') as HTMLElement).click();
    expect(document.querySelector('[data-bzhm-mdl="entry-delete"]')).toBeNull();
  });

  it('确认先关窗再执行删除', () => {
    const dialog = new EntryDeleteDialog();
    const onConfirm = vi.fn(() => {
      expect(document.querySelector('[data-bzhm-mdl="entry-delete"]')).toBeNull();
    });
    dialog.open('入口', onConfirm);
    (document.querySelector('[data-ee-confirm-ok]') as HTMLElement).click();
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });

  it('Esc 与遮罩都算取消，Tab 在两个按钮间循环', () => {
    const dialog = new EntryDeleteDialog();
    dialog.open('入口', vi.fn());
    const [cancel, ok] = Array.from(document.querySelectorAll<HTMLElement>('[data-ee-confirm-cancel], [data-ee-confirm-ok]'));
    cancel.focus();
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab' }));
    expect(document.activeElement).toBe(ok);
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', shiftKey: true }));
    expect(document.activeElement).toBe(cancel);

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(document.querySelector('[data-bzhm-mdl="entry-delete"]')).toBeNull();

    dialog.open('入口', vi.fn());
    (document.querySelector('[data-bzhm-mdl="entry-delete"]') as HTMLElement).click();
    expect(document.querySelector('[data-bzhm-mdl="entry-delete"]')).toBeNull();
  });
});

describe('编辑入口', () => {
  beforeEach(() => {
    __setIconIds(['lucide-pen', 'lucide-trash', 'lucide-search', 'lucide-box',
      ...Array.from({ length: 200 }, (_, i) => `lucide-icon-${String(i).padStart(3, '0')}`)]);
  });

  it('打开时带入旧值，预览与调色盘按当前值点亮', async () => {
    const onDone = vi.fn();
    const overlay = new EntryEditOverlay(pluginStub() as never, entry(), onDone);
    overlay.open();
    expect(document.querySelector('[data-ee-preview-name]')?.textContent).toBe('旧名字');
    expect((document.querySelector('[data-ee-name]') as HTMLInputElement).value).toBe('旧名字');
    expect((document.querySelector('[data-ee-desc]') as HTMLInputElement).value).toBe('旧副题');
    expect((document.querySelector('[data-ee-preview-ic]') as HTMLElement).style.getPropertyValue('--c')).toBe('#123456');
    expect((document.querySelector('[data-ee-save]') as HTMLButtonElement).disabled).toBe(false);
    await new Promise((r) => window.setTimeout(r, 0));
    expect(document.activeElement).toBe(document.querySelector('[data-ee-name]'));
    overlay.close();
  });

  it('改名实时同步预览；清空名字禁用保存', () => {
    const overlay = new EntryEditOverlay(pluginStub() as never, entry());
    overlay.open();
    const input = document.querySelector('[data-ee-name]') as HTMLInputElement;
    input.value = '新名字';
    input.dispatchEvent(new Event('input', { bubbles: true }));
    expect(document.querySelector('[data-ee-preview-name]')?.textContent).toBe('新名字');
    input.value = '   ';
    input.dispatchEvent(new Event('input', { bubbles: true }));
    expect((document.querySelector('[data-ee-save]') as HTMLButtonElement).disabled).toBe(true);
    overlay.close();
  });

  it('保存把名称、副题、图标、颜色交给插件，成功后关窗', () => {
    const plugin = pluginStub();
    const onDone = vi.fn();
    const overlay = new EntryEditOverlay(plugin as never, entry(), onDone);
    overlay.open();
    const name = document.querySelector('[data-ee-name]') as HTMLInputElement;
    name.value = '  改过的名字  ';
    name.dispatchEvent(new Event('input', { bubbles: true }));
    (document.querySelector('[data-ee-save]') as HTMLElement).click();
    expect(plugin.updateCustomEntry).toHaveBeenCalledWith('user:1', {
      name: '改过的名字',
      desc: '旧副题',
      hideDesc: false,
      icon: '',
      color: '#123456',
    });
    expect(onDone).toHaveBeenCalledWith(true);
    expect(document.querySelector('[data-bzhm-mdl="entry-edit"]')).toBeNull();
  });

  it('副题清空且动过 → hideDesc 记 true', () => {
    const plugin = pluginStub();
    const overlay = new EntryEditOverlay(plugin as never, entry());
    overlay.open();
    const desc = document.querySelector('[data-ee-desc]') as HTMLInputElement;
    desc.value = ' ';
    desc.dispatchEvent(new Event('input', { bubbles: true }));
    (document.querySelector('[data-ee-save]') as HTMLElement).click();
    expect((plugin.updateCustomEntry as ReturnType<typeof vi.fn>).mock.calls[0][1].hideDesc).toBe(true);
  });

  it('插件拒绝保存时窗不关', () => {
    const overlay = new EntryEditOverlay(pluginStub(false) as never, entry());
    overlay.open();
    (document.querySelector('[data-ee-save]') as HTMLElement).click();
    expect(document.querySelector('[data-bzhm-mdl="entry-edit"]')).not.toBeNull();
    overlay.close();
  });

  it('调色盘点选更新颜色与 aria', () => {
    const plugin = pluginStub();
    const overlay = new EntryEditOverlay(plugin as never, entry());
    overlay.open();
    (document.querySelector('[data-ee-color="#C9A46B"]') as HTMLElement).click();
    expect((document.querySelector('[data-ee-color="#C9A46B"]') as HTMLElement).getAttribute('aria-pressed')).toBe('true');
    (document.querySelector('[data-ee-save]') as HTMLElement).click();
    expect((plugin.updateCustomEntry as ReturnType<typeof vi.fn>).mock.calls[0][1].color).toBe('#C9A46B');
  });

  it('自定义颜色只认 #rrggbb，选中后取消调色盘高亮', () => {
    const overlay = new EntryEditOverlay(pluginStub() as never, entry());
    overlay.open();
    const picker = document.querySelector('[data-ee-color-input]') as HTMLInputElement;
    picker.value = '#abcdef';
    picker.dispatchEvent(new Event('input', { bubbles: true }));
    expect(document.querySelectorAll('.bzhm-ee-color.bzhm-is-on')).toHaveLength(1);
    expect(document.querySelector('.bzhm-ee-color--custom')?.classList.contains('bzhm-is-on')).toBe(true);
    overlay.close();
  });

  it('图标弹层：展开、搜索、点选后收起', () => {
    vi.useFakeTimers();
    const overlay = new EntryEditOverlay(pluginStub() as never, entry());
    overlay.open();
    vi.advanceTimersByTime(0);
    (document.querySelector('[data-ee-icon-toggle]') as HTMLElement).click();
    const pick = document.querySelector('[data-ee-iconpick]') as HTMLElement;
    expect(pick.hidden).toBe(false);
    expect(pick.querySelectorAll('[data-ee-icon-pick]')).toHaveLength(72);

    vi.advanceTimersByTime(0);
    expect(document.activeElement).toBe(document.querySelector('[data-ee-icon-q]'));

    const q = document.querySelector('[data-ee-icon-q]') as HTMLInputElement;
    q.value = 'pen';
    q.dispatchEvent(new Event('input', { bubbles: true }));
    vi.advanceTimersByTime(150);
    const hits = Array.from(document.querySelectorAll<HTMLElement>('[data-ee-icon-pick]'));
    expect(hits.length).toBeGreaterThan(0);
    expect(hits.every((h) => h.dataset.eeIconPick!.includes('pen'))).toBe(true);

    (document.querySelector('[data-ee-icon-pick="pen"]') as HTMLElement).click();
    expect((document.querySelector('[data-ee-icon]') as HTMLInputElement).value).toBe('pen');
    expect((document.querySelector('[data-ee-iconpick]') as HTMLElement).hidden).toBe(true);
    expect(document.querySelector('[data-ee-preview-ic] .bzhm-il-slot')?.getAttribute('data-il-glyph')).toBe('pen');
    overlay.close();
  });

  it('图标列表滚到底再加载一屏', () => {
    const overlay = new EntryEditOverlay(pluginStub() as never, entry());
    overlay.open();
    (document.querySelector('[data-ee-icon-toggle]') as HTMLElement).click();
    const grid = document.querySelector('[data-ee-icons]') as HTMLElement;
    expect(grid.children).toHaveLength(72);
    Object.defineProperty(grid, 'scrollHeight', { value: 1000, configurable: true });
    Object.defineProperty(grid, 'clientHeight', { value: 300, configurable: true });
    grid.scrollTop = 700;
    grid.dispatchEvent(new Event('scroll', { bubbles: true }));
    expect(grid.children).toHaveLength(144);
    overlay.close();
  });

  it('Esc 先收图标弹层，再关整个窗', () => {
    const onDone = vi.fn();
    const overlay = new EntryEditOverlay(pluginStub() as never, entry(), onDone);
    overlay.open();
    (document.querySelector('[data-ee-icon-toggle]') as HTMLElement).click();
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect((document.querySelector('[data-ee-iconpick]') as HTMLElement).hidden).toBe(true);
    expect(document.querySelector('[data-bzhm-mdl="entry-edit"]')).not.toBeNull();
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(document.querySelector('[data-bzhm-mdl="entry-edit"]')).toBeNull();
    expect(onDone).toHaveBeenCalledWith(false);
  });

  it('取消、遮罩、Enter 提交三条出口都对', () => {
    const onDone = vi.fn();
    const plugin = pluginStub();
    const overlay = new EntryEditOverlay(plugin as never, entry(), onDone);
    overlay.open();
    (document.querySelector('[data-ee-cancel]') as HTMLElement).click();
    expect(onDone).toHaveBeenLastCalledWith(false);

    const second = new EntryEditOverlay(plugin as never, entry(), onDone);
    second.open();
    (document.querySelector('[data-bzhm-mdl="entry-edit"]') as HTMLElement).click();
    expect(onDone).toHaveBeenLastCalledWith(false);

    const third = new EntryEditOverlay(plugin as never, entry(), onDone);
    third.open();
    const name = document.querySelector('[data-ee-name]') as HTMLInputElement;
    name.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    expect(plugin.updateCustomEntry).toHaveBeenCalledTimes(1);
    expect(onDone).toHaveBeenLastCalledWith(true);
  });
});