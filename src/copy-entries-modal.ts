/**
 * 单份面板副本的入口勾选：隐藏只影响当前副本，别的副本仍按自己的清单显示。
 */
import { App, Modal, Setting } from 'obsidian';
import type BzHomePlugin from './main';
import type { BzHomeEntry } from './registry';
import { TARGET_LABEL, entrySubText, targetOf } from './targets';
import { t } from './i18n';

export class CopyEntriesModal extends Modal {
  private plugin: BzHomePlugin;
  private copyId: string;
  private onChanged?: () => void;
  private listEl!: HTMLElement;
  private countEl!: HTMLElement;
  private filter = '';

  constructor(app: App, plugin: BzHomePlugin, copyId: string, onChanged?: () => void) {
    super(app);
    this.plugin = plugin;
    this.copyId = copyId;
    this.onChanged = onChanged;
  }

  onOpen(): void {
    const { contentEl } = this;
    const name = this.plugin.copyName(this.copyId);
    this.titleEl.setText(t('配置入口 · {name}', { name }));
    contentEl.addClass('bzhm-host-copy-entries');

    contentEl.createEl('p', {
      text: t('勾选在这份面板里显示的入口。隐藏只影响当前副本，其他副本不受影响。'),
      cls: 'bzhm-host-form-hint',
    });

    const tools = contentEl.createDiv({ cls: 'bzhm-host-entries-tools' });
    const search = tools.createEl('input', {
      type: 'search',
      placeholder: t('筛选入口…'),
      cls: 'bzhm-host-entries-search',
    });
    search.addEventListener('input', () => {
      this.filter = search.value.trim().toLowerCase();
      this.renderList();
    });
    const allBtn = tools.createEl('button', { text: t('全选') });
    allBtn.addEventListener('click', () => {
      this.plugin.resetCopyEntries(this.copyId);
      this.renderList();
    });
    const noneBtn = tools.createEl('button', { text: t('全不选') });
    noneBtn.addEventListener('click', () => {
      const all = this.plugin.registry.all();
      for (const entry of all) this.plugin.setCopyEntryHidden(this.copyId, entry.id, true);
      this.renderList();
    });
    this.countEl = tools.createSpan({ cls: 'bzhm-host-entries-count' });

    this.listEl = contentEl.createDiv({ cls: 'bzhm-host-entries-list' });
    this.renderList();
  }

  onClose(): void {
    this.contentEl.empty();
    this.onChanged?.();
  }

  private renderList(): void {
    this.listEl.empty();
    const all = this.plugin.registry.all();
    const shown = all.filter((entry) => {
      if (!this.filter) return true;
      const hay = `${entry.name} ${entry.id} ${entry.hideDesc ? '' : entry.desc || ''}`.toLowerCase();
      return hay.includes(this.filter);
    });
    const visibleCount = all.filter((e) => !this.plugin.isCopyEntryHidden(this.copyId, e.id)).length;
    this.countEl.setText(t('显示 {a} / {b}', { a: visibleCount, b: all.length }));

    if (!shown.length) {
      this.listEl.createEl('p', { text: t('没有匹配的入口。'), cls: 'bzhm-host-form-hint' });
      return;
    }
    for (const entry of shown) this.renderRow(entry);
  }

  private renderRow(entry: BzHomeEntry): void {
    const target = targetOf(entry);
    const kind = target ? TARGET_LABEL[target.kind] : '';
    const owner = entry.owner === 'user' ? t('手动') : '';
    const row = new Setting(this.listEl)
      .setName(entry.name)
      .setDesc([kind, owner, entrySubText(entry)].filter(Boolean).join(' · '));
    row.addToggle((toggle) => {
      toggle
        .setValue(!this.plugin.isCopyEntryHidden(this.copyId, entry.id))
        .onChange((value) => {
          this.plugin.setCopyEntryHidden(this.copyId, entry.id, !value);
          const count = this.plugin.registry.all()
            .filter((e) => !this.plugin.isCopyEntryHidden(this.copyId, e.id)).length;
          this.countEl.setText(t('显示 {a} / {b}', { a: count, b: this.plugin.registry.all().length }));
        });
    });
  }
}
