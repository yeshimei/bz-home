import { afterEach, describe, expect, it } from 'vitest';
import {
  MobileKeyboardKeeper,
  findScrollableAncestor,
  keyboardHeightNow,
  revealFocusedField,
} from '../src/mobile-keyboard';

function setRect(el: Element, r: { top: number; bottom: number; width?: number; left?: number }): void {
  const width = r.width ?? 200;
  const left = r.left ?? 10;
  const rect = {
    top: r.top,
    bottom: r.bottom,
    height: r.bottom - r.top,
    left,
    right: left + width,
    width,
    x: left,
    y: r.top,
    toJSON: () => ({}),
  } as DOMRect;
  el.getBoundingClientRect = () => rect;
}

function makeScrollBox(scrollHeight = 600, clientHeight = 300): HTMLElement {
  const box = document.createElement('div');
  box.style.overflowY = 'auto';
  Object.defineProperty(box, 'scrollHeight', { configurable: true, get: () => scrollHeight });
  Object.defineProperty(box, 'clientHeight', { configurable: true, get: () => clientHeight });
  document.body.appendChild(box);
  return box;
}

function setInnerHeight(h: number): void {
  Object.defineProperty(window, 'innerHeight', { configurable: true, value: h });
}

function setKeyboardVar(v: string | null): void {
  if (v === null) document.documentElement.style.removeProperty('--keyboard-height');
  else document.documentElement.style.setProperty('--keyboard-height', v);
}

afterEach(() => {
  setKeyboardVar(null);
  document.documentElement.style.removeProperty('--keyboard-height');
  delete (window as unknown as Record<string, unknown>).visualViewport;
  setInnerHeight(768);
});

describe('keyboardHeightNow', () => {
  it('没有任何键盘来源时返回 0', () => {
    expect(keyboardHeightNow()).toBe(0);
  });

  it('优先读原生壳写在根元素上的 --keyboard-height', () => {
    setKeyboardVar('300px');
    expect(keyboardHeightNow()).toBe(300);
  });

  it('没有变量时退回 visualViewport 的差值', () => {
    setInnerHeight(844);
    Object.defineProperty(window, 'visualViewport', {
      configurable: true,
      value: { height: 500, offsetTop: 0 },
    });
    expect(keyboardHeightNow()).toBe(344);
  });

  it('visualViewport 被整体顶上去（offsetTop）时只算真正被挡的那一截', () => {
    setInnerHeight(844);
    Object.defineProperty(window, 'visualViewport', {
      configurable: true,
      value: { height: 500, offsetTop: 100 },
    });
    expect(keyboardHeightNow()).toBe(244);
  });
});

describe('findScrollableAncestor', () => {
  it('找到最近的可纵向滚动祖先', () => {
    const outer = makeScrollBox();
    const inner = makeScrollBox();
    outer.appendChild(inner);
    const input = document.createElement('input');
    inner.appendChild(input);
    expect(findScrollableAncestor(input, document.body)).toBe(inner);
  });

  it('overflow 可见或内容没超高的不算滚动容器', () => {
    const box = makeScrollBox();
    const input = document.createElement('input');
    box.appendChild(input);
    // 内容没超高（scrollHeight == clientHeight）
    Object.defineProperty(box, 'scrollHeight', { configurable: true, get: () => 300 });
    expect(findScrollableAncestor(input, document.body)).toBeNull();
  });

  it('只认 root 之内的滚动祖先：root 本身与它外面的不算', () => {
    const outer = makeScrollBox();
    const root = document.createElement('div');
    outer.appendChild(root);
    const input = document.createElement('input');
    root.appendChild(input);
    document.body.appendChild(outer);
    expect(findScrollableAncestor(input, root)).toBeNull();
    expect(findScrollableAncestor(input, document.body)).toBe(outer);
  });
});

