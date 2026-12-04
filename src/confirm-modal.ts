/**
 * 通用确认窗：执行库内脚本前的最后一道闸。
 */
import { App, Modal } from 'obsidian';

export interface ConfirmOptions {
  title: string;
  body: string;
  cta?: string;
  cancel?: string;
  danger?: boolean;
  onConfirm: () => void;
  onCancel?: () => void;
}

export class ConfirmModal extends Modal {
  private opts: ConfirmOptions;
  private settled = false;

  constructor(app: App, opts: ConfirmOptions) {
    super(app);
    this.opts = opts;
  }

  onOpen(): void {
    const { contentEl, titleEl } = this;
    titleEl.setText(this.opts.title);
    contentEl.addClass('bz-home-confirm');
    contentEl.createEl('p', { text: this.opts.body });

    const bar = contentEl.createDiv({ cls: 'bz-home-confirm-actions' });
    const cancel = bar.createEl('button', { text: this.opts.cancel || '取消' });
    cancel.addEventListener('click', () => {
      this.settled = true;
      this.opts.onCancel?.();
      this.close();
    });
    const ok = bar.createEl('button', {
      text: this.opts.cta || '确定',
      cls: this.opts.danger ? 'mod-warning' : 'mod-cta',
    });
    ok.addEventListener('click', () => {
      this.settled = true;
      this.opts.onConfirm();
      this.close();
    });
  }

  onClose(): void {
    this.contentEl.empty();
    if (!this.settled) this.opts.onCancel?.();
  }
}
