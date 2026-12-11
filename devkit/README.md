# BSP Devkit

给第三方插件的最小接入材料。协议正文在 [`../docs/bsp-v1.md`](../docs/bsp-v1.md)。

## 1. 最小 provider

`example-provider/` 是一个可直接运行的 Obsidian 插件：

1. 把整个目录复制到 `<vault>/.obsidian/plugins/bsp-example/`；
2. 回到 Obsidian → 设置 → 第三方插件 → 刷新 → 启用 **BSP Example Provider**；
3. 第一次推卡时，灵动岛会弹「BSP Example 想上岛」——点允许；
4. 命令面板运行 **BSP Example Provider: Push a demo card**。

它演示了：

- `hello` 握手 + `act` 动作处理器；
- 推一张 `live` 卡（title / progress / timer / rows / text）；
- 动作 `+1` / `清零` 走回调，结果以岛内联提示显示；
- 插件卸载时 `leave` 收卡；
- 宿主重启后监听 `bz-surface:host` 自动重连。

## 2. 独立第三方实战：Focus Buddy

`focus-buddy/` 是一套不依赖 bz home 源码的完整第三方插件：

1. 复制到 `<vault>/.obsidian/plugins/focus-buddy/`；
2. 启用后第一次推卡会出现授权卡；
3. 命令面板有「把专注卡推上灵动岛」「推一张表单测试卡」「测试保留 id 是否被拒绝」。

它额外覆盖了：

- `rows[].meta` 右列、`series`、`badge`、`form` 与 payload 回传；
- `timer.running:false` 暂停后不走秒；
- 宿主热重载后通过 `document` / `window` 双通道重新 `hello`；
- 冒用 `bz-surface` 会被宿主拒绝握手。

## 3. 场景画廊：Scene Gallery

`scene-gallery/` 是第三个独立 provider，专门把 SceneKit 的 18 个 layout 逐个推上岛：

1. 复制到 `<vault>/.obsidian/plugins/scene-gallery/`；
2. 启用后从命令面板运行「选择场景…」或「下一个场景」；
3. 控制台也可以 `app.plugins.plugins['scene-gallery'].show('split')`。

它演示了：

- `split / rail / pulse / capture / voice / agenda / review / agent / publish / alert / queue / minimal` 的真实 blocks 组合；
- `rows[].state` 的 `done / active / idle / warn` 怎么驱动步骤、文件和冲突的视觉；
- `queue` 一次推三张卡，验证「主岛 + 队列」；
- `alert` 用 `importance: 940` 才会主动展开，普通提示不会抢镜。

## 4. 本地调试台

直接双击 `debug.html`，或：

```bash
python -m http.server 8788 --directory devkit
# 打开 http://127.0.0.1:8788/debug.html
```

它是一个纯前端的模拟宿主：改 JSON、点推送，能看收口后的卡、块降级、动作回执和信封日志。
不连接真实 Obsidian，适合调 UI 文案与字段结构。

## 5. 接入清单

- [ ] provider id 合法且不是保留 id（`bz-reader` / `bz-review` / `bz-bill` / `bz-home` / `bz-surface`）
- [ ] `hello` 带了 `version` / `scopes` / `icon`
- [ ] 卡有稳定 `key`、`status`、`since`
- [ ] live 卡有 20–30 秒心跳，或 `ttl: 0` + 明确 `leave`
- [ ] 单卡 < 16 KiB，块 ≤ 12，动作 ≤ 4
- [ ] 动作 6 秒内返回，异常不要连续 3 次
- [ ] 卡里没有激活码、token、私钥、用户隐私原文
- [ ] 卸载 / 关书 / 停任务时 `leave` 或推 `done`

## 6. 常见问题

**Q：`window['bz-home:surface']` 是 undefined？**
A：bz home 没装、没启用，或比你的插件晚加载。监听 `bz-surface:host` 即可补上。

**Q：卡推了但不显示？**
A：设置 → 灵动岛 → 上岛的状态卡，看这个 provider 是「待授权」「已熔断」还是「在线」。待授权要点允许；熔断等 5 分钟。

**Q：动作没反应？**
A：`hello` 时传了 `act` 吗？6 秒内返回了吗？连续异常会熔断。

**Q：中文长度怎么算？**
A：限额按 UTF-8 字节，中文一字 3 字节。`caps.maxCardBytes` 是 16384。

**Q：能读 vault / 执行命令吗？**
A：协议本身不能。`effect: { kind: 'command', command }` 可以让宿主执行一个 Obsidian 命令，但这是显式能力，宿主可能拒绝。读文件、写笔记都在你自己的插件里做。
