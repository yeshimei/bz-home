# Scene Gallery

一个**完全独立**的第三方 BSP v1 provider，用来把 bz home 的 SceneKit 场景逐个推上灵动岛。
它不 import bz home 源码，只通过 `window['bz-home:surface']` 握手。

## 安装

把整个 `scene-gallery/` 复制进：

```text
<vault>/.obsidian/plugins/scene-gallery/
```

在 Obsidian 的第三方插件里启用，然后从命令面板运行：

- **下一个场景** / **上一个场景**
- **选择场景…**（18 个 layout 的搜索列表）
- **收起场景画廊**

也可以从控制台直接调用：

```js
app.plugins.plugins['scene-gallery'].show('split')
```

## 用途

- 验收 16 套场景原型在真实 Obsidian 里的样子；
- 第三方接入时，直接抄 `card()` 里的 blocks / rows[].state 写法；
- 改 `src/surface/scene-kit.ts` 或 `view.ts` 后做视觉回归。

`queue` 场景会一次推三张卡（queue + focus + rail），用来看「任务群岛」的多卡列表；
其他场景一次只推一张。
