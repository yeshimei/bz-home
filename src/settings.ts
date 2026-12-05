/**
 * 设置页：面板副本、入口清单、手动内容入口与脚本开关。
 *
 * 形态切换不用设置页——拖动横杠就是主路径，命令面板另有直达项。
 * 每份副本有自己的入口显隐；设置页只管「哪份副本显示哪些入口」和「删除手动入口」。
 */
import { App, Modal, PluginSettingTab, Setting, type TextComponent } from 'obsidian';
import type BzHomePlugin from './main';
import { COMPANIONS } from './companions';
import { KIND_NAME, type HostKind } from './host/host';
import { TARGET_LABEL, targetOf } from './targets';
import { AddEntryModal } from './add-entry-modal';
import { CopyEntriesModal } from './copy-entries-modal';
import { ConfirmModal } from './confirm-modal';

export class BzHomeSettingTab extends PluginSettingTab {
  private plugin: BzHomePlugin;

  constructor(plugin: BzHomePlugin) {
    super(plugin.app, plugin);
    this.plugin = plugin;
  }

  display(): void {
    const { containerEl } = this;
    containerEl.empty();
    containerEl.addClass('bz-home-settings');

    this.renderCopies(containerEl);
    this.renderEntries(containerEl);
    this.renderAppearance(containerEl);
    this.renderMisc(containerEl);
  }

  /* ---------------- 面板副本 ---------------- */

  private renderCopies(containerEl: HTMLElement): void {
    containerEl.createEl('h2', { text: '面板副本' });
    containerEl.createEl('p', {
      text: '每个副本是一份独立面板：可以同时停在浮窗 / 侧栏 / 标签页 / 底栏 / 灵动岛，'
        + '各自显示不同的入口。面板标题栏的复制钮也能直接复制当前副本。',
      cls: 'bz-home-settings-desc',
    });

    const list = containerEl.createDiv({ cls: 'bz-home-settings-list' });
    for (const rt of this.plugin.copies.values()) {
      const copy = rt.data;
      const all = this.plugin.registry.all();
      const visible = all.filter((e) => !this.plugin.isCopyEntryHidden(copy.id, e.id)).length;
      const kind = (copy.kind === 'dock' ? 'bottom' : copy.kind === 'status' ? 'statusbar' : copy.kind) as HostKind;
      const formName = KIND_NAME[kind] || '浮窗';
      const row = new Setting(list)
        .setName(copy.name + (copy.id === this.plugin.activeId ? '（当前）' : ''))
        .setDesc(`当前形态：${formName} · 显示 ${visible} / ${all.length} 个入口`);

      row.addButton((btn) => btn
        .setButtonText('打开')
        .onClick(() => rt.host.open()));
      row.addButton((btn) => btn
        .setButtonText('入口')
        .setTooltip('勾选这份副本显示哪些入口')
        .onClick(() => new CopyEntriesModal(this.app, this.plugin, copy.id, () => this.display()).open()));
      row.addButton((btn) => btn
        .setButtonText('重命名')
        .onClick(() => new RenameCopyModal(this.app, copy.name, (name) => {
          this.plugin.setCopyName(copy.id, name);
          this.display();
        }).open()));
      row.addButton((btn) => btn
        .setButtonText('删除')
        .setWarning()
        .onClick(() => {
          new ConfirmModal(this.app, {
            title: '删除面板副本',
            body: `「${copy.name}」的停靠形态和入口选择会一起删除；手动添加的入口仍在，其他副本不受影响。`,
            cta: '删除',
            danger: true,
            onConfirm: () => {
              this.plugin.deleteCopy(copy.id);
              this.display();
            },
          }).open();
        }));
    }

    new Setting(containerEl)
      .setName('新建空白面板')
      .setDesc('默认显示全部入口，打开为浮窗；之后可以单独勾选它自己的入口。')
      .addButton((btn) => btn
        .setButtonText('新建')
        .setCta()
        .onClick(() => {
          this.plugin.createCopy();
          this.display();
        }));
  }

  /* ---------------- 入口清单 ---------------- */

