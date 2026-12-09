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
    version: '1.0.0',
    date: '2026-12-09',
    add: [
      {
        k: { zh: '公开版', en: 'Public release' },
        t: {
          zh: 'bz home 正式免费上架：不再需要内测码，装完即用。',
          en: 'bz home is now free and public: no activation code, just install and use it.',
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
        k: { zh: '关于', en: 'About' },
        t: {
          zh: '关于、更新日志、路线图、功能建议、问题反馈与支持作者都收进设置层，原生设置页只留一个跳转。',
          en: 'About, changelog, roadmap, feature requests, bug reports and supporters all live inside the settings layer; the native settings tab is a single jump button.',
        },
      },
    ],
  },
  {
    version: '0.1.1',
    date: '2026-12-09',
    add: [
      {
        k: { zh: '关于', en: 'About' },
        t: {
          zh: '关于、更新日志、路线图、支持作者全部收进设置页，不再各自弹窗；入口列顶部那行「关于」撤掉。',
          en: 'About, changelog, roadmap and supporters now live inside Settings instead of separate dialogs; the About row at the top of the entry list is gone.',
        },
      },
      {
        k: { zh: '路线图', en: 'Roadmap' },
        t: {
          zh: '更新日志里补上路线图、功能建议与问题反馈三个视图，和 Reader 同款。',
          en: 'The changelog gains roadmap, feature requests and bug reports views, matching Reader.',
        },
      },
      {
        k: { zh: '更新', en: 'Updates' },
        t: {
          zh: '启动后后台查一次新版本，有更新在面板顶部提示；每个新版本只提醒一次，可以「忽略这一版」。',
          en: 'A background version check runs after startup; new versions show a notice above the entry list, once per version, with an ignore option.',
        },
      },
      {
        k: { zh: '日志', en: 'Notes' },
        t: {
          zh: '升级后第一次打开面板会显示本版更新日志；新装只记账，不打扰。',
          en: 'The first panel open after an upgrade shows these notes; fresh installs only record the version, without interrupting.',
        },
      },
      {
        k: { zh: '语言', en: 'Language' },
        t: {
          zh: '界面支持中文与英文，默认跟随 Obsidian 语言，也可以在设置里手动选。',
          en: 'The interface now supports Chinese and English, following Obsidian by default, with a manual switch in Settings.',
        },
      },
      {
        k: { zh: '设置', en: 'Settings' },
        t: {
          zh: 'Obsidian 原生设置页只留一个跳转按钮，点击打开入口面板自己的设置层，和 Reader 等插件一致。',
          en: 'The native Obsidian settings tab is now a single jump button that opens bz home\u2019s own settings layer, matching Reader and the other plugins.',
        },
      },
    ],
    imp: [
      {
        k: { zh: '名单', en: 'Supporters' },
        t: {
          zh: '支持者名单改为在线三源拉取并缓存，不再内置一份会过期的名单。',
          en: 'The supporter list is fetched from three sources and cached, instead of shipping a list that goes stale.',
        },
      },
      {
        k: { zh: '更新日志', en: 'Changelog' },
        t: {
          zh: '版本栏、正文与页脚重排，长日志滚动时页脚不跟着跑。',
          en: 'The version rail, body and footer were re-laid out so the footer stays put while a long log scrolls.',
        },
      },
    ],
  },
  {
    version: '0.1.0',
    date: '2026-12-08',
    add: [
      {
        k: { zh: '关于', en: 'About' },
        t: {
          zh: '入口列第一行新增「关于」，支持作者与更新日志弹窗与 bz / bz Reader 同款。',
          en: 'An About row at the top of the entry list, with supporter and changelog dialogs matching bz and bz Reader.',
        },
      },
      {
        k: { zh: '添加', en: 'Add' },
        t: {
          zh: '添加入口搜索接入 Obsidian 全部命令（与 Ctrl+P 同源），命令可直接加入入口页。',
          en: 'Entry search now covers every Obsidian command (same source as Ctrl+P), so commands can be added directly.',
        },
      },
      {
        k: { zh: '内测', en: 'Beta' },
        t: {
          zh: '内测版打开入口面板时需要先激活，激活后才注册入口与视图。',
          en: 'The beta build asks for an activation code before the panel registers its entries and views.',
        },
      },
    ],
    imp: [
      {
        k: { zh: '图标区', en: 'Ribbon' },
        t: {
          zh: 'ribbon 去掉外描边，图标、点击区和字号与 Obsidian 原生功能区一致。',
          en: 'The ribbon drops its outline; icons, hit areas and type size match Obsidian\u2019s native ribbon.',
        },
      },
      {
        k: { zh: '页眉', en: 'Header' },
        t: {
          zh: '页眉图标接入拖动停靠，可直接拖到其它落点；状态栏同步原生尺寸。',
          en: 'The header icon can be dragged to any drop target; the status bar matches native sizing.',
        },
      },
      {
        k: { zh: '设置', en: 'Settings' },
        t: {
          zh: '「添加入口」移到入口列表上方，打开就能看到，不用滚到底部。',
          en: 'Add entry moved above the entry list, visible without scrolling to the bottom.',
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
