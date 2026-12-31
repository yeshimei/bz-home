/**
 * 公告共用对照用例：逐条驱动 parseBzrAnnouncement + resolveAnnouncement，
 * 期望值来自 tests/fixtures/announcement-cases.json（原样复制自 bz 主仓 docs，不可手改）。
 */
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  parseBzrAnnouncement,
  resolveAnnouncement,
  type AnnouncementTier,
  type ResolvedAnnouncement,
} from '../src/data/bzr-data';

interface AnnouncementCase {
  name: string;
  now: string;
  plugin: string;
  tier: AnnouncementTier;
  locale: string;
  announcement: unknown;
  expect: {
    parsed: boolean;
    show: boolean;
    id?: string;
    lang?: 'zh' | 'en';
    title?: string | null;
    summary?: string | null;
    blocks?: unknown[];
  };
}

const cases = JSON.parse(
  readFileSync(resolve(process.cwd(), 'tests', 'fixtures', 'announcement-cases.json'), 'utf8'),
).cases as AnnouncementCase[];

describe('公告共用对照用例（announcement-cases.json）', () => {
  expect(cases.length).toBe(63);

  it.each(cases)('$name', (c) => {
    const parsed = parseBzrAnnouncement(c.announcement);
    if (!parsed) {
      expect(c.expect).toEqual({ parsed: false, show: false });
      return;
    }
    const resolved: ResolvedAnnouncement | null = resolveAnnouncement(parsed, {
      now: new Date(c.now),
      plugin: c.plugin,
      tier: c.tier,
      locale: c.locale,
    });
    if (!resolved) {
      expect({ parsed: true, show: false }).toEqual(c.expect);
      return;
    }
    expect({ parsed: true, show: true, ...resolved }).toEqual(c.expect);
  });
});
