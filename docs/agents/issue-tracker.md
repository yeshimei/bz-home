# Issue tracker：本仓本地 Markdown

规格与工单都是仓库里的 Markdown，放在 `.scratch/`（已 gitignore，不进公开仓）。

## 约定

- 一个功能一个目录：`.scratch/<feature-slug>/`
- 规格：`.scratch/<feature-slug>/spec.md`
- 工单：`.scratch/<feature-slug>/issues/<NN>-<slug>.md`，从 `01` 起，一单一文件，不用合并文件
- 状态写在文件靠上的 `Status:` 行：`ready-for-agent` / `in-progress` / `done` / `rejected`
- 讨论追加在文件末尾 `## Comments`

## 当 skill 说「发布到 issue tracker」

在 `.scratch/<feature-slug>/` 下新建文件，目录不存在就建。

## 当 skill 说「取回对应工单」

直接读那个路径，用户通常给路径或编号。

## 和既有 docs/ 的关系

`docs/plan-*.md` / `docs/review-*.md` / `docs/verify-*.md` 是大轮次的历史产物，只读；新功能一律落 `.scratch/`，不再往 `docs/` 加。