import { describe, expect, it } from 'vitest';
import { compareVersions } from '../src/core/version';
import { RELEASES, hasRelease, latestRelease, type ReleaseNote } from '../src/releases';

const allNotes = (): ReleaseNote[] =>
  RELEASES.flatMap((r) => [...(r.add ?? []), ...(r.imp ?? []), ...(r.fix ?? [])]);

describe('RELEASES 数据完整性', () => {
  it('至少有一条版本记录', () => {
    expect(RELEASES.length).toBeGreaterThan(0);
  });

  it('版本号唯一，且从新到旧排列', () => {
    const seen = new Set<string>();
    for (const release of RELEASES) {
      expect(release.version, `重复版本 ${release.version}`).toMatch(/^\d+\.\d+\.\d+$/);
      expect(seen.has(release.version), `重复版本 ${release.version}`).toBe(false);
      seen.add(release.version);
    }
    for (let i = 1; i < RELEASES.length; i++) {
      expect(
        compareVersions(RELEASES[i - 1].version, RELEASES[i].version),
        `${RELEASES[i - 1].version} 应新于 ${RELEASES[i].version}`,
      ).toBe(1);
    }
  });

  it('日期是合法的 YYYY-MM-DD，且与版本顺序一致（不早于下一条）', () => {
    for (const release of RELEASES) {
      expect(release.date, release.version).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(Number.isNaN(Date.parse(release.date)), release.date).toBe(false);
    }
    for (let i = 1; i < RELEASES.length; i++) {
      expect(Date.parse(RELEASES[i - 1].date)).toBeGreaterThanOrEqual(Date.parse(RELEASES[i].date));
    }
  });

  it('每条都有中文与英文，且不是占位文本', () => {
    for (const note of allNotes()) {
      for (const lang of ['zh', 'en'] as const) {
        const text = note.k[lang].trim();
        expect(text.length, `${lang} 条目为空`).toBeGreaterThan(0);
        expect(text).not.toMatch(/^(TODO|TBD|待补|待写)$/i);
      }
      expect(note.t.zh.trim().length).toBeGreaterThan(0);
      expect(note.t.en.trim().length).toBeGreaterThan(0);
    }
  });
});

describe('latestRelease / hasRelease', () => {
  it('latestRelease 返回第一条', () => {
    expect(latestRelease()).toBe(RELEASES[0]);
  });

  it('hasRelease 只认登记过的版本', () => {
    for (const release of RELEASES) expect(hasRelease(release.version)).toBe(true);
    expect(hasRelease('99.99.99')).toBe(false);
    expect(hasRelease('')).toBe(false);
  });
});