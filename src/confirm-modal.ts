/**
 * 通用确认窗：执行库内脚本前的最后一道闸。
 */
import { App, Modal } from 'obsidian';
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

export class ConfirmModal extends Modal {
  private opts: ConfirmOptions;
  private settled = false;

  constructor(app: App, opts: ConfirmOptions) {
    super(app);
    this.opts = opts;
  }

  onOpen(): void {
    const { contentEl, titleEl } = this;
    /* 纸感弹层是 fixed z-index 999；确认窗必须再高一档，否则会被设置卡完整盖住 */
    this.containerEl.addClass('bzhm-host-confirm-container');
    this.modalEl.addClass('bzhm-host-confirm-modal');
    titleEl.setText(this.opts.title);
    contentEl.addClass('bzhm-host-confirm');
    contentEl.createEl('p', { text: this.opts.body });

    const bar = contentEl.createDiv({ cls: 'bzhm-host-confirm-actions' });
    const cancel = bar.createEl('button', { text: this.opts.cancel || t('取消') });
    cancel.addEventListener('click', () => {
      this.settled = true;
      this.opts.onCancel?.();
      this.close();
    });
    const ok = bar.createEl('button', {
      text: this.opts.cta || t('确定'),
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
