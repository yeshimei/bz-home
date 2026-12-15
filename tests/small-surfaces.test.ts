import { afterEach, describe, expect, it, vi } from 'vitest';
import { TFile } from 'obsidian';
import { FileSuggestModal } from '../src/add-entry-modal';
import { HomeSettingsTab } from '../src/settings-tab';
import { t } from '../src/i18n';

afterEach(() => {
  document.body.replaceChildren();
  vi.restoreAllMocks();
});

function fileApp(paths: string[]) {
  return {
    vault: { getFiles: () => paths.map((p) => new TFile(p)) },
  } as never;
}

describe('库内文件选择', () => {
  it('文件按路径排序，占位文案与选中回调生效', () => {
    const onChoose = vi.fn();
    const modal = new FileSuggestModal(fileApp(['b.md', 'a/z.md', 'a.md']), onChoose);
    expect(modal.inputEl.placeholder).toBe(t('选一个库内文件…'));
    const items = modal.getItems();
    expect(items.map((f) => f.path)).toEqual(['a.md', 'a/z.md', 'b.md']);
    expect(modal.getItemText(items[0])).toBe('a.md');

    modal.onChooseItem(items[1]);
    expect(onChoose).toHaveBeenCalledWith(items[1]);
  });

  it('不改动 vault 返回的原数组', () => {
    const original = [new TFile('b.md'), new TFile('a.md')];
    const modal = new FileSuggestModal({ vault: { getFiles: () => original } } as never, vi.fn());
    modal.getItems();
    expect(original.map((f) => f.path)).toEqual(['b.md', 'a.md']);
  });
});

describe('原生设置页', () => {
  it('没有可声明的设置项', () => {
    const tab = new HomeSettingsTab({} as never, { openHomeSettings: vi.fn() } as never);
    expect(tab.getSettingDefinitions()).toEqual([]);
  });

  it('渲染一行按钮，点按钮交给纸感设置层', () => {
    const plugin = { openHomeSettings: vi.fn() };
    const tab = new HomeSettingsTab({} as never, plugin as never);
    tab.display();
    expect(tab.containerEl.classList.contains('bzhm-native-settings')).toBe(true);
    expect(tab.containerEl.querySelector('.setting-item-name')?.textContent).toBe(t('打开 bz home 设置'));
    const button = tab.containerEl.querySelector('.setting-item-control button') as HTMLButtonElement;
    expect(button.textContent).toBe(t('打开设置页'));
    expect(button.classList.contains('mod-cta')).toBe(true);
    button.click();
    expect(plugin.openHomeSettings).toHaveBeenCalledTimes(1);
  });

  it('重复 display 不叠行', () => {
    const tab = new HomeSettingsTab({} as never, { openHomeSettings: vi.fn() } as never);
    tab.display();
    tab.display();
    expect(tab.containerEl.querySelectorAll('.setting-item')).toHaveLength(1);
  });
});