# Focus Buddy

一个**完全独立**的第三方 Obsidian 插件，用来验证 bz home 的 BSP v1 灵动岛协议。

它不 import bz home 的源码，只使用：

- `window['bz-home:surface']` 握手；
- `document` / `window` 的 `bz-surface:host` 事件重连；
- `hello` / `post` / `leave` 与 `act` 回调。

## 安装

把整个目录复制到 `<vault>/.obsidian/plugins/focus-buddy/`，在 Obsidian 第三方插件里启用。

第一次推卡会出现「Focus Buddy 想上岛」授权卡，点允许。

## 命令

- `Focus Buddy: 把专注卡推上灵动岛`
- `Focus Buddy: 推一张表单测试卡`
- `Focus Buddy: 测试保留 id 是否被拒绝`
- `Focus Buddy: 撤掉 Focus Buddy 的卡`

## 覆盖的协议面

- `title` / `progress` / `timer` / `rows(meta)` / `series` / `badge` / `text` / `form`
- 动作回调与表单 payload
- `timer.running:false` 暂停冻结
- 宿主热重载后重新 `hello`
- 冒用 `bz-surface` 被拒绝
- 第三方授权、单 provider 多卡、角标与队列

它是 devkit 的实战样例；不要在产品 vault 里长期启用。
