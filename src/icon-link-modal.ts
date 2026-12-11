/**
 * 图标链接设置：图标区 / 状态栏 / 页眉图标这枚图标改成指向命令或任意资源。
 *
 * 缺省目标是本副本的入口面板；这里只改这枚图标的链接，不往面板里添加入口。
 * 名称 / 图标留空时按目标推导：命令取命令名与命令图标，文件按类型给；也可自定义。
 */
import {
  App,
  Modal,
  Notice,
  Setting,
  type TextComponent,
} from 'obsidian';
import type BzHomePlugin from './main';
import type { EntryTarget, EntryTargetKind } from './registry';
import {
  TARGET_LABEL,
  isSafeExternalUrl,
  nameFromPath,
} from './targets';
import { t } from './i18n';
import { FileSuggestModal } from './add-entry-modal';

const FILE_KINDS: EntryTargetKind[] = ['note', 'file', 'image', 'video', 'audio', 'script'];

export class IconLinkModal extends Modal {
  private plugin: BzHomePlugin;
  private copyId: string;
  private onSaved?: () => void;
  private kind: EntryTargetKind;
  private pathValue = '';
  private urlValue = '';
  private nameValue = '';
  private iconValue = '';

  private targetSetting!: Setting;
  private targetInput!: TextComponent;
  private fileButton: HTMLElement | null = null;

  constructor(app: App, plugin: BzHomePlugin, copyId: string, onSaved?: () => void) {
    super(app);
    this.plugin = plugin;
    this.copyId = copyId;
    this.onSaved = onSaved;

    const preset = plugin.getIconLink(copyId);
    const target = preset?.target;
    if (target) {
      this.kind = target.kind;
      this.pathValue = target.kind === 'command' ? target.command || '' : target.path || '';
      this.urlValue = target.url || '';
      this.nameValue = preset?.name || '';
      this.iconValue = preset?.icon || '';
    } else {
      this.kind = 'command';
    }
  }

  onOpen(): void {
    const { contentEl } = this;
    this.titleEl.setText(t('更改图标链接'));
    contentEl.addClass('bz-home-add-entry');

    new Setting(contentEl)
      .setName(t('名称'))
      .setDesc(t('留空按命令名 / 文件名自动给'))
      .addText((text) => {
        text.setPlaceholder(t('比如：项目笔记')).setValue(this.nameValue).onChange((v) => {
          this.nameValue = v;
        });
        text.inputEl.focus();
      });

    new Setting(contentEl)
      .setName(t('类型'))
      .setDesc(t('文件类入口会按类型给图标和颜色'))
      .addDropdown((dd) => {
        for (const kind of ['command', 'note', 'file', 'image', 'video', 'audio', 'link', 'script'] as EntryTargetKind[]) {
          dd.addOption(kind, t(TARGET_LABEL[kind]));
        }
        dd.setValue(this.kind).onChange((v) => {
          // 换类型前把当前输入存回对应槽位，别把路径写进 URL
          if (this.kind === 'link') this.urlValue = this.targetInput.getValue();
          else this.pathValue = this.targetInput.getValue();
          this.kind = v as EntryTargetKind;
          this.refreshTarget();
        });
      });

    this.targetSetting = new Setting(contentEl)
      .setName(t('目标'))
      .setDesc(t('库内文件路径 / 外部链接 / 命令 id'))
      .addText((text) => {
        this.targetInput = text;
        text.setValue(this.currentTargetValue()).onChange((v) => {
          if (this.kind === 'link') this.urlValue = v;
          else this.pathValue = v;
        });
      })
      .addButton((btn) => {
        this.fileButton = btn.buttonEl;
        btn.setButtonText(t('选择文件')).onClick(() => {
          new FileSuggestModal(this.app, (file) => {
            this.pathValue = file.path;
            this.targetInput.setValue(file.path);
            if (!this.nameValue.trim()) this.nameValue = nameFromPath(file.path);
          }).open();
        });
      });

    new Setting(contentEl)
      .setName(t('图标'))
      .setDesc(t('lucide 图标名；留空按类型自动'))
      .addText((text) => text.setPlaceholder('file-text').setValue(this.iconValue).onChange((v) => {
        this.iconValue = v.trim();
      }));

    const actions = contentEl.createDiv({ cls: 'bz-home-form-actions' });
    const cancel = actions.createEl('button', { text: t('取消') });
    cancel.addEventListener('click', () => this.close());
    const submit = actions.createEl('button', { text: t('保存'), cls: 'mod-cta' });
    submit.addEventListener('click', () => this.save());

    this.refreshTarget();
  }

  onClose(): void {
    this.contentEl.empty();
  }

  private currentTargetValue(): string {
    return this.kind === 'link' ? this.urlValue : this.pathValue;
  }

  private refreshTarget(): void {
    const isLink = this.kind === 'link';
    this.targetSetting.setName(isLink ? t('链接') : this.kind === 'command' ? t('命令 id') : t('文件路径'));
    this.targetInput.setPlaceholder(
      isLink ? 'https://…' : this.kind === 'command' ? 'plugin-id:command-id' : t('笔记/项目/文件.md'),
    );
    this.targetInput.setValue(this.currentTargetValue());
    if (this.fileButton) this.fileButton.style.display = FILE_KINDS.includes(this.kind) ? '' : 'none';
  }

  private save(): void {
    let target: EntryTarget;
    if (this.kind === 'command') {
      const command = this.targetInput.getValue().trim();
      if (!command) {
        new Notice(t('命令入口需要命令 id'));
        return;
      }
      target = { kind: 'command', command };
    } else if (this.kind === 'link') {
      const url = this.targetInput.getValue().trim();
      if (!isSafeExternalUrl(url)) {
        new Notice(t('链接只支持 http(s) / obsidian / mailto'));
        return;
      }
      target = { kind: 'link', url };
    } else {
      const path = this.targetInput.getValue().trim();
      if (!path) {
        new Notice(t('先选一个库内文件'));
        return;
      }
      if (this.kind === 'script' && !path.toLowerCase().endsWith('.js')) {
        new Notice(t('脚本入口只接受 .js 文件'));
        return;
      }
      target = { kind: this.kind, path };
    }

    this.plugin.setIconLink(this.copyId, {
      target,
      name: this.nameValue.trim() || undefined,
      icon: this.iconValue.trim() || undefined,
    });
    this.onSaved?.();
    this.close();
  }
}
