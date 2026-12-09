#!/usr/bin/env node
/**
 * i18n 漏键检查：扫 src/**.ts 里所有 t('中文…') 的键，和 src/i18n/en.ts 的映射对齐。
 *
 * 只检查含中文的键（选择器、类名、URL 之类不是文案）；发现漏翻就非零退出，
 * 用于构建前拦一道，避免英文界面里突然冒出中文。
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

const ROOT = new URL('..', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
const SRC = join(ROOT, 'src');
const CJK = /[\u4e00-\u9fff]/;

function walk(dir) {
  const out = [];
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) out.push(...walk(full));
    else if (name.endsWith('.ts') && name !== 'en.ts') out.push(full);
  }
  return out;
}

const keys = new Map();
for (const file of walk(SRC)) {
  const raw = readFileSync(file, 'utf8');
  const re = /(?<![A-Za-z0-9_$.])t\('((?:[^'\\]|\\.)*)'/g;
  let m;
  while ((m = re.exec(raw))) {
    const key = m[1];
    if (!CJK.test(key)) continue;
    const lineStart = raw.lastIndexOf('\n', m.index) + 1;
    const before = raw.slice(lineStart, m.index);
    if (/^\s*(\/\/|\*|\/\*)/.test(before)) continue;
    if (!keys.has(key)) keys.set(key, []);
    keys.get(key).push(relative(ROOT, file));
  }
}

const enSource = readFileSync(join(SRC, 'i18n', 'en.ts'), 'utf8');
const enKeys = new Set();
for (const m of enSource.matchAll(/^\s*'((?:[^'\\]|\\.)*)':/gm)) enKeys.add(m[1].replace(/\\'/g, "'"));

const missing = [...keys.keys()].filter((key) => !enKeys.has(key));
if (missing.length) {
  console.error(`[i18n] ${missing.length} key(s) missing from src/i18n/en.ts:`);
  for (const key of missing.sort()) {
    const where = [...new Set(keys.get(key))].join(', ');
    console.error(`  - ${JSON.stringify(key)}  (${where})`);
  }
  process.exit(1);
}
console.log(`[i18n] ok: ${keys.size} keys all translated`);
