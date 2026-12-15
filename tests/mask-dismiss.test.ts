import { afterEach, describe, expect, it, vi } from 'vitest';
import { bindMaskDismiss, MASK_DISMISS_SLOP } from '../src/mask-dismiss';

function mount(): { mask: HTMLElement; card: HTMLElement } {
  const mask = document.createElement('div');
  const card = document.createElement('div');
  card.className = 'bzhm-mdl-card';
  mask.appendChild(card);
  document.body.appendChild(mask);
  return { mask, card };
}

function down(el: Element, x = 0, y = 0, button = 0): void {
  el.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, clientX: x, clientY: y, button }));
}
function up(el: Element, x = 0, y = 0): void {
  el.dispatchEvent(new MouseEvent('mouseup', { bubbles: true, clientX: x, clientY: y }));
}
function move(el: Element, x: number, y: number): void {
  el.dispatchEvent(new MouseEvent('mousemove', { bubbles: true, clientX: x, clientY: y }));
}
function click(el: Element): void {
  el.dispatchEvent(new MouseEvent('click', { bubbles: true }));
}

afterEach(() => {
  document.body.innerHTML = '';
});

describe('bindMaskDismiss：四条判据', () => {
  it('在遮罩空白按下并在遮罩上松手 → 关闭一次', () => {
    const { mask } = mount();
    const onDismiss = vi.fn();
    bindMaskDismiss(mask, onDismiss);

    down(mask, 10, 10);
    up(mask, 10, 10);
    click(mask);

    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

  it('按下在弹窗内容里（选字拖出后松在遮罩）→ 不关', () => {
    const { mask, card } = mount();
    const onDismiss = vi.fn();
    bindMaskDismiss(mask, onDismiss);

    down(card, 10, 10);
    up(card, 10, 10);
    click(mask);

    expect(onDismiss).not.toHaveBeenCalled();
  });

  it('按下滑动超过容差（拖拽手势）→ 不关，即使首尾同点', () => {
    const { mask } = mount();
    const onDismiss = vi.fn();
    bindMaskDismiss(mask, onDismiss);

    down(mask, 100, 100);
    move(mask, 100 + MASK_DISMISS_SLOP + 1, 100);
    move(mask, 100, 100);
    up(mask, 100, 100);
    click(mask);

    expect(onDismiss).not.toHaveBeenCalled();
  });

  it('位移恰好等于容差仍算点击（边界）', () => {
    const { mask } = mount();
    const onDismiss = vi.fn();
    bindMaskDismiss(mask, onDismiss);

    down(mask, 100, 100);
    move(mask, 100 + MASK_DISMISS_SLOP, 100);
    up(mask, 100 + MASK_DISMISS_SLOP, 100);
    click(mask);

    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

  it('按下在遮罩、松手滑进弹窗 → 不关', () => {
    const { mask, card } = mount();
    const onDismiss = vi.fn();
    bindMaskDismiss(mask, onDismiss);

    down(mask, 10, 10);
    up(card, 20, 20);
    click(mask);

    expect(onDismiss).not.toHaveBeenCalled();
  });

  it('没有按下记录的合成 click → 回退旧判法（target 是遮罩就关）', () => {
    const { mask } = mount();
    const onDismiss = vi.fn();
    bindMaskDismiss(mask, onDismiss);

    click(mask);
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

  it('click 落在弹窗内容上 → 不关', () => {
    const { mask, card } = mount();
    const onDismiss = vi.fn();
    bindMaskDismiss(mask, onDismiss);

    down(card, 5, 5);
    up(card, 5, 5);
    click(card);

    expect(onDismiss).not.toHaveBeenCalled();
  });

  it('一次手势只关一层：同一元素重复绑定复用同一套监听', () => {
    const { mask } = mount();
    const first = vi.fn();
    const second = vi.fn();
    const unbindA = bindMaskDismiss(mask, first);
    const unbindB = bindMaskDismiss(mask, second);

    expect(unbindB).toBe(unbindA);

    down(mask, 0, 0);
    up(mask, 0, 0);
    click(mask);

    expect(first).toHaveBeenCalledTimes(1);
    expect(second).not.toHaveBeenCalled();
  });

  it('解绑后不再响应，重新绑定可恢复', () => {
    const { mask } = mount();
    const onDismiss = vi.fn();
    const unbind = bindMaskDismiss(mask, onDismiss);

    unbind();
    down(mask, 0, 0);
    up(mask, 0, 0);
    click(mask);
    expect(onDismiss).not.toHaveBeenCalled();

    bindMaskDismiss(mask, onDismiss);
    down(mask, 0, 0);
    up(mask, 0, 0);
    click(mask);
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });
});