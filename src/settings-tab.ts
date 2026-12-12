/**
 * Obsidian 原生设置页：只留一行跳转，和 bz 主插件同一套做法。
 *
 * bz home 的全部设置（常规 / 入口 / 时间线 / 关于）都在纸感设置层里；
 * 原生页再平铺一遍会变成两套真相，所以这里只放一个按钮。
 */
import { App, PluginSettingTab, Setting, type SettingDefinitionItem } from 'obsidian';
import type BzHomePlugin from './main';
import { afterHostSettingsClosed } from './host-close';
import { t } from './i18n';

export class HomeSettingsTab extends PluginSettingTab {
  private plugin: BzHomePlugin;

  constructor(app: App, plugin: BzHomePlugin) {
    super(app, plugin);
    this.plugin = plugin;
  }

  /** 原生页只有一个跳转按钮，没有可声明的设置项；空定义让 1.13+ 设置搜索能索引本页。 */
  getSettingDefinitions(): SettingDefinitionItem[] { return []; }

  display(): void {
    const { containerEl } = this;
    containerEl.empty();
    containerEl.addClass('bzhm-native-settings');
    new Setting(containerEl)
      .setName(t('打开 bz home 设置'))
      .setDesc(t('常规、入口、副本、时间线、关于都在 bz home 自己的设置页里。点下面的按钮打开。'))
      .addButton((btn) => btn
        .setButtonText(t('打开设置页'))
        .setCta()
        .onClick(() => {
          // 先收宿主设置，等它离场再开纸感层，否则移动端输入焦点会被宿主攥住
          afterHostSettingsClosed(this.app, containerEl, () => this.plugin.openHomeSettings());
        }));
  }
}
