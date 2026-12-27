/**
 * 移动端软键盘避让（工作台 / 面板里的输入框）。
 *
 * 键盘弹起时 Obsidian 原生壳把键盘高度写在根元素的 `--keyboard-height` 上；
 * 面板高度靠 CSS 让出这一截（页面上沿不动）。这里只做「真正挡住才抬」：
 * 聚焦的输入框落进了键盘后面，就把它的滚动祖先往上滚刚好露出来的一小段。
 */

/** 键盘顶部与输入框底部之间留的空隙（px） */
export const REVEAL_MARGIN = 12;

function px(value: string | null | undefined): number {
  const n = parseFloat(value ?? '');
  return Number.isFinite(n) && n > 0 ? n : 0;
}

/** 当前键盘占掉的高度（px）。优先原生壳写的 --keyboard-height，没有就退回 visualViewport 差值。 */
export function keyboardHeightNow(): number {
  const root = document.documentElement;
  const fromVar = px(root.style.getPropertyValue('--keyboard-height'))
    || px(getComputedStyle(root).getPropertyValue('--keyboard-height'));
  if (fromVar > 0) return fromVar;
  const vv = window.visualViewport;
  if (!vv) return 0;
  return Math.max(0, window.innerHeight - vv.height - (vv.offsetTop || 0));
}

/** 从 el 往上（不含 root）找第一个能纵向滚动的祖先。 */
export function findScrollableAncestor(el: Element | null, root: Element): Element | null {
  let cur: Element | null = el?.parentElement ?? null;
  while (cur && cur !== root) {
    const oy = getComputedStyle(cur).overflowY;
    if ((oy === 'auto' || oy === 'scroll') && cur.scrollHeight > cur.clientHeight + 1) return cur;
    cur = cur.parentElement;
  }
  return null;
}

/**
 * 键盘挡住正在聚焦的输入框时，把它所在的滚动区往上滚刚好露出来的一段。
 * 输入框本来就在键盘上方（或没有可滚的祖先）时不动，返回 false。
 * 卡片体自己就能滚时先滚卡片体，滚到头还不够就继续滚外层（工作台整页滚动区）。
 */
export function revealFocusedField(
  active: Element | null,
  root: HTMLElement,
  keyboardHeight: number,
  margin: number = REVEAL_MARGIN,
): boolean {
  if (keyboardHeight <= 0 || !active || !root.contains(active)) return false;
  let rect = active.getBoundingClientRect();
  if (rect.width <= 0 && rect.height <= 0) return false;
  const limit = window.innerHeight - keyboardHeight - margin;
  if (rect.bottom <= limit) return false;
  let moved = false;
  let from: Element = active;
  for (let step = 0; step < 8 && rect.bottom > limit; step++) {
    const scroller = findScrollableAncestor(from, root);
    if (!scroller) break;
    const delta = Math.ceil(rect.bottom - limit);
    const max = Math.max(0, scroller.scrollHeight - scroller.clientHeight);
    const before = scroller.scrollTop;
    scroller.scrollTop = Math.max(0, Math.min(max, before + delta));
    if (scroller.scrollTop !== before) {
      moved = true;
      rect = active.getBoundingClientRect();
    }
    from = scroller;
  }
  return moved;
}

/**
 * 挂在浮窗层上：键盘弹起 / 收起、焦点换到别的输入框时重新判断一次。
 * 键盘收起（高度归零）时什么都不做，面板高度由 CSS 自己复位。
 * 组件设置 / 放大卡 / 组件库弹层挂在 body 下，不在浮窗层里，也一并照看。
 */
export class MobileKeyboardKeeper {
  private started = false;
  private readonly root: HTMLElement;

  constructor(root: HTMLElement) {
    this.root = root;
  }

  start(): void {
    if (this.started) return;
    this.started = true;
    window.addEventListener('keyboardWillShow', this.onKeyboard);
    window.addEventListener('keyboardDidShow', this.onKeyboard);
    window.addEventListener('keyboardWillHide', this.onKeyboard);
    window.addEventListener('keyboardDidHide', this.onKeyboard);
    window.addEventListener('resize', this.onKeyboard);
    window.addEventListener('orientationchange', this.onKeyboard);
    window.visualViewport?.addEventListener('resize', this.onKeyboard);
    document.addEventListener('focusin', this.onFocusIn, true);
  }

  stop(): void {
    if (!this.started) return;
    this.started = false;
    window.removeEventListener('keyboardWillShow', this.onKeyboard);
    window.removeEventListener('keyboardDidShow', this.onKeyboard);
    window.removeEventListener('keyboardWillHide', this.onKeyboard);
    window.removeEventListener('keyboardDidHide', this.onKeyboard);
    window.removeEventListener('resize', this.onKeyboard);
    window.removeEventListener('orientationchange', this.onKeyboard);
    window.visualViewport?.removeEventListener('resize', this.onKeyboard);
    document.removeEventListener('focusin', this.onFocusIn, true);
  }

  /** 立刻按当前键盘高度判断一次（测试与事件回调共用） */
  sync(): boolean {
    const kb = keyboardHeightNow();
    if (kb <= 0) return false;
    const active = document.activeElement;
    if (!active || !this.owns(active)) return false;
    return revealFocusedField(active, document.body, kb);
  }

  /** 只照看插件自己的界面：浮窗层内 + 挂在 body 下的工作台弹层 / 面板弹窗（编辑入口、复制、图标链接等） */
  private owns(el: Element): boolean {
    if (this.root.contains(el)) return true;
    return !!el.closest('.bzhm-mdl-layer, .bzhm-wb-wset-layer, .bzhm-wb-expand-layer, .bzhm-wb-pick-layer');
  }

  private onKeyboard = (): void => {
    this.sync();
  };

  private onFocusIn = (): void => {
    this.sync();
  };
}