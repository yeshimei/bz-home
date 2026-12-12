/**
 * 库内文件选择：添加弹层的「选择文件」用它。
 */
import { App, FuzzySuggestModal, TFile } from 'obsidian';
import { t } from './i18n';

export class FileSuggestModal extends FuzzySuggestModal<TFile> {
  private onChoose: (file: TFile) => void;

  constructor(app: App, onChoose: (file: TFile) => void) {
    super(app);
    this.onChoose = onChoose;
    this.setPlaceholder(t('选一个库内文件…'));
  }

  getItems(): TFile[] {
    return this.app.vault.getFiles()
      .slice()
      .sort((a, b) => a.path.localeCompare(b.path, 'zh-Hans-CN'));
  }

  getItemText(file: TFile): string {
    return file.path;
  }

  onChooseItem(file: TFile): void {
    this.onChoose(file);
  }
}
