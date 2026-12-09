/**
 * 添加入口：笔记 / 文件 / 图片 / 视频 / 音频 / 链接 / 脚本 / 命令。
 * 文件从库内选，链接只收安全协议，脚本只收 .js。
 */
import {
  App,
  FuzzySuggestModal,
  Modal,
  Setting,
  TFile,
  type TextComponent,
} from 'obsidian';
import type BzHomePlugin from './main';
import type { EntryTargetKind } from './registry';
import {
  TARGET_LABEL,
  inferTargetKind,
  isSafeExternalUrl,
  nameFromPath,
} from './targets';
import { t } from './i18n';

const FILE_KINDS: EntryTargetKind[] = ['note', 'file', 'image', 'video', 'audio', 'script'];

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

export interface AddEntryPreset {
  name?: string;
  path?: string;
  url?: string;
  kind?: EntryTargetKind;
}

export class AddEntryModal extends Modal {
  private plugin: BzHomePlugin;
  private preset: AddEntryPreset;
  private kind: EntryTargetKind;
  private pathValue = '';
  private urlValue = '';
  private nameValue = '';
  private iconValue = '';
  private descValue = '';
  private lastKind: EntryTargetKind;

  private targetSetting!: Setting;
  private targetInput!: TextComponent;
  private browseButton: HTMLElement | null = null;
  private scriptHint: HTMLElement | null = null;

  constructor(app: App, plugin: BzHomePlugin, preset: AddEntryPreset = {}, onAdded?: () => void) {
    super(app);
    this.plugin = plugin;
    this.preset = preset;
    this.onAdded = onAdded;
    this.pathValue = preset.path || '';
    this.urlValue = preset.url || '';
    this.nameValue = preset.name || '';
    this.kind = preset.kind || (preset.url ? 'link' : (preset.path ? inferTargetKind(preset.path) : 'note'));
    this.lastKind = this.kind;
  }

  private onAdded?: () => void;

  onOpen(): void {
    const { contentEl } = this;
    this.titleEl.setText(t('添加到 bz home'));
    contentEl.addClass('bz-home-add-entry');

    new Setting(contentEl)
      .setName(t('名称'))
      .setDesc(t('面板里显示的名字'))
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
        for (const kind of ['note', 'file', 'image', 'video', 'audio', 'link', 'script', 'command'] as EntryTargetKind[]) {
          dd.addOption(kind, t(TARGET_LABEL[kind]));
        }
        dd.setValue(this.kind).onChange((v) => {
          // 换类型前把当前输入存回对应槽位，别把路径写进 URL
          if (this.lastKind === 'link') this.urlValue = this.targetInput.getValue();
          else this.pathValue = this.targetInput.getValue();
          this.kind = v as EntryTargetKind;
          this.lastKind = this.kind;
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
        this.browseButton = btn.buttonEl;
        btn.setButtonText(t('选择文件')).onClick(() => {
          new FileSuggestModal(this.app, (file) => {
            this.pathValue = file.path;
            this.lastKind = this.kind;
            this.targetInput.setValue(file.path);
            if (!this.nameValue.trim()) {
              this.nameValue = nameFromPath(file.path);
              if (this.nameInput) this.nameInput.value = this.nameValue;
            }
          }).open();
        });
      });

    new Setting(contentEl)
      .setName(t('图标'))
      .setDesc(t('lucide 图标名；留空按类型自动'))
      .addText((text) => text.setPlaceholder('file-text').onChange((v) => {
        this.iconValue = v.trim();
      }));

    new Setting(contentEl)
      .setName(t('副标题'))
      .setDesc(t('可选；留空显示文件路径 / 链接'))
      .addText((text) => text.setPlaceholder(t('一句话说明')).onChange((v) => {
        this.descValue = v.trim();
      }));

    this.scriptHint = contentEl.createEl('p', {
      cls: 'bz-home-form-hint',
      text: t('脚本入口会在点击时执行 .js 文件，能访问 Obsidian API 与本机文件；只添加你信任的脚本。'),
    });

    const actions = contentEl.createDiv({ cls: 'bz-home-form-actions' });
    const cancel = actions.createEl('button', { text: t('取消') });
    cancel.addEventListener('click', () => this.close());
    const submit = actions.createEl('button', { text: t('添加'), cls: 'mod-cta' });
    submit.addEventListener('click', () => {
      const ok = this.plugin.addEntryFromForm({
        name: this.nameValue,
        kind: this.kind,
        path: this.kind === 'link' ? undefined : this.targetInput.getValue().trim(),
        url: this.kind === 'link' ? this.targetInput.getValue().trim() : undefined,
        icon: this.iconValue || undefined,
        desc: this.descValue || undefined,
      });
      if (ok) {
        this.onAdded?.();
        this.close();
      }
    });

    this.nameInput = contentEl.querySelector<HTMLInputElement>('.bz-home-add-entry input');
    this.refreshTarget();
  }

  private nameInput: HTMLInputElement | null = null;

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
    if (this.browseButton) {
      this.browseButton.style.display = FILE_KINDS.includes(this.kind) ? '' : 'none';
    }
    if (this.scriptHint) {
      this.scriptHint.style.display = this.kind === 'script' ? '' : 'none';
    }
    if (isLink) {
      const value = this.targetInput.getValue().trim();
      if (value && !isSafeExternalUrl(value)) {
        this.targetSetting.setDesc(t('只支持 http(s) / obsidian / mailto'));
      } else {
        this.targetSetting.setDesc(t('外部链接'));
      }
    } else if (this.kind === 'command') {
      this.targetSetting.setDesc(t('Obsidian 命令 id，比如 workspace:split-right'));
    } else {
      this.targetSetting.setDesc(t('库内文件路径；也可以点右侧选择'));
    }
  }
}
