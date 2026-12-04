/**
 * 单份面板副本的入口勾选：隐藏只影响当前副本，别的副本仍按自己的清单显示。
 */
import { App, Modal, Setting } from 'obsidian';
import type BzHomePlugin from './main';
import type { BzHomeEntry } from './registry';
import { TARGET_LABEL, targetOf } from './targets';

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
    this.titleEl.setText(`配置入口 · ${name}`);
    contentEl.addClass('bz-home-copy-entries');

    contentEl.createEl('p', {
      text: '勾选在这份面板里显示的入口。隐藏只影响当前副本，其他副本不受影响。',
      cls: 'bz-home-form-hint',
    });

    const tools = contentEl.createDiv({ cls: 'bz-home-entries-tools' });
    const search = tools.createEl('input', {
      type: 'search',
      placeholder: '筛选入口…',
      cls: 'bz-home-entries-search',
    });
    search.addEventListener('input', () => {
      this.filter = search.value.trim().toLowerCase();
      this.renderList();
    });
    const allBtn = tools.createEl('button', { text: '全选' });
    allBtn.addEventListener('click', () => {
      this.plugin.resetCopyEntries(this.copyId);
      this.renderList();
    });
    const noneBtn = tools.createEl('button', { text: '全不选' });
    noneBtn.addEventListener('click', () => {
      const all = this.plugin.registry.all();
      for (const entry of all) this.plugin.setCopyEntryHidden(this.copyId, entry.id, true);
      this.renderList();
    });
    this.countEl = tools.createEl('span', { cls: 'bz-home-entries-count' });

    this.listEl = contentEl.createDiv({ cls: 'bz-home-entries-list' });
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
      const hay = `${entry.name} ${entry.id} ${entry.desc || ''}`.toLowerCase();
      return hay.includes(this.filter);
    });
    const visibleCount = all.filter((e) => !this.plugin.isCopyEntryHidden(this.copyId, e.id)).length;
    this.countEl.setText(`显示 ${visibleCount} / ${all.length}`);

    if (!shown.length) {
      this.listEl.createEl('p', { text: '没有匹配的入口。', cls: 'bz-home-form-hint' });
      return;
    }
    for (const entry of shown) this.renderRow(entry);
  }

  private renderRow(entry: BzHomeEntry): void {
    const target = targetOf(entry);
    const kind = target ? TARGET_LABEL[target.kind] : '';
    const parts = [target?.path, target?.url, entry.desc].filter(Boolean) as string[];
    const row = new Setting(this.listEl)
      .setName(entry.name)
      .setDesc([kind, entry.owner || '', parts[0] || ''].filter(Boolean).join(' · '));
    row.addToggle((toggle) => {
      toggle
        .setValue(!this.plugin.isCopyEntryHidden(this.copyId, entry.id))
        .onChange((value) => {
          this.plugin.setCopyEntryHidden(this.copyId, entry.id, !value);
          const count = this.plugin.registry.all()
            .filter((e) => !this.plugin.isCopyEntryHidden(this.copyId, e.id)).length;
          this.countEl.setText(`显示 ${count} / ${this.plugin.registry.all().length}`);
        });
    });
  }
}
