/**
 * 内置更新日志：中文是基准，英文逐条并排。
 *
 * 在线数据（bz 主仓的 bzr-data.json）里的 changelog 属于 bz Reader，
 * Home 的版本记录跟着自己的发版节奏走，所以留在包体里；两者都只做
 * 「新增 / 改进 / 修复」三段，与 Reader 的版式一致。
 *
 * 0.1.0 是首个公开版本，只写「新增」：介绍插件从诞生起就有的重要功能，
 * 不列优化与修复。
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
    version: '0.3.2',
    date: '2027-01-01',
    imp: [
      {
        k: { zh: '方案墙', en: 'Layout gallery' },
        t: {
          zh: '工作台方案改用图标徽章卡，显示专属图标、主题色、说明、领域标签与组件数量，桌面三列、移动端单列。',
          en: 'Workbench layouts now use icon badge cards showing a dedicated icon, theme color, description, domain tags and widget count, in three columns on desktop and one on mobile.',
        },
      },
      {
        k: { zh: '浮窗编排', en: 'Float order' },
        t: {
          zh: '浮窗的页面顺序按设置排列，栏位不够时从最后一栏收起，两栏比例跟着左右栏走。',
          en: 'The page order of the float follows your settings, columns collapse from the last one when space runs short, and the two-column split follows the left column.',
        },
      },
      {
        k: { zh: '直接可用', en: 'Ready to use' },
        t: {
          zh: '移除内测码激活面板，安装后直接使用全部功能。',
          en: 'The beta-code activation panel is removed; every feature is available right after installation.',
        },
      },
    ],
    fix: [
      {
        k: { zh: '图标与副本', en: 'Icons and copies' },
        t: {
          zh: '功能区的图标只打开本副本的入口窗，不再串到主面板；Esc 只关当前副本。',
          en: 'Ribbon icons only open the entry window of their own copy instead of jumping to the main panel, and Esc closes only the current copy.',
        },
      },
    ],
  },
  {
    version: '0.3.1',
    date: '2026-12-30',
    add: [
      {
        k: { zh: '深度联动', en: 'Deep integration' },
        t: {
          zh: '工作台卡片接入五个插件的统一接口，阅读、复习、记账、首页与 bz 卡片都能读取真实数据并直接操作。',
          en: "Workbench cards now use the five plugins' unified interfaces, so reading, review, bookkeeping, home and bz cards read real data and act on it directly.",
        },
      },
      {
        k: { zh: '设置重做', en: 'Settings redesign' },
        t: {
          zh: '设置面板改为纸感单列布局，左侧无底色导航，右侧按卡片展示并标注真实设置项数量。',
          en: 'Settings have a paper-like single-column layout, with borderless navigation on the left and cards on the right showing the real number of settings.',
        },
      },
      {
        k: { zh: '更新提示条', en: 'Update banner' },
        t: {
          zh: '有新版本时在主界面头行下方显示提示条，可以直接去市场下载、去 GitHub 下载或忽略这一版。',
          en: 'When a new version is available, a banner appears below the header with options to download from the marketplace, download from GitHub or skip this release.',
        },
      },
    ],
    imp: [
      {
        k: { zh: '桌面浮窗', en: 'Desktop float' },
        t: {
          zh: '撤销顶部三页标签，按窗口宽度逐级并排入口、时间线与工作台，尽量早显示、晚隐藏。',
          en: 'The top three-page tabs are gone; Entries, Timeline and Workbench sit side by side as width allows, showing as early and hiding as late as possible.',
        },
      },
      {
        k: { zh: '移动端工作台', en: 'Mobile workbench' },
        t: {
          zh: '修复面板重建后工作台空白，手机宽度下所有卡片也能正常加载与展示。',
          en: 'Fixed a blank workbench after the panel is rebuilt, so every card loads and displays at phone width.',
        },
      },
      {
        k: { zh: '记一笔分类', en: 'Quick-add categories' },
        t: {
          zh: '工作台记一笔改用 bz bill 的真实分类，常用分类按本月支出自动排序。',
          en: "Quick add on the workbench now uses bz bill's real categories, with frequent categories sorted by this month's spending.",
        },
      },
      {
        k: { zh: '卡片布局', en: 'Card layout' },
        t: {
          zh: '修复多张卡片数据溢出与按钮挤压，闪卡快测题目和评分按钮各归其位，首页概览与预算等卡片排版更稳。',
          en: 'Fixed overflowing data and squeezed buttons across several cards; the quiz prompt and rating buttons now sit in place, and the home overview and budget cards lay out more reliably.',
        },
      },
      {
        k: { zh: '编辑态控件', en: 'Edit-only controls' },
        t: {
          zh: '卡片拖动手柄、菜单与缩放手柄只在编辑态出现，普通浏览更干净。',
          en: 'Drag handles, menus and resize handles appear only while editing, leaving normal browsing cleaner.',
        },
      },
      {
        k: { zh: '书架与继续阅读', en: 'Shelf and continue reading' },
        t: {
          zh: '卡片显示真实书封，去掉章节箭头并让标题贴左对齐。',
          en: 'Cards show real book covers, the chapter arrow is removed and titles align left.',
        },
      },
      {
        k: { zh: '内测激活', en: 'Beta activation' },
        t: {
          zh: '输入正确内测码后浮窗直接留在屏幕上，不再需要重新打开。',
          en: 'After entering a valid beta code, the floating window stays on screen without needing to reopen it.',
        },
      },
      {
        k: { zh: '切换方案', en: 'Switching layouts' },
        t: {
          zh: '应用默认布局覆盖当前布局前会先二次确认，避免误覆盖。',
          en: 'Applying the default layout now asks for confirmation before replacing the current layout, preventing accidental overwrites.',
        },
      },
    ],
  },
  {
    version: '0.3.0',
    date: '2026-12-28',
    add: [
      {
        k: { zh: '工作台', en: 'Workbench' },
        t: {
          zh: '副本新增第三页工作台，52 个小组件把读书、复习、记账、首页与 BZ 工具收进一页。',
          en: 'A copy gains a third Workbench page where 52 widgets bring reading, review, bookkeeping, home and bz tools onto one board.',
        },
      },
      {
        k: { zh: '三页切换', en: 'Three pages' },
        t: {
          zh: '入口、时间线、工作台三页共存，副本可隐藏不需要的页并记住顺序。',
          en: 'Entries, Timeline and Workbench live side by side; a copy can hide the pages it does not need and remembers their order.',
        },
      },
      {
        k: { zh: '组件库', en: 'Widget library' },
        t: {
          zh: '按五个域浏览与搜索 52 个组件，添加、拖拽排序、调整大小、隐藏或移除都在工作台里完成。',
          en: 'Browse and search 52 widgets across five domains; add, drag to reorder, resize, hide or remove right on the Workbench.',
        },
      },
      {
        k: { zh: '组件设置', en: 'Per-card settings' },
        t: {
          zh: '每张卡片可单独调参数，如排序方式、范围、天数、显示数量与是否显示秒。',
          en: 'Each card has its own settings, such as sort order, range, days, item count and whether to show seconds.',
        },
      },
      {
        k: { zh: '默认布局', en: 'Layout presets' },
        t: {
          zh: '内置 9 套方案，首次进入先挑一套；套用默认布局前会再确认一次。',
          en: 'Nine built-in presets greet you on first open; applying the default layout asks for confirmation first.',
        },
      },
      {
        k: { zh: '实时联动', en: 'Live linkage' },
        t: {
          zh: '番茄钟与 bz 共用同一计时器，待办与速记写进 bz 备忘录，听书进度和闪卡评级直接读写原插件。',
          en: 'Pomodoro shares one timer with bz, to-dos and notes go into bz memos, and listening progress and flashcard ratings read and write the source plugins.',
        },
      },
      {
        k: { zh: '空态与引导', en: 'Empty states and guides' },
        t: {
          zh: '插件未安装、未启用、数据为空或搜索无结果时都有对应提示与直达按钮。',
          en: 'Missing or disabled plugins, empty data and empty search results each get a clear message and a direct action button.',
        },
      },
      {
        k: { zh: '全量入口', en: 'All bz entries' },
        t: {
          zh: 'bz 的 16 个主功能常驻入口列表，未安装时占位显示，点开即可安装或启用。',
          en: 'All 16 main bz features stay in the entry list; when missing, they show a placeholder that opens install or enable in one click.',
        },
      },
      {
        k: { zh: '页面编排', en: 'Page arrangement' },
        t: {
          zh: '设置层新增工作台页签，可按 11 种形态可视化编排入口、时间线与工作台的页序与显隐。',
          en: 'The settings layer adds a Workbench tab with a visual arrangement of the three pages across all 11 forms, including order and visibility.',
        },
      },
      ],
    fix: [
      {
        k: { zh: '幽灵入口', en: 'Phantom entries' },
        t: {
          zh: '第三方插件不再仅凭命令名带 open 就自动进入入口列表。',
          en: 'Third-party plugins no longer enter the entry list just because a command name contains open.',
        },
      },
    ],
  },
  {
    version: '0.2.1',
    date: '2026-12-14',
    add: [
      {
        k: { zh: '岛上阅读皮肤', en: 'Island reading skin' },
        t: {
          zh: 'bz reader 的卡片上岛换成专属皮肤，阅读、今日、本周、群岛、听书、预生成、扫描、读完、选词、金句、久读、今晚 12 组场景各有收起胶囊与展开卡。',
          en: 'bz reader cards get their own island skin: reading, today, week, books, listening, pre-generate, scan, finished, selection, quote, long read and tonight — 12 scenes, each with a capsule and an expanded card.',
        },
      },
      {
        k: { zh: '书封与尾巴', en: 'Covers and tails' },
        t: {
          zh: '卡片能带书封，群岛与今晚每行带小封面；收起胶囊右侧按状态显示百分比、圆环、细条、圆点、对勾、箭头或感叹号。',
          en: 'Cards can carry a book cover, and every row in books and tonight shows a thumbnail; the capsule tail shows a percentage, ring, bar, dots, check, arrow or exclamation as the case fits.',
        },
      },
      {
        k: { zh: '时间线日晷', en: 'Timeline sundial' },
        t: {
          zh: '时间线顶部换成 24 小时刻度带，当天的动静按时间落点，日头写件数与首末时刻。',
          en: 'The timeline head is now a 24-hour band: today’s activity lands at its time, and the day head shows the count with first and last times.',
        },
      },
      {
        k: { zh: '横杠渐显', en: 'Fading grip' },
        t: {
          zh: '浮窗横杠默认收起，指针靠近才淡入，悬停时居中放大。',
          en: 'The float grip stays hidden until the pointer comes near; hovering centres and enlarges it.',
        },
      },
    ],
    imp: [
      {
        k: { zh: '设置收尾', en: 'Settings footer' },
        t: {
          zh: '设置层去掉右下「完成」，改由右上关闭与 Esc 收起。',
          en: 'The settings layer drops the Done button; close it from the top-right × or Esc.',
        },
      },
      {
        k: { zh: '入口排序', en: 'Shared entry order' },
        t: {
          zh: '面板与设置页共用一套入口排序，位置不再对不上。',
          en: 'The panel and settings share one entry order, so positions no longer disagree.',
        },
      },
    ],
    fix: [
      {
        k: { zh: '遮罩关闭', en: 'Mask click' },
        t: {
          zh: '弹层点遮罩即可关闭，拖动后松手不再误关。',
          en: 'Clicking the mask closes overlays; releasing a drag on it no longer closes them by mistake.',
        },
      },
      {
        k: { zh: '浮窗位置', en: 'Float position' },
        t: {
          zh: '重开浮窗回到上次的位置，不再被夹到最左边。',
          en: 'Reopening the float returns to its last position instead of snapping to the far left.',
        },
      },
      {
        k: { zh: '失效误标', en: 'False invalid flag' },
        t: {
          zh: '自动发现的 bz 入口不再被判成「失效」，装了插件就能正常打开。',
          en: 'Auto-discovered bz entries are no longer flagged invalid; they open normally once the plugin is installed.',
        },
      },
      {
        k: { zh: '岛内按钮', en: 'Island buttons' },
        t: {
          zh: '灵动岛卡片上的小部件按钮不再被原生皮肤压住，浅色卡片上也能看清。',
          en: 'Widget buttons on island cards are no longer covered by the native skin and stay legible on light cards.',
        },
      },
    ],
  },
  {
    version: '0.2.0',
    date: '2026-12-13',
    add: [
      {
        k: { zh: '副本菜单', en: 'Copies menu' },
        t: {
          zh: '设置页的每份副本都有「⋯」菜单，重命名、复制、复位浮窗、导出与删除都在一处。',
          en: 'Every copy in settings has a ⋯ menu: rename, duplicate, reset float, export and delete in one place.',
        },
      },
      {
        k: { zh: '副本设置', en: 'Copy settings' },
        t: {
          zh: '形态、图标、颜色、宽高与两栏比例按副本单独调，只影响这一份。',
          en: 'Form, icon, colour, width and height, and the split ratio are set per copy and only affect that copy.',
        },
      },
      {
        k: { zh: '布局导入导出', en: 'Layout import/export' },
        t: {
          zh: '副本布局可导出成 JSON，导入时同名更新、其余新增。',
          en: 'Copy layouts export to JSON; importing updates same-name copies and adds the rest.',
        },
      },
      {
        k: { zh: '入口编辑', en: 'Entry editing' },
        t: {
          zh: '设置页的自定义入口右键即可改名、换图标与颜色，删除前先确认。',
          en: 'Right-click a custom entry in settings to rename it, change its icon and colour; deleting asks first.',
        },
      },
      {
        k: { zh: '图标链接', en: 'Icon links' },
        t: {
          zh: '缩略形态的图标可右键改链接，首页浮窗、bz 功能或其他目标都能指。',
          en: 'Compact icons can link to the home panel, a bz feature or any other target from the right-click menu.',
        },
      },
      {
        k: { zh: '图标固定', en: 'Pin' },
        t: {
          zh: '右键打开「固定」后，这枚图标不再响应拖拽，留在当前图标区。',
          en: 'Turn on Pin and the icon stops responding to dragging, staying in its icon area.',
        },
      },
      {
        k: { zh: '失效标记', en: 'Unavailable mark' },
        t: {
          zh: '目标插件卸载或文件删除后，入口行尾直接标「失效」。',
          en: 'Entries whose plugin or file is gone now show Unavailable at the end of the row.',
        },
      },
    ],
    imp: [
      {
        k: { zh: '副本行', en: 'Copy rows' },
        t: {
          zh: '列表显示「使用中」与最近打开时间，双击名字即可重命名。',
          en: 'The list shows In use and the last-opened time; double-click a name to rename it.',
        },
      },
      {
        k: { zh: '图标选择', en: 'Icon picker' },
        t: {
          zh: '改名、换图标与改链接时可搜索 Obsidian 全部图标。',
          en: 'Search all Obsidian icons when renaming, changing icons or editing a link.',
        },
      },
    ],
    fix: [
      {
        k: { zh: '首页接替', en: 'Home takeover' },
        t: {
          zh: 'bz 内容首页被 bz home 接替后可以再次打开，不用重启。',
          en: 'After bz home takes over the bz content home, it can be opened again without a restart.',
        },
      },
    ],
  },
  {
    version: '0.1.0',
    date: '2026-12-11',
    add: [
      {
        k: { zh: '定位', en: 'What it is' },
        t: {
          zh: 'bz home 是一个可停靠的「入口清单」，不渲染任何插件的内容，只负责把入口收在一页、按你的习惯停靠。',
          en: 'bz home is a dockable entry list: it renders no plugin content of its own, it just collects entries on one page and docks the way you want.',
        },
      },
      {
        k: { zh: '形态', en: 'Forms' },
        t: {
          zh: '一份入口面板可以停在浮窗、左右栏、标签页、底栏、灵动岛、左右贴边、图标区、状态栏与页眉，共 11 种形态；拖动横杠或缩略入口即可换形，同一份面板只搬不重建，滚动位置不丢。',
          en: 'One entry panel can dock as a float window, left/right pane, tab, bottom bar, island, edge strip, ribbon, status bar or header — 11 forms in all; drag the grip or a compact host to switch, and the same DOM moves so scroll position survives.',
        },
      },
      {
        k: { zh: '入口', en: 'Entries' },
        t: {
          zh: '笔记、文件、图片、视频、链接、脚本与全部 Obsidian 命令都能收进一页；文件按类型交给 Reader、预览或系统打开，库内脚本运行前确认。',
          en: 'Notes, files, images, videos, links, scripts and every command can live on one page; files open in Reader, the preview or the system by type, and vault scripts ask before running.',
        },
      },
      {
        k: { zh: '配套', en: 'Companions' },
        t: {
          zh: '内置读书、复习、记账三条配套入口，未安装时可从入口一键安装，GitHub 主通道、码云备用。',
          en: 'Built-in entries for Reader, Review and Bill; a missing companion installs from the entry in one click, GitHub first with the Gitee mirror as fallback.',
        },
      },
      {
        k: { zh: '副本', en: 'Copies' },
        t: {
          zh: '支持多份副本，每份独立保存形态、浮窗位置与尺寸、入口显隐；一份停侧栏、一份当浮窗，互不干扰。',
          en: 'Multiple copies, each keeping its own form, float position and size, and hidden entries; one in the sidebar and one floating never interfere.',
        },
      },
      {
        k: { zh: '灵动岛', en: 'Island' },
        t: {
          zh: '灵动岛既是入口，也是最小的状态面板；空闲时展开「今天」，三个域卡给出今天的打开次数与最近一次动作。',
          en: 'The island is both an entry and the smallest status surface; at rest it opens Today, with three domain cards showing today’s opens and the most recent action.',
        },
      },
      {
        k: { zh: '协议', en: 'Protocol' },
        t: {
          zh: '内置 BSP v1，任何插件都能向灵动岛推状态卡；授权闸、16 KiB / 3 卡 / 每秒 2 条的限流、动作超时与熔断都在宿主侧完成。',
          en: 'BSP v1 is built in, so any plugin can push status cards to the island; the trust prompt, 16 KiB / 3 cards / 2 per second limits, action timeout and circuit breaker all live on the host.',
        },
      },
      {
        k: { zh: '上岛设置', en: 'Island settings' },
        t: {
          zh: '插件在握手时声明自己的设置项，由灵动岛统一渲染；开关与分段两种控件，改动回调给插件自己持久化，第三方接入不用改宿主一行代码。',
          en: 'Plugins declare their own settings during the handshake and the island renders them; switches and segmented controls both write back to the plugin, which persists its own values.',
        },
      },
      {
        k: { zh: '时间线', en: 'Timeline' },
        t: {
          zh: '只读记录最近打开或运行过的入口，7 / 30 / 90 天三档，可导出 JSON，不复制笔记正文。',
          en: 'A read-only record of entries you opened or ran, in 7 / 30 / 90 day ranges, exportable as JSON, never copying note bodies.',
        },
      },
      {
        k: { zh: '设置', en: 'Settings' },
        t: {
          zh: '常规、入口、时间线三页纸感设置层；Obsidian 原生设置页只保留一个「打开 bz home 设置」按钮。',
          en: 'A paper-styled settings layer with General, Entries and Timeline; the native settings tab keeps a single “Open bz home settings” button.',
        },
      },
      {
        k: { zh: '语言', en: 'Language' },
        t: {
          zh: '界面支持中文与英文，默认跟随 Obsidian 语言，也可以在设置里手动切换。',
          en: 'English and Chinese interface, following Obsidian by default and switchable in Settings.',
        },
      },
      {
        k: { zh: '手势', en: 'Gestures' },
        t: {
          zh: '页眉图标、状态栏与底栏长按即可拖动排序，单击仍是打开；浮窗双下角缩放并限制在视口内；周历可按天筛选。',
          en: 'Long-press to reorder in the header, status bar and bottom bar while a click still opens; float corners resize within the viewport; the week strip filters by day.',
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
