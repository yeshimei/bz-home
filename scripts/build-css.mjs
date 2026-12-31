// 样式聚合：core 基座 + 首页 + 宿主形态适配 → 根 styles.css（Obsidian 只加载这一个）
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const OUT_DIR = process.env.BZ_HOME_VAULT_DIR || "D:/ob/bz home/.obsidian/plugins/bz-home";

const SOURCES = [
  "src/styles.css",
  "src/panel-add.css",
  "src/host.css",
  "src/surface/island.css",
  "src/surface/island-reader.css",
  "src/workbench/workbench.css",
  "src/workbench/widgets-reader.css",
  "src/workbench/widgets-review.css",
  "src/workbench/widgets-bill.css",
  "src/workbench/widgets-sync.css",
  "src/workbench/widgets-home.css",
  "src/workbench/widgets-bz.css",
  "src/noscroll.css",
];

const HEADER = [
  "/* ============================================================",
  " * bz home — 样式聚合产物",
  " * 本文件是构建聚合产物，请勿手改：",
  " *   src/styles.css 与 src/host.css 按脚本内 SOURCES 顺序合并",
  " * 重新生成：node scripts/build-css.mjs",
  " * ============================================================ */",
  "",
].join("\n");

const parts = [HEADER];
for (const rel of SOURCES) {
  const file = path.join(ROOT, rel);
  if (!fs.existsSync(file)) continue;
  parts.push(`\n/* ---------- ${rel} ---------- */\n`, fs.readFileSync(file, "utf8"));
}
fs.mkdirSync(OUT_DIR, { recursive: true });
fs.writeFileSync(path.join(ROOT, "styles.css"), `${parts.join("").trimEnd()}\n`);
fs.copyFileSync(path.join(ROOT, "styles.css"), path.join(OUT_DIR, "styles.css"));
console.log(`[bz-home:css] styles.css -> ${OUT_DIR}`);
