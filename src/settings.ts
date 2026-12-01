/**
 * 设置页：管理入口（显隐）与扫描。
 * 形态切换不用设置页——拖动横杠就是主路径，命令面板另有直达项。
 */
import { PluginSettingTab, Setting } from 'obsidian';
import type BzHomePlugin from './main';
import { COMPANIONS } from './companions';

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

    containerEl.createEl('h2', { text: '入口' });
    containerEl.createEl('p', {
      text: '内置「读书 / 复习 / 记账本」三个配套插件入口（没装时点一下就能装）；'
        + '其余入口来自已装插件的「打开」类命令，以及别的插件用 window.bzHome.register(...) 主动注册的项。'
        + '关掉的入口不会出现在面板里。',
      cls: 'bz-home-settings-desc',
    });

    new Setting(containerEl)
      .setName('重新扫描')
      .setDesc('发现新装的插件后点一下；面板里的入口会同步刷新。')
      .addButton((btn) =>
        btn.setButtonText('扫描').setCta().onClick(() => {
          const n = this.plugin.registry.discover(this.app, new Set(COMPANIONS.map((spec) => spec.command)));
          this.plugin.panel.render();
          this.display();
          btn.setButtonText(n > 0 ? `新增 ${n} 个` : '没有新增');
        }),
      );

    const all = this.plugin.registry.all();
    if (!all.length) {
      containerEl.createEl('p', { text: '还没有发现任何入口。', cls: 'bz-home-settings-desc' });
      return;
    }

    const list = containerEl.createDiv({ cls: 'bz-home-settings-list' });
    for (const e of all.sort((a, b) => a.name.localeCompare(b.name, 'zh-Hans-CN'))) {
      const builtin = COMPANIONS.some((spec) => spec.id === e.id);
      const desc = builtin ? `${e.desc || e.id}（内置配套插件）` : (e.desc || e.id);
      const row = new Setting(list).setName(e.name).setDesc(desc);
      row.addToggle((t) =>
        t
          .setValue(!this.plugin.registry.isHidden(e.id))
          .setTooltip('在入口面板里显示')
          .onChange((v) => this.plugin.setEntryHidden(e.id, !v)),
      );
    }
  }
}
