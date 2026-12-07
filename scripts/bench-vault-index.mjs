/**
 * VaultIndex 合成数据基准（10k / 20k）。
 *
 * 测量项：
 *   - 首次 build() 构建耗时；重复 build() 应 O(1)（仅返回条目数）。
 *   - 单次 search()：预热后 30 轮 × 6 条查询，给 P50 / P95。
 *   - 连续 10 次输入：模拟逐字输入的 10 次搜索总耗时，
 *     对照预算 10 × debounce(150ms) + 200ms = 1700ms。
 *
 * 运行：node scripts/bench-vault-index.mjs
 * 实现：esbuild 把 src/vault-index.ts 临时打包到 .scratch/（已 gitignore），
 *       再在 Node 里 import；不依赖 Obsidian 运行时。
 */
import { build } from 'esbuild';
import { mkdirSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';
import os from 'node:os';
import { performance } from 'node:perf_hooks';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const scratch = path.join(root, '.scratch');
mkdirSync(scratch, { recursive: true });
const outfile = path.join(scratch, 'vault-index.mjs');

await build({
  entryPoints: [path.join(root, 'src', 'vault-index.ts')],
  bundle: true,
  format: 'esm',
  platform: 'node',
  outfile,
  logLevel: 'warning',
});

const { VaultIndex } = await import(pathToFileURL(outfile).href);

// ---------- 合成数据 ----------

const DIRS = [
  ['读书'],
  ['读书', '文学', '古典'],
  ['读书', '现代散文'],
  ['项目', 'bz-home'],
  ['项目', 'bz-review'],
  ['项目', 'bz-reader'],
  ['日记', '2026', '12'],
  ['素材', '视频'],
  ['素材', '图片'],
  ['会议', '2026'],
  ['教程', 'Obsidian', '插件'],
  ['归档', '2025'],
];
const CN_WORDS = ['读书笔记', '复盘纪要', '方案草稿', '截图备份', '素材合集', '索引清单', '会议记录', '教程笔记', '项目周报', '随想摘录'];
const EN_WORDS = ['report', 'meeting', 'design', 'notes', 'backup'];
const EXTS = ['md', 'mp4', 'png', 'pdf', 'js', 'jpg', 'webp', 'mp3'];

function makeFiles(count) {
  const files = [];
  for (let i = 0; i < count; i++) {
    const dir = DIRS[i % DIRS.length].join('/');
    const useEn = i % 7 === 0;
    const word = useEn ? EN_WORDS[i % EN_WORDS.length] : CN_WORDS[i % CN_WORDS.length];
    const ext = EXTS[i % EXTS.length];
    const name = `${word}-${String(i).padStart(5, '0')}`;
    files.push({ path: `${dir}/${name}.${ext}`, stat: { mtime: 1700000000000 + i } });
  }
  return files;
}

// 前缀 / 名称包含 / 路径包含 三类查询混合
const QUERIES = ['读书', '笔记', '项目', '截图', 'report', '纪要'];
// 模拟连续输入：逐字增长 + 中途切换关键词
const TYPE_SEQ = ['复', '复盘', '复盘纪', '复盘纪要', '笔记', '读书', '项目', '素材', 'report', 'backup'];

// ---------- 测量工具 ----------

function percentile(sorted, p) {
  if (!sorted.length) return 0;
  const idx = Math.ceil((p / 100) * sorted.length) - 1;
  return sorted[Math.max(0, Math.min(sorted.length - 1, idx))];
}

const DEBOUNCE_MS = 150;
const BUDGET = {
  build: { 10000: 600, 20000: 1200 },
  p95: { 10000: 30, 20000: 60 },
  typing: 10 * DEBOUNCE_MS + 200,
};

function bench(count) {
  const files = makeFiles(count);
  const source = { getFiles: () => files };

  // 首次构建
  const t0 = performance.now();
  const idx = new VaultIndex(source);
  const built = idx.build();
  const buildMs = performance.now() - t0;

  // 重复构建：未置脏应 O(1)
  const t1 = performance.now();
  idx.build();
  const repeatBuildMs = performance.now() - t1;

  // 自检：空查询返回空数组；limit 真实截断
  const emptyHits = idx.search('', 50);
  const limited = idx.search('笔记', 20);
  const allHits = idx.search('笔记', Number.MAX_SAFE_INTEGER);

  // 预热（不计入样本）
  for (let k = 0; k < 5; k++) {
    for (const q of QUERIES) idx.search(q, 50);
  }

  // 单次搜索样本
  const samples = [];
  const ROUNDS = 30;
  for (let r = 0; r < ROUNDS; r++) {
    for (const q of QUERIES) {
      const s = performance.now();
      idx.search(q, 50);
      samples.push(performance.now() - s);
    }
  }
  samples.sort((a, b) => a - b);

  // 连续 10 次输入总耗时
  const t2 = performance.now();
  for (const q of TYPE_SEQ) idx.search(q, 50);
  const typingMs = performance.now() - t2;

  return {
    count,
    built,
    buildMs,
    repeatBuildMs,
    p50: percentile(samples, 50),
    p95: percentile(samples, 95),
    typingMs,
    sampleCount: samples.length,
    emptyOk: emptyHits.length === 0,
    truncationOk: limited.length <= 20,
    allHits: allHits.length,
  };
}

// ---------- 输出 ----------

function fmt(ms) {
  return `${ms.toFixed(2)} ms`;
}

function pass(ok) {
  return ok ? '达标' : '超标';
}

const results = [bench(10000), bench(20000)];

console.log('=== VaultIndex 合成数据基准 ===');
console.log(`Node: ${process.version}  平台: ${os.platform()} ${os.release()}`);
console.log(`CPU: ${os.cpus()[0].model}`);
console.log(`内存: ${(os.totalmem() / 1024 ** 3).toFixed(1)} GB`);
console.log('');

for (const r of results) {
  const buildBudget = BUDGET.build[r.count];
  const p95Budget = BUDGET.p95[r.count];
  console.log(`--- ${r.count.toLocaleString()} 条目（命中「笔记」${r.allHits} 条，样本 ${r.sampleCount} 次）---`);
  console.log(`首次构建        : ${fmt(r.buildMs)}（预算 < ${buildBudget} ms）${pass(r.buildMs < buildBudget)}`);
  console.log(`重复 build()    : ${fmt(r.repeatBuildMs)}（应 O(1)）`);
  console.log(`单次搜索 P50    : ${fmt(r.p50)}`);
  console.log(`单次搜索 P95    : ${fmt(r.p95)}（预算 < ${p95Budget} ms）${pass(r.p95 < p95Budget)}`);
  console.log(`连续 10 次输入  : ${fmt(r.typingMs)}（预算 < ${BUDGET.typing} ms）${pass(r.typingMs < BUDGET.typing)}`);
  console.log(`自检: 空查询=${r.emptyOk}  截断=${r.truncationOk}`);
  console.log('');
}

console.log('测量方式: performance.now() 毫秒计时；构建测首次扫描；');
console.log('单次搜索先 5 轮预热，再取 30 轮 × 6 查询共 180 个样本排序取 P50/P95；');
console.log('连续输入为同一份索引上顺序执行 10 条 growing-prefix 查询的墙钟总耗时，不含 debounce 等待。');
