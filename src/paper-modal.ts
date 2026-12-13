/**
 * 纸感自绘弹层：替代 Obsidian 原生 Modal 的最小壳。
 *
 * 只负责层、卡片、Esc / 点外关闭与焦点循环；内容由子类在 onOpen 里画。
 * 样式统一走 bzhm-mdl-layer / bzhm-mdl-card，不再往 body 上挂原生 .modal-container。
 */
import type { App } from 'obsidian';
import { bindMaskDismiss } from './mask-dismiss';

export class PaperModal {
  protected app: App;
  protected layer: HTMLElement | null = null;
  protected card: HTMLElement | null = null;
  private readonly cardClass: string;
  private unbindMask: (() => void) | null = null;

  constructor(app: App, cardClass = '') {
    this.app = app;
    this.cardClass = cardClass;
  }

  protected get contentEl(): HTMLElement {
    if (!this.card) throw new Error('PaperModal 还没 open');
    return this.card;
  }

  open(): void {
    this.teardown();
    const layer = createDiv({ cls: 'bzhm-mdl-layer' });
    const card = layer.createDiv({
      cls: `bzhm-mdl-card${this.cardClass ? ` ${this.cardClass}` : ''}`,
    });
    card.setAttribute('role', 'dialog');
    card.setAttribute('aria-modal', 'true');
    this.layer = layer;
    this.card = card;
    document.body.appendChild(layer);
    this.unbindMask = bindMaskDismiss(layer, () => this.close());
    document.addEventListener('keydown', this.onKey, true);
    this.onOpen();
    queueMicrotask(() => this.focusFirst());
  }

  close(): void {
    if (!this.layer) return;
    this.onClose();
    this.teardown();
  }

  /** 子类画内容；contentEl 已经是卡片本身 */
  protected onOpen(): void {}

  protected onClose(): void {}

  private teardown(): void {
    this.unbindMask?.();
    this.unbindMask = null;
    if (this.layer) {
      this.layer.remove();
    }
    document.removeEventListener('keydown', this.onKey, true);
    this.layer = null;
    this.card = null;
  }

  private focusFirst(): void {
    const root = this.layer;
    if (!root) return;
    const target =
      root.querySelector<HTMLElement>('[data-paper-focus]') ||
      root.querySelector<HTMLElement>('button:not(:disabled), input, select, textarea');
    target?.focus();
  }

  private onKey = (evt: KeyboardEvent): void => {
    if (evt.key === 'Escape') {
      const layers = Array.from(document.querySelectorAll<HTMLElement>('.bzhm-mdl-layer'));
      // 只关最上面那层：设置层开着时按 Esc 不能把底下的纸感层一起带走
      if (layers.length && layers[layers.length - 1] !== this.layer) return;
      evt.preventDefault();
      evt.stopPropagation();
      this.close();
      return;
    }
    if (evt.key !== 'Tab' || !this.layer) return;
    const items = Array.from(
      this.layer.querySelectorAll<HTMLElement>('button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex="0"]'),
    );
    if (!items.length) return;
    evt.preventDefault();
    const idx = items.indexOf(document.activeElement as HTMLElement);
    const step = evt.shiftKey ? -1 : 1;
    items[(idx + step + items.length) % items.length]?.focus();
  };
}