  private renderEntries(containerEl: HTMLElement): void {
    containerEl.createEl('h2', { text: '入口' });
    containerEl.createEl('p', {
      text: '内置「读书 / 复习 / 记账本」三个配套插件入口；其余来自已装插件的「打开」类命令、'
        + '手动添加的笔记 / 文件 / 链接 / 脚本，以及别的插件用 window.bzHome.register(...) 注册的项。',
      cls: 'bz-home-settings-desc',
    });

    new Setting(containerEl)
      .setName('扫描与添加')
      .setDesc('启用新插件后补扫；文件也可以从文件列表右键「添加到 bz home」。')
      .addButton((btn) => btn
        .setButtonText('重新扫描')
        .onClick(() => {
          const n = this.plugin.registry.discover(this.app, new Set(COMPANIONS.map((spec) => spec.command)));
          this.plugin.renderAll();
          this.display();
          btn.setButtonText(n > 0 ? `新增 ${n} 个` : '没有新增');
        }))
      .addButton((btn) => btn
        .setButtonText('添加内容入口')
        .setCta()
        .onClick(() => new AddEntryModal(this.app, this.plugin, {}, () => this.display()).open()))
      .addButton((btn) => btn
        .setButtonText('选择文件')
        .onClick(() => this.plugin.pickFileForEntry(() => this.display())));

    const all = this.plugin.registry.all();
    if (!all.length) {
      containerEl.createEl('p', { text: '还没有发现任何入口。', cls: 'bz-home-settings-desc' });
      return;
    }

    const list = containerEl.createDiv({ cls: 'bz-home-settings-list' });
    for (const entry of all.sort((a, b) => (a.order ?? 900) - (b.order ?? 900))) {
      const builtin = COMPANIONS.some((spec) => spec.id === entry.id);
      const target = targetOf(entry);
      const kind = target ? TARGET_LABEL[target.kind] : '';
      const source = builtin
        ? '内置配套插件'
        : entry.owner === 'user'
          ? '手动添加'
          : entry.owner === 'external'
            ? '外部注册'
            : entry.owner
              ? `插件 ${entry.owner}`
              : '自动发现';
      const detail = target?.path || target?.url || entry.desc || entry.id;
      const row = new Setting(list)
        .setName(entry.name)
        .setDesc([source, kind, detail].filter(Boolean).join(' · '));
      if (entry.owner === 'user') {
        row.addButton((btn) => btn
          .setButtonText('删除')
          .setWarning()
          .onClick(() => {
            this.plugin.removeCustomEntry(entry.id);
            this.display();
          }));
      }
    }
  }

  /* ---------------- 外观与动效 ---------------- */

  private renderAppearance(containerEl: HTMLElement): void {
    containerEl.createEl('h2', { text: '外观与动效' });

    new Setting(containerEl)
      .setName('动效')
      .setDesc('完整 / 轻 / 关；系统开启「减少动效」时按关处理，切回完整立即恢复。')
      .addDropdown((dd) => dd
        .addOption('full', '完整')
        .addOption('lite', '轻')
        .addOption('off', '关')
        .setValue(this.plugin.motionPref)
        .onChange((v) => this.plugin.setMotion(v as 'full' | 'lite' | 'off')));

    new Setting(containerEl)
      .setName('舒适密度')
      .setDesc('辅助文字放大一档、行距略松；浅色 / 深色都即时生效。')
      .addToggle((toggle) => toggle
        .setValue(this.plugin.density === 'comfort')
        .onChange((v) => this.plugin.setDensity(v ? 'comfort' : 'normal')));

    new Setting(containerEl)
      .setName('默认尺寸')
      .setDesc('首次打开浮窗用的尺寸；「跟随上次」沿用上次拖动后的尺寸，拖动浮窗右下角即可改当前尺寸。')
      .addDropdown((dd) => dd
        .addOption('840', '840 × 600')
        .addOption('720', '720 × 520')
        .addOption('last', '跟随上次')
        .setValue(this.plugin.sizePreset)
        .onChange((v) => this.plugin.setSizePreset(v as '840' | '720' | 'last')));
  }

  /* ---------------- 其他 ---------------- */

  private renderMisc(containerEl: HTMLElement): void {
    containerEl.createEl('h2', { text: '脚本' });
    new Setting(containerEl)
      .setName('执行脚本前确认')
      .setDesc('关掉后，点击脚本入口会直接执行，不再弹确认窗。只建议在自己完全信任的库里关。')
      .addToggle((toggle) => toggle
        .setValue(this.plugin.getData().confirmScripts !== false)
        .onChange((value) => this.plugin.setConfirmScripts(value)));
  }
}

/** 重命名副本：轻量文本窗，不单独开文件 */
class RenameCopyModal extends Modal {
  private current: string;
  private onSave: (name: string) => void;
  private input: TextComponent | null = null;

  constructor(app: App, current: string, onSave: (name: string) => void) {
    super(app);
    this.current = current;
    this.onSave = onSave;
  }

  onOpen(): void {
    this.titleEl.setText('重命名面板');
    const { contentEl } = this;
    new Setting(contentEl)
      .setName('名称')
      .addText((text) => {
        this.input = text;
        text.setValue(this.current).onChange(() => undefined);
        text.inputEl.focus();
        text.inputEl.select();
      });

    const bar = contentEl.createDiv({ cls: 'bz-home-form-actions' });
    const cancel = bar.createEl('button', { text: '取消' });
    cancel.addEventListener('click', () => this.close());
    const save = bar.createEl('button', { text: '保存', cls: 'mod-cta' });
    save.addEventListener('click', () => {
      const name = this.input?.getValue().trim() || '';
      if (!name) return;
      this.onSave(name);
      this.close();
    });
  }

  onClose(): void {
    this.contentEl.empty();
  }
}
