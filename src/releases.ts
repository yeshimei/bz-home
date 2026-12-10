/**
 * 内置更新日志：中文是基准，英文逐条并排。
 *
 * 在线数据（bz 主仓的 bzr-data.json）里的 changelog 属于 bz Reader，
 * Home 的版本记录跟着自己的发版节奏走，所以留在包体里；两者都只做
 * 「新增 / 改进 / 修复」三段，与 Reader 的版式一致。
 */

export interface L10nText {
  zh: string;
  en: string;
}

export interface ReleaseNote {
  k: L10nText;
  t: L10nText;
}

export interface Release {
  version: string;
  date: string;
  add?: ReleaseNote[];
  imp?: ReleaseNote[];
  fix?: ReleaseNote[];
}

export const RELEASES: Release[] = [
  {
    version: '0.1.0',
    date: '2026-12-11',
    add: [
      {
        k: { zh: '内测版', en: 'Beta' },
        t: {
          zh: 'bz home 首个内测版：功能和界面还在打磨，遇到问题欢迎在设置里反馈。',
          en: 'The first beta of bz home: features and UI are still being polished; report issues from Settings.',
        },
      },
      {
        k: { zh: '形态', en: 'Forms' },
        t: {
          zh: '一份入口面板可以停在浮窗、左右栏、标签页、底栏、灵动岛、贴边、图标区、状态栏与页眉，共 11 种形态。',
          en: 'One entry panel can dock as a float window, left/right pane, tab, bottom bar, island, edge strip, ribbon, status bar or header — 11 forms in all.',
        },
      },
      {
        k: { zh: '入口', en: 'Entries' },
        t: {
          zh: '笔记、文件、图片、视频、链接、脚本与全部 Obsidian 命令都能收进一页；内置读书、复习、记账三条配套入口，未装时可一键安装。',
          en: 'Notes, files, images, videos, links, scripts and every Obsidian command can live on one page, with built-in entries for Reader, Review and Bill that can be installed in one click.',
        },
      },
      {
        k: { zh: '语言', en: 'Language' },
        t: {
          zh: '界面支持中文与英文，默认跟随 Obsidian 语言，也可以在设置里手动切换。',
          en: 'The interface supports Chinese and English, follows Obsidian by default, and can be switched manually in Settings.',
        },
      },
    ],
    imp: [
      {
        k: { zh: '设置', en: 'Settings' },
        t: {
          zh: '关于、更新日志、路线图、功能建议、问题反馈与支持作者都收进设置层；启动后后台查一次新版本，每个版本只提醒一次。',
          en: 'About, changelog, roadmap, feature requests, bug reports and supporters all live inside the settings layer; a background update check runs once per version.',
        },
      },
      {
        k: { zh: '面板', en: 'Panel' },
        t: {
          zh: '头行三档停靠、页眉 / 状态栏 / 底栏长按排序、灵动岛与底栏精简、周历按天筛选、浮窗双下角缩放，以及设置里的 BZ 专区。',
          en: 'Three-stop header docking, long-press sorting in the header, status bar and bottom bar, slimmer island and bottom bar, day filtering in the week strip, corner resizing for floats, and the BZ section in Settings.',
        },
      },
    ],
    fix: [
      {
        k: { zh: '手势', en: 'Gestures' },
        t: {
          zh: '修复底栏排序挤动隐藏入口、组合手势未清理、缩放手柄可把面板拉出视口、拖动缺指针捕获等问题。',
          en: 'Fixed bottom-bar sorting disturbing hidden entries, shared gesture cleanup, resize handles pulling the panel out of view, and missing pointer capture while dragging.',
        },
      },
    ],
  },
  {
    version: '0.0.9',
    date: '2026-12-07',
    add: [
      {
        k: { zh: '时间线', en: 'Timeline' },
        t: {
          zh: '新增 7 / 30 / 90 天时间线，记录打开过的入口。',
          en: 'A 7 / 30 / 90 day timeline that records which entries were opened.',
        },
      },
    ],
    imp: [
      {
        k: { zh: '设置', en: 'Settings' },
        t: {
          zh: '设置层改为原地更新，切换页签不再整窗重建。',
          en: 'The settings layer updates in place; switching tabs no longer rebuilds the whole window.',
        },
      },
      {
        k: { zh: '拖拽', en: 'Drag' },
        t: {
          zh: '缩略形态加入首次拖动引导，成功停靠后自动收起。',
          en: 'Compact forms show a first-drag hint that dismisses itself once docked.',
        },
      },
    ],
    fix: [
      {
        k: { zh: '停靠', en: 'Docking' },
        t: {
          zh: '修复标签页拖回侧栏时偶发空视图。',
          en: 'Fixed an occasional empty view when dragging a tab back into the sidebar.',
        },
      },
    ],
  },
  {
    version: '0.0.8',
    date: '2026-12-05',
    add: [
      {
        k: { zh: '形态', en: 'Forms' },
        t: {
          zh: '11 种形态全部落地：浮窗、左右栏、标签页、底栏、灵动岛、贴边、图标区、状态栏、页眉。',
          en: 'All 11 forms shipped: float, left/right pane, tab, bottom bar, island, edges, ribbon, status bar and header.',
        },
      },
      {
        k: { zh: '副本', en: 'Copies' },
        t: {
          zh: '支持多副本，每份副本独立保存形态、入口显隐与浮窗位置。',
          en: 'Multiple copies, each keeping its own form, hidden entries and float position.',
        },
      },
    ],
    imp: [
      {
        k: { zh: '入口', en: 'Entries' },
        t: {
          zh: '入口行统一为彩点 + 域色图标 + 名称 + 行尾灰字。',
          en: 'Entry rows now share one layout: colour dot, domain icon, name and a grey tail note.',
        },
      },
    ],
  },
];

export function latestRelease(): Release | null {
  return RELEASES[0] ?? null;
}

/** 这个版本有没有内置日志 */
export function hasRelease(version: string): boolean {
  return RELEASES.some((r) => r.version === version);
}
