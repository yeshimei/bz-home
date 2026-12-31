import { readFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { RELEASES, type ReleaseNote } from '../src/releases';

/**
 * 当前待发版本的更新日志以 src/releases.ts 为唯一来源：
 * docs/note-vX.Y.Z.md 必须与内置条目的标题、顺序、分节一一对应，防止两份文案各改各的。
 */
const ROOT = resolve(__dirname, '..');

function docTitles(version: string): Record<'add' | 'imp' | 'fix', string[]> {
  const file = resolve(ROOT, 'docs', `note-v${version}.md`);
  expect(existsSync(file), `缺少 docs/note-v${version}.md`).toBe(true);
  const out: Record<'add' | 'imp' | 'fix', string[]> = { add: [], imp: [], fix: [] };
  let section: 'add' | 'imp' | 'fix' | null = null;
  for (const raw of readFileSync(file, 'utf8').split(/\r?\n/)) {
    const heading = /^##\s+(.+?)\s*$/.exec(raw);
    if (heading) {
      const text = heading[1];
      section = text.includes('新增') ? 'add' : text.includes('优化') ? 'imp' : text.includes('修复') ? 'fix' : null;
      continue;
    }
    if (!section) continue;
    const bullet = /^\s*[-*]\s*\*\*(.+?)\*\*/.exec(raw);
    if (bullet) out[section].push(bullet[1].trim());
  }
  return out;
}

const titles = (list?: ReleaseNote[]): string[] => (list ?? []).map((n) => n.k.zh);

describe('更新日志文档与内置数据同步', () => {
  const manifest = JSON.parse(readFileSync(resolve(ROOT, 'manifest.json'), 'utf8')) as { version: string };
  const current = RELEASES.find((r) => r.version === manifest.version);

  it('当前版本在内置更新日志里登记过', () => {
    expect(current, `RELEASES 里找不到 ${manifest.version}`).toBeDefined();
  });

  it('docs 文档的分节标题与顺序和内置条目一致', () => {
    if (!current) return;
    const doc = docTitles(current.version);
    expect(doc.add).toEqual(titles(current.add));
    expect(doc.imp).toEqual(titles(current.imp));
    expect(doc.fix).toEqual(titles(current.fix));
  });
});
