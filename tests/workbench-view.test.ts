import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import { ROW_H, GAP, WorkbenchView, type WorkbenchBridge } from '../src/workbench/view';
import { WorkbenchService } from '../src/workbench/service';
import { defaultWorkbench } from '../src/workbench/model';
import { widgetDef, KNOWN_WIDGET_IDS, ALL_WIDGETS } from '../src/workbench/registry';
import type { WorkbenchConfig } from '../src/workbench/types';

function makeBridge(initial: WorkbenchConfig) {
  const service = new WorkbenchService({ app: null });
  const onChange = vi.fn((next: WorkbenchConfig) => { cfg = next; });
  let cfg = initial;
  const onEditChange = vi.fn();
  const bridge: WorkbenchBridge = {
    config: () => cfg,
    service,
    onChange,
    onEditChange,
  };
  return { bridge, onChange, service, onEditChange };
}

function dragEvent(type: string, dt: { getData: () => string }) {
  const ev = new Event(type, { bubbles: true, cancelable: true });
  Object.defineProperty(ev, 'dataTransfer', { value: dt });
  return ev;
}

function pointerEvent(type: string, x = 0, y = 0) {
  const ev = new Event(type, { bubbles: true, cancelable: true });
  Object.defineProperty(ev, 'button', { value: 0 });
  Object.defineProperty(ev, 'clientX', { value: x });
  Object.defineProperty(ev, 'clientY', { value: y });
  return ev;
}

const click = (el: Element) => el.dispatchEvent(new MouseEvent('click', { bubbles: true }));

describe('WorkbenchView 渲染', () => {
  let host: HTMLElement;

  beforeEach(() => {
    host = document.createElement('div');
    document.body.appendChild(host);
  });

  it('按默认配置渲染卡片，未知 id 跳过', () => {
    const cfg = defaultWorkbench();
    const { bridge } = makeBridge(cfg);
    const view = new WorkbenchView(host, bridge);
    const cards = host.querySelectorAll('.bzhm-wb-card');
    expect(cards.length).toBe(cfg.items.length);
    cards.forEach((card) => {
      expect(card.dataset.iid).toBeTruthy();
      expect(card.dataset.id).toBeTruthy();
      expect(widgetDef(card.dataset.id || '')).toBeTruthy();
    });
    view.destroy();
  });

  it('卡片头部只有 手柄 + 域点 + 标题 + 一个 ⋯ 按钮；不再有旧五连动作按钮', () => {
    const { bridge } = makeBridge(defaultWorkbench());
    const view = new WorkbenchView(host, bridge);
    const card = host.querySelector<HTMLElement>('.bzhm-wb-card')!;
    const hd = card.querySelector<HTMLElement>('.bzhm-wb-hd')!;
    expect(hd.querySelector('.bzhm-wb-hd-handle')?.getAttribute('draggable')).toBe('true');
    expect(hd.querySelector('.bzhm-wb-dot')).toBeTruthy();
    expect(hd.querySelector('.bzhm-wb-name')?.textContent).toBeTruthy();
    expect(hd.querySelectorAll('[data-wb-more]').length).toBe(1);
    expect(card.querySelector('.bzhm-wb-acts')).toBeNull();
    expect(card.querySelector('[data-act]')).toBeNull();
    expect(card.getAttribute('draggable')).toBeNull();
    view.destroy();
  });

  it('空清单渲染空态与添加按钮', () => {
    const cfg = defaultWorkbench();
    cfg.items = [];
    const { bridge } = makeBridge(cfg);
    const view = new WorkbenchView(host, bridge);
    expect(host.querySelector('.bzhm-wb-empty')).toBeTruthy();
    expect(host.querySelector('[data-pick-open]')).toBeTruthy();
    view.destroy();
  });

  it('setConfig 替换配置并重挂卡片', () => {
    const cfg = defaultWorkbench();
    const { bridge } = makeBridge(cfg);
    const view = new WorkbenchView(host, bridge);
    const next = defaultWorkbench();
    next.items = next.items.slice(0, 2);
    view.setConfig(next);
    expect(host.querySelectorAll('.bzhm-wb-card').length).toBe(2);
    view.destroy();
  });

  it('栅格行高常量符合新尺寸体系：ROW_H 58 / GAP 12', () => {
    expect(ROW_H).toBe(58);
    expect(GAP).toBe(12);
  });
});

