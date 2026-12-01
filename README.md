# bz home

内容首页的**通用入口 + 可停靠外壳**。插件本身不内置任何域，只收别人给的入口；
面板只有一份，拖到哪儿就变成那儿该有的样子。

## 十种形态

| 形态 | 怎么到 | 表现 |
|---|---|---|
| 自由浮窗 | 拖到中间空白处 | 可拖动、可拉伸、位置记忆 |
| 左侧边栏 | 拖到左侧边栏 | Obsidian 原生页（ItemView leaf） |
| 右侧边栏 | 拖到右侧边栏 | 同上 |
| 标签页 | 拖到上方标签条 | 原生标签页，像一篇笔记 |
| 底部工具条 | 拖到窗口底部 | macOS Dock 式图标条 |
| 顶部灵动岛 | 拖到窗口最顶边 | 顶部胶囊，点击展开浮窗 |
| 左侧贴边 | 侧栏关着时拖到最左 6px | 悬停滑出、离开收起 |
| 右侧贴边 | 侧栏关着时拖到最右 6px | 同上 |
| 左侧图标区 | 拖到 ribbon | 变成 ribbon 图标，点击展开 |
| 状态栏 | 拖到底部状态栏 | 状态栏「入口」，点击展开 |
| 右上角图标区 | 拖到标签条右端 | 插进原生操作图标区 |

拖动入口 = 面板顶部那条横杠。拖动时逐区高亮，松手就搬家；搬家只移动同一个 DOM 节点，
不重建内容。侧栏 / 标签页是**真的** Obsidian 视图，可以用 Obsidian 原生的标签拖拽把它拖出来。

命令面板里另有 `bz home: 停靠：…` 系列，不拖也能换形态。

## 入口从哪来

**一、自动发现。** 启动时扫一遍命令表，把已装插件注册的「打开」类命令收成入口
（装了 bz 就会自动出现它的各个域入口；bz reader / bz review / bz bill 等同理）。

**二、主动注册。** 任何插件在自己的 `onload` 里调：

```js
const home = window.bzHome; // 由 bz home 提供
home.register({
  id: 'my-plugin:my-entry',
  name: '我的入口',
  icon: 'sparkles',                 // lucide 图标名
  desc: '一句话说明',
  command: 'my-plugin:open',        // 点击执行命令，或：
  // run: () => { ... }             // 直接给回调（同进程插件）
});
```

卸载时 `home.unregister('my-plugin:my-entry')` 或 `home.unregisterOwner('my-plugin')`。

**三、设置页。** 设置 → 第三方插件 → bz home 里可以关掉不想看到的入口，或点「扫描」重新发现。

## 开发

```bash
node esbuild.config.mjs once     # 构建 main.js（默认输出到 E:/Obsidian/bz/.obsidian/plugins/bz-home）
node esbuild.config.mjs           # watch
node scripts/build-css.mjs        # 聚合 src/styles.css + src/host.css → styles.css
node node_modules/typescript/bin/tsc --noEmit
```

产物目录可用 `BZ_HOME_VAULT_DIR` 覆盖。

## 已知限制

- 移动端只保留全屏面板；浮窗拖动、Dock、灵动岛、贴边这些桌面形态在窄屏下自动隐藏。
- 「右侧边栏」需要右侧栏处于展开状态才会命中；侧栏关着时拖到最右 6px 走贴边形态。
- 自动发现只认「打开」类命令（`open` / `*-open`），不会把设置、帮助、更新命令收进来。
