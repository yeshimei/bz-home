import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import { ROW_H, GAP, WorkbenchView, type WorkbenchBridge } from '../src/workbench/view';
import { WorkbenchService } from '../src/workbench/service';
import { defaultWorkbench, MAX_ITEMS } from '../src/workbench/model';
import { widgetDef, KNOWN_WIDGET_IDS, ALL_WIDGETS } from '../src/workbench/registry';
import { emptyEntitlement, unlockedEntitlement } from '../src/workbench/entitlement';
import type { WorkbenchConfig, WorkbenchEntitlement } from '../src/workbench/types';

function makeBridge(initial: WorkbenchConfig, entitlement: WorkbenchEntitlement = unlockedEntitlement()) {
  const toast = vi.fn();
  const service = new WorkbenchService({ app: null, entitlement, toast });
  const onChange = vi.fn((next: WorkbenchConfig) => { cfg = next; });
  let cfg = initial;
  const onEditChange = vi.fn();
  const bridge: WorkbenchBridge = {
    config: () => cfg,
    service,
    onChange,
    onEditChange,
  };
  return { bridge, onChange, service, onEditChange, toast };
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
    const card = cards().find((c) => c.dataset.id === 'review-today')!;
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

  it('筛选页签：全部 / 读书 / 复习 / 记账 / 首页 / BZ 工具 + 搜索框', () => {
    expect(Array.from(layer().querySelectorAll<HTMLElement>('[data-pick-filter]')).map((b) => b.dataset.pickFilter))
      .toEqual(['all', 'reader', 'review', 'bill', 'sync', 'home', 'bz']);
    expect(layer().querySelector('[data-pick-search]')).toBeTruthy();
  });

  it('全部 51 个磁贴内直接挂真实 widget（不是 glyph 占位），footer 带域点 / 名称 / 尺寸 / 添加', () => {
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

  it('按域筛选：读书 10 / 复习 11 / 记账 11 / 同步 5 / 首页 7 / BZ 工具 7', () => {
    const expectN: Record<string, number> = { reader: 10, review: 11, bill: 11, sync: 5, home: 7, bz: 7 };
    expect(Object.values(expectN).reduce((a, b) => a + b, 0)).toBe(ALL_WIDGETS.length);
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
    expect(layer().querySelector('.bzhm-wb-pick-empty')?.textContent).toContain('没有找到「不存在的组件名xyz」');
    expect(layer().querySelector('.bzhm-wb-pick-empty')?.textContent).toContain('换个词试试，或看全部分类');
    expect(layer().querySelector('[data-pick-clear]')).toBeTruthy();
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

  it(`全部加满（${MAX_ITEMS} 张）时添加按钮禁用`, () => {
    view.closePicker();
    const full = defaultWorkbench();
    const clock = widgetDef('home-clock')!;
    full.items = Array.from({ length: MAX_ITEMS }, (_, i) => ({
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

describe('WorkbenchView 免费用户锁态', () => {
  let host: HTMLElement;
  let view: WorkbenchView | null = null;

  const mount = (cfg: WorkbenchConfig, ent: WorkbenchEntitlement) => {
    host = document.createElement('div');
    document.body.appendChild(host);
    const made = makeBridge(cfg, ent);
    view = new WorkbenchView(host, made.bridge);
    return made;
  };

  afterEach(() => {
    view?.destroy();
    view?.closePicker();
    view = null;
    document.querySelectorAll('.bzhm-wb-menu, .bzhm-wb-expand-layer, .bzhm-wb-pick-layer, .bzhm-wb-wset-layer').forEach((n) => n.remove());
  });

  it('免费用户：读书 / 复习 / 记账域组件只显示带锁提示，不挂载组件；首页组件照常渲染', () => {
    const cfg = defaultWorkbench();
    mount(cfg, emptyEntitlement());
    const cards = Array.from(host.querySelectorAll<HTMLElement>('.bzhm-wb-card'));
    const byId = (id: string) => cards.find((c) => c.dataset.id === id)!;

    for (const [id, req, name] of [
      ['reader-continue', 'reader', 'bz reader'],
      ['review-flash', 'review', 'bz review'],
      ['bill-month', 'bill', 'bz bill'],
    ] as const) {
      const card = byId(id);
      expect(card.classList.contains('is-locked'), id).toBe(true);
      expect(card.dataset.locked).toBe(req);
      const lock = card.querySelector<HTMLElement>('.bzhm-wb-lock')!;
      expect(lock.dataset.wbLock).toBe(req);
      expect(lock.querySelector('.bzhm-wb-lock-ic svg')).toBeTruthy();
      expect(lock.querySelector('.bzhm-wb-lock-t')?.textContent).toBe(`${name} 高级版`);
      expect(lock.querySelector('.bzhm-wb-lock-s')?.textContent).toBe('或成为赞助人解锁');
      // 只有锁提示，没有组件正文内容
      expect(card.querySelector('.bzhm-wb-bd')?.children.length).toBe(1);
    }

    const clock = byId('home-clock');
    expect(clock.classList.contains('is-locked')).toBe(false);
    expect(clock.querySelector('.bzhm-wb-lock')).toBeNull();
    expect(clock.querySelector('.bzhm-wb-bd')?.textContent).toMatch(/\d{2}:\d{2}/);
  });

  it('点击锁提示弹 toast 告知解锁方式；不触发其它动作', () => {
    const made = mount(defaultWorkbench(), emptyEntitlement());
    const lock = host.querySelector<HTMLElement>('[data-wb-lock="reader"]')!;
    lock.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(made.toast).toHaveBeenCalledWith('bz reader 高级版或赞助人码可解锁');
    const billLock = host.querySelector<HTMLElement>('[data-wb-lock="bill"]')!;
    billLock.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(made.toast).toHaveBeenCalledWith('bz bill 高级版或赞助人码可解锁');
  });

  it('自有高级版：只解锁对应域，其它付费域仍带锁', () => {
    mount(defaultWorkbench(), { patron: false, reader: 'pro', review: 'free', bill: 'free' });
    const byId = (id: string) => host.querySelector<HTMLElement>(`.bzhm-wb-card[data-id="${id}"]`)!;
    expect(byId('reader-continue').classList.contains('is-locked')).toBe(false);
    expect(byId('reader-continue').querySelector('.bzhm-wb-lock')).toBeNull();
    expect(byId('review-flash').classList.contains('is-locked')).toBe(true);
    expect(byId('bill-month').classList.contains('is-locked')).toBe(true);
  });

  it('赞助人：全部付费域组件解锁', () => {
    const ent: WorkbenchEntitlement = { patron: true, reader: 'patron', review: 'patron', bill: 'patron' };
    mount(defaultWorkbench(), ent);
    expect(host.querySelectorAll('.bzhm-wb-card.is-locked').length).toBe(0);
    expect(host.querySelector('.bzhm-wb-lock')).toBeNull();
  });

  it('组件库：免费用户看到的锁态预览仍是锁提示，且仍可添加', () => {
    const cfg = defaultWorkbench();
    cfg.items = [];
    const made = mount(cfg, emptyEntitlement());
    view!.openPicker();
    const layer = document.querySelector<HTMLElement>('.bzhm-wb-pick-layer')!;
    const lockedTile = layer.querySelector<HTMLElement>('.bzhm-wb-pick-card[data-id="reader-goal"]')!;
    expect(lockedTile.querySelector('.bzhm-wb-pick-mini')?.classList.contains('is-locked')).toBe(true);
    expect(lockedTile.querySelector('.bzhm-wb-lock')?.textContent).toContain('bz reader 高级版');
    const freeTile = layer.querySelector<HTMLElement>('.bzhm-wb-pick-card[data-id="bz-memo"]')!;
    expect(freeTile.querySelector('.bzhm-wb-pick-mini')?.classList.contains('is-locked')).toBe(false);
    const addBtn = lockedTile.querySelector<HTMLButtonElement>('[data-pick-add="reader-goal"]')!;
    expect(addBtn.disabled).toBe(false);
    click(addBtn);
    expect(made.onChange).toHaveBeenCalled();
    expect((made.onChange.mock.calls[0][0] as WorkbenchConfig).items.some((x) => x.id === 'reader-goal')).toBe(true);
  });
});

describe('WorkbenchView 组件设置入口与弹层', () => {
  let host: HTMLElement;
  let view: WorkbenchView;
  let onChange: ReturnType<typeof vi.fn>;

  const target = () => ALL_WIDGETS.find((d) => (d.settings?.length ?? 0) > 0)!;
  const noSet = () => ALL_WIDGETS.find((d) => !(d.settings?.length ?? 0))!;

  const setup = (cfg: WorkbenchConfig) => {
    host = document.createElement('div');
    document.body.appendChild(host);
    const made = makeBridge(cfg);
    onChange = made.onChange;
    view = new WorkbenchView(host, made.bridge);
  };

  beforeEach(() => {
    const def = target();
    const cfg = defaultWorkbench();
    cfg.items = [
      { iid: 'w1', id: def.id, w: Math.max(def.w, def.minW), h: Math.max(def.h, def.minH) },
      { iid: 'w2', id: noSet().id, w: 4, h: 3 },
    ];
    setup(cfg);
  });

  afterEach(() => {
    view.destroy();
    view.closePicker();
    view.closeWidgetSettings();
    document.querySelectorAll('.bzhm-wb-menu, .bzhm-wb-expand-layer, .bzhm-wb-pick-layer, .bzhm-wb-wset-layer').forEach((n) => n.remove());
  });

  it('卡片 ⋯ 菜单：有设置项的组件多一项「设置」，没有的不出现', () => {
    const cards = Array.from(host.querySelectorAll<HTMLElement>('.bzhm-wb-card'));
    click(cards[0].querySelector('[data-wb-more]')!);
    const acts = Array.from(document.querySelectorAll<HTMLElement>('.bzhm-wb-menu [data-wb-menu-act]')).map((b) => b.dataset.wbMenuAct);
    expect(acts).toContain('settings');
    document.body.dispatchEvent(pointerEvent('pointerdown'));

    click(cards[1].querySelector('[data-wb-more]')!);
    const acts2 = Array.from(document.querySelectorAll<HTMLElement>('.bzhm-wb-menu [data-wb-menu-act]')).map((b) => b.dataset.wbMenuAct);
    expect(acts2).not.toContain('settings');
  });

  it('菜单「设置」打开设置弹层；Esc / 关闭按钮能关掉', () => {
    const card = host.querySelector<HTMLElement>('.bzhm-wb-card')!;
    click(card.querySelector('[data-wb-more]')!);
    click(document.querySelector('.bzhm-wb-menu [data-wb-menu-act="settings"]')!);
    const layer = document.querySelector<HTMLElement>('.bzhm-wb-wset-layer')!;
    expect(layer).toBeTruthy();
    expect(layer.parentElement).toBe(document.body);
    expect(layer.querySelector<HTMLElement>('.bzhm-wb-wset')?.dataset.id).toBe(target().id);
    expect(layer.querySelector('.bzhm-wb-wset-name')?.textContent).toBe(target().name);
    expect(layer.querySelectorAll('.bzhm-wb-wset-row').length).toBe(target().settings!.length);

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    expect(document.querySelector('.bzhm-wb-wset-layer')).toBeNull();

    view.openWidgetSettings(target().id);
    click(document.querySelector('.bzhm-wb-wset [data-wset-close]')!);
    expect(document.querySelector('.bzhm-wb-wset-layer')).toBeNull();
  });

  it('组件库磁贴：只有带设置项的组件才出现齿轮，点击直接打开该组件的设置弹层', () => {
    view.openPicker();
    const layer = document.querySelector<HTMLElement>('.bzhm-wb-pick-layer')!;
    const withSet = layer.querySelector(`.bzhm-wb-pick-card[data-id="${target().id}"]`)!;
    const without = layer.querySelector(`.bzhm-wb-pick-card[data-id="${noSet().id}"]`)!;
    expect(withSet.querySelector('[data-pick-set]')).toBeTruthy();
    expect(without.querySelector('[data-pick-set]')).toBeNull();

    // 每个有 settings 的组件磁贴都有齿轮
    for (const def of ALL_WIDGETS) {
      const tile = layer.querySelector(`.bzhm-wb-pick-card[data-id="${def.id}"]`);
      if (!tile) continue;
      expect(!!tile.querySelector('[data-pick-set]'), def.id).toBe((def.settings?.length ?? 0) > 0);
    }

    click(withSet.querySelector('[data-pick-set]')!);
    expect(document.querySelector<HTMLElement>('.bzhm-wb-wset-layer .bzhm-wb-wset')?.dataset.id).toBe(target().id);
    // 设置层打开时组件库仍在下面，关设置后回到组件库
    view.closeWidgetSettings();
    expect(document.querySelector('.bzhm-wb-pick-layer')).toBeTruthy();
  });

  it('控件渲染：toggle → 开关、select → 分段钮、number → 数字框、text/date → 输入框', () => {
    // 找一个声明了尽量多类型设置项的组件来验表单控件
    const rich = ALL_WIDGETS
      .map((d) => ({ d, types: new Set((d.settings ?? []).map((f) => f.type)) }))
      .sort((a, b) => b.types.size - a.types.size)[0].d;
    view.openWidgetSettings(rich.id);
    const body = document.querySelector<HTMLElement>('.bzhm-wb-wset [data-wset-body]')!;
    for (const f of rich.settings ?? []) {
      if (f.type === 'toggle') expect(body.querySelector(`[data-wset-tog="${f.key}"]`), f.key).toBeTruthy();
      if (f.type === 'select') expect(body.querySelectorAll(`[data-wset-seg="${f.key}"]`).length, f.key).toBe(f.options!.length);
      if (f.type === 'number') expect(body.querySelector(`[data-wset-num="${f.key}"]`), f.key).toBeTruthy();
      if (f.type === 'text' || f.type === 'date') expect(body.querySelector(`[data-wset-text="${f.key}"]`), f.key).toBeTruthy();
    }
  });

  it('改设置：回写 widgetSettings、同组件所有实例一起重挂、弹层值与按钮状态同步', () => {
    const def = target();
    const cfg = defaultWorkbench();
    const first = def.settings![0];
    cfg.items = [
      { iid: 'w1', id: def.id, w: def.w, h: def.h },
      { iid: 'w2', id: def.id, w: def.w, h: def.h },
    ];
    view.destroy();
    view.closePicker();
    setup(cfg);

    view.openWidgetSettings(def.id);
    const layer = document.querySelector<HTMLElement>('.bzhm-wb-wset-layer')!;

    if (first.type === 'toggle') {
      const btn = layer.querySelector<HTMLElement>(`[data-wset-tog="${first.key}"]`)!;
      const before = btn.getAttribute('aria-checked');
      click(btn);
      expect(before === 'true' ? 'false' : 'true').toBe(layer.querySelector(`[data-wset-tog="${first.key}"]`)?.getAttribute('aria-checked'));
    } else if (first.type === 'select') {
      const other = first.options!.find((o) => o.value !== String(first.default)) ?? first.options![0];
      click(layer.querySelector(`[data-wset-seg="${first.key}"][data-val="${other.value}"]`)!);
      expect(layer.querySelector(`[data-wset-seg="${first.key}"][data-val="${other.value}"]`)?.classList.contains('is-on')).toBe(true);
    } else if (first.type === 'number') {
      const inp = layer.querySelector<HTMLInputElement>(`[data-wset-num="${first.key}"]`)!;
      inp.value = String(first.max ?? Number(first.default) + 1);
      inp.dispatchEvent(new Event('change', { bubbles: true }));
      expect(layer.querySelector<HTMLInputElement>(`[data-wset-num="${first.key}"]`)?.value).toBe(String(first.max ?? Number(first.default) + 1));
    } else {
      const inp = layer.querySelector<HTMLInputElement>(`[data-wset-text="${first.key}"]`)!;
      inp.value = first.type === 'date' ? '2027-01-02' : '自定义';
      inp.dispatchEvent(new Event('change', { bubbles: true }));
    }

    expect(onChange).toHaveBeenCalled();
    const last: WorkbenchConfig = onChange.mock.calls.at(-1)![0];
    expect(last.widgetSettings?.[def.id]).toBeTruthy();
    expect(last.widgetSettings![def.id][first.key]).not.toEqual(first.default);
    // 两个实例都重挂（重新挂载后卡片仍在，数量不变）
    expect(host.querySelectorAll(`.bzhm-wb-card[data-id="${def.id}"]`).length).toBe(2);
  });

  it('恢复默认：清掉该组件全部设置并回到 default', () => {
    const def = target();
    const first = def.settings![0];
    view.openWidgetSettings(def.id);
    const layer = document.querySelector<HTMLElement>('.bzhm-wb-wset-layer')!;
    if (first.type === 'toggle') click(layer.querySelector(`[data-wset-tog="${first.key}"]`)!);
    else if (first.type === 'select') click(layer.querySelector(`[data-wset-seg="${first.key}"]`)!);
    else {
      const inp = layer.querySelector<HTMLInputElement>(`[data-wset-num="${first.key}"], [data-wset-text="${first.key}"]`)!;
      inp.value = first.type === 'number' ? String(first.max ?? 7) : first.type === 'date' ? '2027-02-03' : '测';
      inp.dispatchEvent(new Event('change', { bubbles: true }));
    }
    expect((onChange.mock.calls.at(-1)![0] as WorkbenchConfig).widgetSettings?.[def.id]).toBeTruthy();

    click(layer.querySelector('[data-wset-reset]')!);
    const last: WorkbenchConfig = onChange.mock.calls.at(-1)![0];
    expect(last.widgetSettings?.[def.id]).toBeUndefined();
  });
});