describe('revealFocusedField', () => {
  it('键盘高度为 0 时不动', () => {
    setInnerHeight(768);
    const box = makeScrollBox();
    const input = document.createElement('input');
    box.appendChild(input);
    setRect(input, { top: 700, bottom: 732 });
    expect(revealFocusedField(input, document.body, 0)).toBe(false);
    expect(box.scrollTop).toBe(0);
  });

  it('输入框已经在键盘上方时页面完全不动', () => {
    setInnerHeight(768);
    const box = makeScrollBox();
    const input = document.createElement('input');
    box.appendChild(input);
    setRect(input, { top: 100, bottom: 132 });
    expect(revealFocusedField(input, document.body, 300)).toBe(false);
    expect(box.scrollTop).toBe(0);
  });

  it('输入框被键盘挡住时只滚刚好露出来的那一段', () => {
    setInnerHeight(768);
    const box = makeScrollBox();
    const input = document.createElement('input');
    box.appendChild(input);
    // 键盘高 300 → 可见底 468 → 留 12 余量 → 目标底 456；框底 512 → 滚 56
    setRect(input, { top: 480, bottom: 512 });
    expect(revealFocusedField(input, document.body, 300)).toBe(true);
    expect(box.scrollTop).toBe(56);
  });

  it('滚动不超过容器的最大滚动量', () => {
    setInnerHeight(768);
    const box = makeScrollBox(600, 300);
    const input = document.createElement('input');
    box.appendChild(input);
    setRect(input, { top: 740, bottom: 760 });
    revealFocusedField(input, document.body, 300);
    expect(box.scrollTop).toBe(300);
  });

  it('卡片体自己滚到头还不够时，继续把外层滚动区往上滚', () => {
    setInnerHeight(768);
    const input = document.createElement('input');
    let outer: HTMLElement;
    let cardBody: HTMLElement;
    const place = (): void => {
      const top = 740 - outer.scrollTop - cardBody.scrollTop;
      setRect(input, { top, bottom: top + 32 });
    };
    const liveBox = (scrollHeight: number, clientHeight: number): HTMLElement => {
      const box = document.createElement('div');
      box.style.overflowY = 'auto';
      let st = 0;
      Object.defineProperty(box, 'scrollHeight', { configurable: true, get: () => scrollHeight });
      Object.defineProperty(box, 'clientHeight', { configurable: true, get: () => clientHeight });
      Object.defineProperty(box, 'scrollTop', {
        configurable: true,
        get: () => st,
        set: (v: number) => {
          st = Math.max(0, Math.min(scrollHeight - clientHeight, v));
          place();
        },
      });
      return box;
    };
    cardBody = liveBox(175, 100); // 卡片体最多只能滚 75
    outer = liveBox(3000, 600);
    outer.appendChild(cardBody);
    cardBody.appendChild(input);
    document.body.appendChild(outer);
    place();
    // 键盘 300 → 目标底 456；输入框底 772 → 需 316：卡片体先滚 75，剩下 241 由外层滚
    expect(revealFocusedField(input, document.body, 300)).toBe(true);
    expect(cardBody.scrollTop).toBe(75);
    expect(outer.scrollTop).toBe(241);
    expect(input.getBoundingClientRect().bottom).toBeLessThanOrEqual(456);
  });

  it('找不到滚动容器（被 overflow:hidden 裁掉）时不滚动、返回 false', () => {
    setInnerHeight(768);
    const box = document.createElement('div');
    box.style.overflowY = 'hidden';
    const input = document.createElement('input');
    box.appendChild(input);
    document.body.appendChild(box);
    setRect(input, { top: 740, bottom: 760 });
    expect(revealFocusedField(input, document.body, 300)).toBe(false);
  });

  it('焦点不在给定 root 里时不动', () => {
    setInnerHeight(768);
    const box = makeScrollBox();
    const input = document.createElement('input');
    box.appendChild(input);
    const root = document.createElement('div');
    document.body.appendChild(root);
    setRect(input, { top: 740, bottom: 760 });
    expect(revealFocusedField(input, root, 300)).toBe(false);
    expect(box.scrollTop).toBe(0);
  });
});

describe('MobileKeyboardKeeper', () => {
  it('键盘弹起事件后把被挡住的输入框滚出来', () => {
    setInnerHeight(768);
    setKeyboardVar('300px');
    const root = document.createElement('div');
    const box = makeScrollBox();
    const input = document.createElement('input');
    input.type = 'text';
    box.appendChild(input);
    root.appendChild(box);
    document.body.appendChild(root);
    setRect(input, { top: 480, bottom: 512 });
    input.focus();
    const keeper = new MobileKeyboardKeeper(root);
    keeper.start();
    window.dispatchEvent(new Event('keyboardWillShow'));
    expect(box.scrollTop).toBe(56);
    keeper.stop();
  });

  it('输入框在键盘上方时键盘弹起不滚动', () => {
    setInnerHeight(768);
    setKeyboardVar('300px');
    const root = document.createElement('div');
    const box = makeScrollBox();
    const input = document.createElement('input');
    box.appendChild(input);
    root.appendChild(box);
    document.body.appendChild(root);
    setRect(input, { top: 80, bottom: 112 });
    input.focus();
    const keeper = new MobileKeyboardKeeper(root);
    keeper.start();
    window.dispatchEvent(new Event('keyboardWillShow'));
    expect(box.scrollTop).toBe(0);
    keeper.stop();
  });

  it('键盘已弹起时再聚焦到被挡的输入框也会滚出来', () => {
    setInnerHeight(768);
    setKeyboardVar('300px');
    const root = document.createElement('div');
    const box = makeScrollBox();
    const input = document.createElement('input');
    box.appendChild(input);
    root.appendChild(box);
    document.body.appendChild(root);
    setRect(input, { top: 600, bottom: 632 });
    const keeper = new MobileKeyboardKeeper(root);
    keeper.start();
    input.focus();
    input.dispatchEvent(new FocusEvent('focusin', { bubbles: true }));
    expect(box.scrollTop).toBeGreaterThan(0);
    keeper.stop();
  });

  it('挂在 body 下的面板弹窗（.bzhm-mdl-layer）里的输入框同样让位', () => {
    setInnerHeight(768);
    setKeyboardVar('300px');
    const root = document.createElement('div');
    document.body.appendChild(root);
    const layer = document.createElement('div');
    layer.className = 'bzhm-mdl-layer';
    document.body.appendChild(layer);
    const box = makeScrollBox();
    const input = document.createElement('input');
    box.appendChild(input);
    layer.appendChild(box);
    setRect(input, { top: 480, bottom: 512 });
    input.focus();
    const keeper = new MobileKeyboardKeeper(root);
    keeper.start();
    window.dispatchEvent(new Event('keyboardWillShow'));
    expect(box.scrollTop).toBe(56);
    keeper.stop();
  });

  it('stop() 之后不再响应键盘事件', () => {
    setInnerHeight(768);
    setKeyboardVar('300px');
    const root = document.createElement('div');
    const box = makeScrollBox();
    const input = document.createElement('input');
    box.appendChild(input);
    root.appendChild(box);
    document.body.appendChild(root);
    setRect(input, { top: 480, bottom: 512 });
    input.focus();
    const keeper = new MobileKeyboardKeeper(root);
    keeper.start();
    keeper.stop();
    window.dispatchEvent(new Event('keyboardWillShow'));
    expect(box.scrollTop).toBe(0);
  });
});