describe('WorkbenchView 卡片菜单与编辑态', () => {
  let host: HTMLElement;
  let cfg: WorkbenchConfig;
  let bridge: WorkbenchBridge;
  let onChange: ReturnType<typeof vi.fn>;
  let onEditChange: ReturnType<typeof vi.fn>;
  let view: WorkbenchView;

  beforeEach(() => {
    host = document.createElement('div');
    document.body.appendChild(host);
    cfg = defaultWorkbench();
    const made = makeBridge(cfg);
    bridge = made.bridge;
    onChange = made.onChange;
    onEditChange = made.onEditChange;
    view = new WorkbenchView(host, bridge);
  });

  afterEach(() => {
    view.destroy();
    document.querySelectorAll('.bzhm-wb-menu, .bzhm-wb-expand-layer, .bzhm-wb-pick-layer').forEach((n) => n.remove());
  });

  const cards = () => Array.from(host.querySelectorAll<HTMLElement>('.bzhm-wb-card'));
  const openMenu = (card: HTMLElement) => {
    click(card.querySelector('[data-wb-more]')!);
    return document.querySelector<HTMLElement>('.bzhm-wb-menu');
  };
  const menuAct = (act: string) => click(document.querySelector(`.bzhm-wb-menu [data-wb-menu-act="${act}"]`)!);

  it('⋯ 按钮打开纸感浮层菜单（挂 body，不被卡片裁切），含五项与危险项', () => {
    const card = cards()[0];
    const menu = openMenu(card);
    expect(menu).toBeTruthy();
    expect(menu!.parentElement).toBe(document.body);
    expect(Array.from(menu!.querySelectorAll<HTMLElement>('[data-wb-menu-act]')).map((b) => b.dataset.wbMenuAct))
      .toEqual(['expand', 'grow', 'shrink', 'duplicate', 'remove']);
    expect(menu!.querySelector('[data-wb-menu-act="remove"]')?.classList.contains('is-danger')).toBe(true);
    expect(card.querySelector('[data-wb-more]')?.getAttribute('aria-expanded')).toBe('true');
  });

  it('Esc 关闭菜单并把焦点还给 ⋯ 按钮；外点关闭', () => {
    const card = cards()[0];
    openMenu(card);
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    expect(document.querySelector('.bzhm-wb-menu')).toBeNull();
    expect(document.activeElement).toBe(card.querySelector('[data-wb-more]'));

    openMenu(card);
    document.body.dispatchEvent(pointerEvent('pointerdown'));
    expect(document.querySelector('.bzhm-wb-menu')).toBeNull();
  });

  it('菜单键盘可达：ArrowDown / ArrowUp 在可用项之间移动焦点', () => {
    const card = cards()[0];
    const menu = openMenu(card)!;
    const enabled = Array.from(menu.querySelectorAll<HTMLButtonElement>('.bzhm-wb-menu-item:not(:disabled)'));
    expect(document.activeElement).toBe(enabled[0]);
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));
    expect(document.activeElement).toBe(enabled[1]);
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true }));
    expect(document.activeElement).toBe(enabled[0]);
  });

  it('卡片头部右键打开同一菜单', () => {
    const card = cards()[0];
    card.querySelector('.bzhm-wb-hd')!.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true }));
    expect(document.querySelector('.bzhm-wb-menu')).toBeTruthy();
    // 在卡片正文区右键不弹菜单
    document.body.dispatchEvent(pointerEvent('pointerdown'));
    card.querySelector('.bzhm-wb-bd')!.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true }));
    expect(document.querySelector('.bzhm-wb-menu')).toBeNull();
  });

  it('菜单：放大 / 缩小按整档 ±2 回写', () => {
    const card = cards()[0];
    const before = cfg.items[0];
    openMenu(card);
    menuAct('grow');
    expect(onChange).toHaveBeenCalledTimes(1);
    const next: WorkbenchConfig = onChange.mock.calls[0][0];
    const after = next.items.find((x) => x.iid === before.iid);
    expect(after?.w).toBe(Math.min(12, before.w + 2));
    expect(after?.h).toBe(before.h);
    expect(document.querySelector('.bzhm-wb-menu')).toBeNull();

    const card2 = cards()[0];
    openMenu(card2);
    menuAct('shrink');
    const back: WorkbenchConfig = onChange.mock.calls[1][0];
    expect(back.items.find((x) => x.iid === before.iid)?.w).toBe(before.w);
  });

  it('菜单：复制 / 移除回写', () => {
    const before = cfg.items.length;
    openMenu(cards()[0]);
    menuAct('duplicate');
    expect((onChange.mock.calls[0][0] as WorkbenchConfig).items.length).toBe(before + 1);

    openMenu(cards()[0]);
    menuAct('remove');
    expect((onChange.mock.calls[1][0] as WorkbenchConfig).items.length).toBe(before);
  });

  it('最小尺寸的卡：缩小项禁用', () => {
    const card = cards().find((c) => c.dataset.id === 'review-due')!;
    const menu = openMenu(card)!;
    expect(menu.querySelector<HTMLButtonElement>('[data-wb-menu-act="shrink"]')?.disabled).toBe(true);
    expect(menu.querySelector<HTMLButtonElement>('[data-wb-menu-act="grow"]')?.disabled).toBe(false);
  });

  it('编辑态切换：根节点挂 is-editing，并通过 onEditChange 通知面板同步按钮', () => {
    view.toggleEdit();
    expect(host.querySelector('.bzhm-wb')?.classList.contains('is-editing')).toBe(true);
    expect(onEditChange).toHaveBeenLastCalledWith(true);
    expect(view.isEditing()).toBe(true);
    view.toggleEdit();
    expect(host.querySelector('.bzhm-wb')?.classList.contains('is-editing')).toBe(false);
    expect(onEditChange).toHaveBeenLastCalledWith(false);
  });

  it('双击卡片头部放大查看；Esc 关闭', () => {
    const card = cards()[0];
    card.querySelector('.bzhm-wb-hd')!.dispatchEvent(new MouseEvent('dblclick', { bubbles: true }));
    expect(document.querySelector('.bzhm-wb-expand-layer')).toBeTruthy();
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    expect(document.querySelector('.bzhm-wb-expand-layer')).toBeNull();
  });

  it('菜单「放大查看」走同一放大层', () => {
    openMenu(cards()[0]);
    menuAct('expand');
    expect(document.querySelector('.bzhm-wb-expand-layer')).toBeTruthy();
  });

  it('只有手柄能发起拖拽：卡片正文 dragstart 不生效', () => {
    const first = cards()[0];
    const second = cards()[1];
    const dt = { setData: vi.fn(), setDragImage: vi.fn(), getData: () => first.dataset.iid || '', effectAllowed: '' };
    first.querySelector('.bzhm-wb-bd')!.dispatchEvent(dragEvent('dragstart', dt));
    expect(dt.setData).not.toHaveBeenCalled();
    second.dispatchEvent(dragEvent('dragover', dt));
    second.dispatchEvent(dragEvent('drop', dt));
    expect(onChange).not.toHaveBeenCalled();
  });

  it('手柄拖拽排序走 moveItem 并回写 onChange', () => {
    const first = cards()[0];
    const second = cards()[1];
    const dt = { setData: vi.fn(), setDragImage: vi.fn(), getData: () => first.dataset.iid || '', effectAllowed: '' };
    first.querySelector('.bzhm-wb-hd-handle')!.dispatchEvent(dragEvent('dragstart', dt));
    expect(dt.setData).toHaveBeenCalled();
    second.dispatchEvent(dragEvent('dragover', dt));
    second.dispatchEvent(dragEvent('drop', dt));
    expect(onChange).toHaveBeenCalled();
    const next: WorkbenchConfig = onChange.mock.calls[0][0];
    expect(next.items[1].iid).toBe(first.dataset.iid);
  });

  it('缩放手柄松手后回写，尺寸夹在最小与上限之间', () => {
    const card = cards()[0];
    const def = widgetDef(card.dataset.id || '');
    const rs = card.querySelector('.bzhm-wb-rs')!;
    rs.dispatchEvent(pointerEvent('pointerdown'));
    document.dispatchEvent(pointerEvent('pointermove', 40, 20));
    document.dispatchEvent(pointerEvent('pointerup'));
    expect(onChange).toHaveBeenCalled();
    const next: WorkbenchConfig = onChange.mock.calls[0][0];
    const after = next.items.find((x) => x.iid === card.dataset.iid);
    expect(after).toBeTruthy();
    expect(after!.w).toBeGreaterThanOrEqual(def?.minW ?? 1);
    expect(after!.w).toBeLessThanOrEqual(12);
    expect(after!.h).toBeGreaterThanOrEqual(def?.minH ?? 1);
    expect(after!.h).toBeLessThanOrEqual(8);
  });
});

