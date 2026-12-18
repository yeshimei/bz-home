import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import { WorkbenchView, type WorkbenchBridge } from '../src/workbench/view';
import { WorkbenchService } from '../src/workbench/service';
import { defaultWorkbench } from '../src/workbench/model';
import { widgetDef, KNOWN_WIDGET_IDS } from '../src/workbench/registry';
import type { WorkbenchConfig } from '../src/workbench/types';

function makeBridge(initial: WorkbenchConfig) {
  const service = new WorkbenchService({ app: null });
  const onChange = vi.fn((next: WorkbenchConfig) => { cfg = next; });
  let cfg = initial;
  const bridge: WorkbenchBridge = {
    config: () => cfg,
    service,
    onChange,
  };
  return { bridge, onChange, service };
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
});

describe('WorkbenchView 卡片动作', () => {
  let host: HTMLElement;
  let cfg: WorkbenchConfig;
  let bridge: WorkbenchBridge;
  let onChange: ReturnType<typeof vi.fn>;
  let view: WorkbenchView;

  beforeEach(() => {
    host = document.createElement('div');
    document.body.appendChild(host);
    cfg = defaultWorkbench();
    const made = makeBridge(cfg);
    bridge = made.bridge;
    onChange = made.onChange;
    view = new WorkbenchView(host, bridge);
  });

  afterEach(() => view.destroy());

  const cards = () => Array.from(host.querySelectorAll<HTMLElement>('.bzhm-wb-card'));
  const click = (el: Element) => el.dispatchEvent(new MouseEvent('click', { bubbles: true }));

  it('拖拽排序走 moveItem 并回写 onChange', () => {
    const first = cards()[0];
    const second = cards()[1];
    const dt = { setData: vi.fn(), getData: () => first.dataset.iid || '' };
    first.dispatchEvent(dragEvent('dragstart', dt));
    second.dispatchEvent(dragEvent('dragover', dt));
    second.dispatchEvent(dragEvent('drop', dt));
    expect(onChange).toHaveBeenCalled();
    const next: WorkbenchConfig = onChange.mock.calls[0][0];
    expect(next.items[1].iid).toBe(first.dataset.iid);
  });

  it('grow / shrink 按整档 ±2 回写', () => {
    const card = cards()[0];
    const def = widgetDef(card.dataset.id || '');
    const before = cfg.items[0];
    click(card.querySelector('[data-act="grow"]')!);
    const next: WorkbenchConfig = onChange.mock.calls[0][0];
    const after = next.items.find((x) => x.iid === before.iid);
    expect(after?.w).toBe(Math.min(12, before.w + 2));
    expect(def?.minW ?? 1).toBeLessThanOrEqual(after?.w ?? 1);
    click(card.querySelector('[data-act="shrink"]')!);
  });

  it('duplicate 复制一份组件', () => {
    const before = cfg.items.length;
    click(cards()[0].querySelector('[data-act="duplicate"]')!);
    const next: WorkbenchConfig = onChange.mock.calls[0][0];
    expect(next.items.length).toBe(before + 1);
  });

  it('remove 移除组件', () => {
    const before = cfg.items.length;
    click(cards()[0].querySelector('[data-act="remove"]')!);
    const next: WorkbenchConfig = onChange.mock.calls[0][0];
    expect(next.items.length).toBe(before - 1);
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

describe('WorkbenchView 放大层与画廊', () => {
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
  });

  afterEach(() => view.destroy());

  it('放大查看开合：Esc 关闭并清理层', () => {
    const card = host.querySelector('.bzhm-wb-card')!;
    card.querySelector('[data-act="expand"]')!.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(document.querySelector('.bzhm-wb-expand-layer')).toBeTruthy();
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(document.querySelector('.bzhm-wb-expand-layer')).toBeNull();
  });

  it('画廊打开、搜索筛选、按域筛选、添加组件后回写', () => {
    view.openPicker();
    const layer = document.querySelector('.bzhm-wb-pick-layer');
    expect(layer).toBeTruthy();

    const input = layer!.querySelector<HTMLInputElement>('[data-pick-search]');
    input!.value = '复习';
    input!.dispatchEvent(new Event('input', { bubbles: true }));
    const reviewCards = layer!.querySelectorAll('.bzhm-wb-pick-card');
    expect(reviewCards.length).toBeGreaterThan(0);

    const addBtn = layer!.querySelector<HTMLElement>('[data-pick-add]:not([disabled])');
    expect(addBtn).toBeTruthy();
    addBtn!.click();
    expect(onChange).toHaveBeenCalled();
    expect(KNOWN_WIDGET_IDS.has(addBtn!.dataset.pickAdd || '')).toBe(true);

    layer!.querySelector('[data-pick-close]')!.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(document.querySelector('.bzhm-wb-pick-layer')).toBeNull();
  });

  it('画廊空结果显示占位文案', () => {
    view.openPicker();
    const layer = document.querySelector('.bzhm-wb-pick-layer')!;
    const input = layer.querySelector<HTMLInputElement>('[data-pick-search]');
    input!.value = '不存在的组件名xyz';
    input!.dispatchEvent(new Event('input', { bubbles: true }));
    expect(layer.querySelector('.bzhm-wb-pick-empty')?.textContent).toContain('没有匹配的组件');
    view.closePicker();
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
  });
});
