# bz home

A dockable home panel for your vault. It renders no domain content of its own: it collects
entries from notes, files, commands and companion plugins, and lets one panel dock wherever
you want it.

bz home is free and open source (MIT). Interface languages: **English / 中文**.

## What it does

- **One page for everything you open often.** Notes, files, images, videos, audio, links,
  scripts and every Obsidian command can become an entry.
- **11 dockable forms.** Float window, left pane, right pane, tab, bottom bar, Dynamic
  Island, left/right edge strip, ribbon, status bar, header icon. Drag the panel by its grip;
  the drop target decides the form. The same DOM moves, so scroll position and state survive.
- **Multiple copies.** Each copy keeps its own form, float position/size and hidden entries.
  Put one in the sidebar and keep another as a floating window.
- **Timeline.** A read-only timeline of what you opened or ran recently, with 7/30/90-day
  ranges and JSON export. It never copies note bodies.
- **Companion entries.** Built-in entries for
  [bz reader](https://github.com/yeshimei/bz-reader),
  [bz review](https://github.com/yeshimei/bz-review) and
  [bz bill](https://github.com/yeshimei/bz-bill). If a companion is missing, the entry can
  install it after an explicit click (GitHub first, Gitee mirror as fallback).
- **Own settings layer.** General, Entries, Timeline and About pages, styled to match the
  other bz plugins. The native Obsidian settings tab is a single “Open bz home settings”
  button.
- **About / changelog / roadmap / feedback / supporters.** Version checks, release notes,
  roadmap, feature requests, bug reports and the supporter list all live in the settings
  layer. Update checks run at most once every 24 hours; a new version shows a dismissible
  bar above the entry list.

## Dynamic Island and BSP v1

The Dynamic Island doubles as a small **surface host**: any plugin can put a status card on it
through **BSP v1** (Bz Surface Protocol). The island is the first surface; the protocol also
reserves `panel` and `statusbar` for future hosts.

- **One card model, many scene bodies.** Nine block types (`title`, `progress`, `timer`, `rows`,
  `controls`, `form`, `series`, `badge`, `text`), four statuses (`live`, `due`, `done`,
  `ambient`) and 18 scene templates (`reader`, `focus`, `split`, `metric`, `list`, `form`,
  `rail`, `pulse`, `capture`, `voice`, `agenda`, `review`, `agent`, `publish`, `alert`,
  `queue`, `minimal` and `auto`). Unknown blocks degrade to text instead of breaking the card.
- **Third-party trust layer.** Provider allow-list, 16 KiB / 3 cards / 2 msg/s limits,
  action timeout and a 5-minute circuit breaker. The first card from a new provider asks for
  permission on the island itself.
- **Late-load safe.** The host exposes `window['bz-home:surface']` and announces
  `bz-surface:host`; providers reconnect even if they load before or after bz home.
- **Built-in bridge.** bz Reader publishes live reading progress, session time and actions
  (pause / resume / bookmark / focus) without polling the plugin's internals.

Protocol: [`docs/bsp-v1.md`](docs/bsp-v1.md) · minimal provider and local debug page:
[`devkit/`](devkit/README.md) · consistency tests: `npm run test:bsp`.

## Install

### Community plugins

Once accepted into the Obsidian community plugin directory: **Settings → Community plugins
→ Browse → search “bz home” → Install → Enable**.

### Manual

1. Download `main.js`, `manifest.json` and `styles.css` from the latest GitHub release.
2. Put them in `<vault>/.obsidian/plugins/bz-home/`.
3. Reload Obsidian and enable **bz home** in **Settings → Community plugins**.

## Use

- Run **bz home: Open entry panel** from the command palette, or use any of the
  `bz home: Dock …` commands.
- Drag the horizontal grip at the top of the panel to another form. The native tab header,
  the bottom bar grip, the island, edge strips, ribbon icon, status bar item and header icon
  can also be dragged.
- Click **+** above the entry list to add a note, file, link, command or local script.
- Click the gear to open the settings layer.

## Privacy and network access

bz home has **no telemetry, no analytics and no ads**. Nothing about your vault is uploaded.

It makes read-only HTTPS requests to:

- `raw.githubusercontent.com` / `gitee.com` — bz data (`bzr-data.json`): roadmap, feature
  requests and bug reports.
- GitHub / Gitee APIs and release assets — update checks, and companion plugin installation
  when you explicitly click install.
- The supporter list endpoints in `src/data/patrons.ts`.

All responses are cached locally. Offline use falls back to built-in data.

Local script entries execute a `.js` file **inside your vault**, only after a confirmation
dialog. The script runs with desktop Node access, so only add scripts you trust. You can
require confirmation every time in **Settings → General**.

## Compatibility

- Obsidian 1.4.0 or newer.
- Desktop and mobile. The compact desktop forms (bottom bar, island, edge strips, ribbon,
  status bar, header) are hidden on mobile because those native hosts do not exist there.
- Local script entries are desktop-only and show a notice on mobile.

## Development

```bash
node esbuild.config.mjs once     # build main.js
node esbuild.config.mjs          # watch
node scripts/build-css.mjs       # bundle src/styles.css + src/host.css → styles.css
node node_modules/typescript/bin/tsc --noEmit
node scripts/check-i18n.mjs
npm run security
```

The build output defaults to `D:/ob/bz home/.obsidian/plugins/bz-home`; override with
`BZ_HOME_VAULT_DIR`. For a release build that writes `main.js` and `styles.css` into the
repository root:

```bash
BZ_HOME_VAULT_DIR="$PWD" node esbuild.config.mjs production
```

## 中文简介

bz home 是一个可停靠的入口面板：它自己不渲染任何域内容，只把笔记、文件、命令和配套插件
收进一页。面板可以停在浮窗、左右栏、标签页、底栏、灵动岛、贴边、图标区、状态栏、页眉等
11 种形态；支持多份副本，每份独立保存形态、位置与入口显隐。

设置、关于、更新日志、路线图、功能建议、问题反馈与支持作者都在面板自己的纸感设置层里，
不跳原生设置页。界面支持中文与英文，默认跟随 Obsidian 语言。

插件免费、开源、无遥测；只读取公开的 bz 数据与 Release 信息。脚本入口只执行库内 `.js`，
执行前会确认。移动端支持浮窗 / 侧栏 / 标签页，桌面缩略形态在移动端自动隐藏。

## License

MIT. See [LICENSE](LICENSE).