describe('WorkbenchView 组件库（真实预览）', () => {
  let host: HTMLElement;
  let bridge: WorkbenchBridge;
  let onChange: ReturnType<typeof vi.fn>;
  let view: WorkbenchView;

  beforeEach(() => {
    host = document.createElement('div');
    document.body.appendChild(host);
    const made = makeBridge(defaultWorkbench());
    bridge = made.bridge;
    onChange = made.onChange;
    view = new WorkbenchView(host, bridge);
    view.openPicker();
  });

  afterEach(() => {
    view.closePicker();
    view.destroy();
    document.querySelectorAll('.bzhm-wb-pick-layer, .bzhm-wb-menu, .bzhm-wb-expand-layer').forEach((n) => n.remove());
  });

  const layer = () => document.querySelector<HTMLElement>('.bzhm-wb-pick-layer')!;

  it('筛选页签：全部 / 读书 / 复习 / 记账 / 首页 + 搜索框', () => {
    expect(Array.from(layer().querySelectorAll<HTMLElement>('[data-pick-filter]')).map((b) => b.dataset.pickFilter))
      .toEqual(['all', 'reader', 'review', 'bill', 'home']);
    expect(layer().querySelector('[data-pick-search]')).toBeTruthy();
  });

  it('全部 38 个磁贴内直接挂真实 widget（不是 glyph 占位），footer 带域点 / 名称 / 尺寸 / 添加', () => {
    const tiles = Array.from(layer().querySelectorAll<HTMLElement>('.bzhm-wb-pick-card'));
    expect(tiles.length).toBe(ALL_WIDGETS.length);
    for (const tile of tiles) {
      const id = tile.dataset.id!;
      const def = widgetDef(id)!;
      expect(tile.querySelector('.bzhm-wb-pick-prev .bzhm-wb-card .bzhm-wb-bd')?.children.length, id).toBeGreaterThan(0);
      expect(tile.querySelector('.bzhm-wb-pick-glyph')).toBeNull();
      expect(tile.querySelector('.bzhm-wb-pick-desc')).toBeNull();
      expect(tile.querySelector('.bzhm-wb-pick-name')?.textContent).toBe(def.name);
      expect(tile.querySelector('.bzhm-wb-pick-size')?.textContent).toBe(`${def.w}×${def.h}`);
      expect(tile.querySelector('.bzhm-wb-pick-foot .bzhm-wb-dot')).toBeTruthy();
    }
  });

  it('已添加的组件显示「已添加 ✓」，不再给添加按钮', () => {
    const tile = layer().querySelector<HTMLElement>('.bzhm-wb-pick-card[data-id="reader-continue"]')!;
    expect(tile.querySelector('.bzhm-wb-pick-added')?.textContent).toBe('已添加 ✓');
    expect(tile.querySelector('[data-pick-add]')).toBeNull();
  });

  it('按域筛选：读书 / 复习 / 记账各 10 个，首页 8 个', () => {
    const expectN: Record<string, number> = { reader: 10, review: 10, bill: 10, home: 8 };
    for (const [domain, n] of Object.entries(expectN)) {
      click(layer().querySelector(`[data-pick-filter="${domain}"]`)!);
      const tiles = Array.from(layer().querySelectorAll<HTMLElement>('.bzhm-wb-pick-card'));
      expect(tiles.length, domain).toBe(n);
      expect(tiles.every((t) => t.dataset.domain === domain), domain).toBe(true);
      expect(layer().querySelector(`[data-pick-filter="${domain}"]`)?.classList.contains('is-on')).toBe(true);
    }
  });

  it('搜索过滤 + 无结果占位', () => {
    const input = layer().querySelector<HTMLInputElement>('[data-pick-search]')!;
    input.value = '倒计时';
    input.dispatchEvent(new Event('input', { bubbles: true }));
    const tiles = Array.from(layer().querySelectorAll<HTMLElement>('.bzhm-wb-pick-card'));
    expect(tiles.map((t) => t.dataset.id)).toEqual(['home-countdown']);

    input.value = '不存在的组件名xyz';
    input.dispatchEvent(new Event('input', { bubbles: true }));
    expect(layer().querySelector('.bzhm-wb-pick-empty')?.textContent).toContain('没有匹配的组件');
  });

  it('点击添加：回写配置、磁贴变已添加、筛选与搜索状态保留', () => {
    click(layer().querySelector('[data-pick-filter="home"]')!);
    const input = layer().querySelector<HTMLInputElement>('[data-pick-search]')!;
    input.value = '番茄';
    input.dispatchEvent(new Event('input', { bubbles: true }));
    const tile = layer().querySelector<HTMLElement>('.bzhm-wb-pick-card[data-id="home-pomodoro"]')!;
    const addBtn = tile.querySelector<HTMLButtonElement>('[data-pick-add="home-pomodoro"]')!;
    expect(addBtn.textContent).toBe('添加');
    addBtn.click();
    expect(onChange).toHaveBeenCalled();
    expect(KNOWN_WIDGET_IDS.has('home-pomodoro')).toBe(true);
    const after = layer().querySelector<HTMLElement>('.bzhm-wb-pick-card[data-id="home-pomodoro"]')!;
    expect(after.querySelector('.bzhm-wb-pick-added')?.textContent).toBe('已添加 ✓');
    expect(layer().querySelector('[data-pick-filter="home"]')?.classList.contains('is-on')).toBe(true);
    expect(layer().querySelector<HTMLInputElement>('[data-pick-search]')?.value).toBe('番茄');
  });

  it('全部加满（40 张）时添加按钮禁用', () => {
    view.closePicker();
    const full = defaultWorkbench();
    const clock = widgetDef('home-clock')!;
    full.items = Array.from({ length: 40 }, (_, i) => ({
      iid: 'w' + (i + 1), id: 'home-clock', w: clock.w, h: clock.h,
    }));
    const made = makeBridge(full);
    const v2 = new WorkbenchView(document.createElement('div'), made.bridge);
    v2.openPicker();
    const btns = Array.from(document.querySelectorAll<HTMLButtonElement>('.bzhm-wb-pick-layer [data-pick-add]'));
    expect(btns.length).toBeGreaterThan(0);
    expect(btns.every((b) => b.disabled)).toBe(true);
    v2.closePicker();
    v2.destroy();
    view = v2;
  });

  it('关闭前 cleanup：预览里的计时器（时钟 interval）全部清掉，不泄漏', () => {
    const setSpy = vi.spyOn(window, 'setInterval');
    const clearSpy = vi.spyOn(window, 'clearInterval');
    setSpy.mockClear();
    clearSpy.mockClear();
    // 切到首页域会先清掉全部域的预览，再挂首页 8 个真实预览（时钟 + 番茄钟各一个 interval）
    click(layer().querySelector('[data-pick-filter="home"]')!);
    const created = setSpy.mock.results.map((r) => r.value);
    expect(created.length).toBeGreaterThan(0);
    view.closePicker();
    const cleared = clearSpy.mock.calls.map((c) => c[0]);
    for (const id of created) expect(cleared).toContain(id);
    setSpy.mockRestore();
    clearSpy.mockRestore();
  });

  it('筛选切换也会先清掉上一批预览计时器', () => {
    const setSpy = vi.spyOn(window, 'setInterval');
    const clearSpy = vi.spyOn(window, 'clearInterval');
    setSpy.mockClear();
    clearSpy.mockClear();
    click(layer().querySelector('[data-pick-filter="home"]')!);
    const created = setSpy.mock.results.map((r) => r.value);
    expect(created.length).toBeGreaterThan(0);
    clearSpy.mockClear();
    click(layer().querySelector('[data-pick-filter="reader"]')!);
    const cleared = clearSpy.mock.calls.map((c) => c[0]);
    for (const id of created) expect(cleared).toContain(id);
    setSpy.mockRestore();
    clearSpy.mockRestore();
  });

  it('顶部控制区固定、仅网格滚动：搜索 / 筛选 / × 在滚动容器外', () => {
    const main = layer().querySelector('.bzhm-wb-pick-main')!;
    expect(main.querySelector('[data-pick-search]')).toBeNull();
    expect(main.querySelector('[data-pick-filter]')).toBeNull();
    expect(layer().querySelector('.bzhm-wb-pick-hd [data-pick-search]')).toBeTruthy();
    expect(layer().querySelector('[data-pick-nav] [data-pick-filter]')).toBeTruthy();
  });
});

describe('WorkbenchView 订阅与销毁', () => {
  it('数据订阅回调触发后只重挂卡片，不抛错', () => {
    const subscribeSpy = vi.spyOn(WorkbenchService.prototype, 'subscribe');
    const host = document.createElement('div');
    document.body.appendChild(host);
    const made = makeBridge(defaultWorkbench());
    const view = new WorkbenchView(host, made.bridge);
    const fn = subscribeSpy.mock.calls[0][0];
    fn({ ...made.service.snapshot(), loadedAt: 1 });
    expect(host.querySelectorAll('.bzhm-wb-card').length).toBe(defaultWorkbench().items.length);
    view.destroy();
  });

  it('destroy 清空层、定时器与宿主节点', () => {
    const host = document.createElement('div');
    document.body.appendChild(host);
    const made = makeBridge(defaultWorkbench());
    const view = new WorkbenchView(host, made.bridge);
    view.openPicker();
    view.destroy();
    expect(host.children.length).toBe(0);
    expect(document.querySelector('.bzhm-wb-pick-layer')).toBeNull();
    expect(document.querySelector('.bzhm-wb-expand-layer')).toBeNull();
    expect(document.querySelector('.bzhm-wb-menu')).toBeNull();
  });
});