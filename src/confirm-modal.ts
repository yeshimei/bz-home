/**
 * 通用确认窗：执行库内脚本前的最后一道闸。
 */
import type { App } from 'obsidian';
import { PaperModal } from './paper-modal';
import { t } from './i18n';

export interface ConfirmOptions {
  title: string;
  body: string;
  cta?: string;
  cancel?: string;
  danger?: boolean;
  onConfirm: () => void;
  onCancel?: () => void;
}

export class ConfirmModal extends PaperModal {
  private opts: ConfirmOptions;
  private settled = false;

  constructor(app: App, opts: ConfirmOptions) {
    super(app, 'bzhm-host-confirm-modal');
    this.opts = opts;
  }

  open(): void {
    this.settled = false;
    super.open();
  }

  protected onOpen(): void {
    const contentEl = this.contentEl;
    contentEl.classList.add('bzhm-ee-confirm');
    contentEl.createEl('h3', { cls: 'bzhm-ee-confirm-title', text: this.opts.title });
    contentEl.createEl('p', { cls: 'bzhm-ee-confirm-body', text: this.opts.body });

    const bar = contentEl.createDiv({ cls: 'bzhm-ee-confirm-actions' });
    const cancel = bar.createEl('button', { cls: 'bzhm-mdl-btn', text: this.opts.cancel || t('取消') });
    cancel.type = 'button';
    cancel.setAttribute('data-paper-focus', '');
    cancel.addEventListener('click', () => {
      this.settled = true;
      this.opts.onCancel?.();
      this.close();
    });
    const ok = bar.createEl('button', {
      cls: `bzhm-mdl-btn ${this.opts.danger ? 'bzhm-mdl-btn--danger' : 'bzhm-mdl-btn--primary'}`,
      text: this.opts.cta || t('确定'),
    });
    ok.type = 'button';
    ok.addEventListener('click', () => {
      this.settled = true;
      this.opts.onConfirm();
      this.close();
    });
  }

  protected onClose(): void {
    if (!this.settled) this.opts.onCancel?.();
  }
}
