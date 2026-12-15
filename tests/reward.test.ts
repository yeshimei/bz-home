import { describe, expect, it } from 'vitest';
import { SPONSOR_URL, formatRewardDate } from '../src/data/reward';

describe('formatRewardDate', () => {
  it('把 ISO 日期换成分点写法', () => {
    expect(formatRewardDate('2026-12-14')).toBe('2026.12.14');
    expect(formatRewardDate('2026-01-02')).toBe('2026.01.02');
  });

  it('空值给空串，不抛错', () => {
    expect(formatRewardDate('')).toBe('');
    expect(formatRewardDate(undefined as unknown as string)).toBe('');
    expect(formatRewardDate(null as unknown as string)).toBe('');
  });

  it('没有短横线的原样返回', () => {
    expect(formatRewardDate('2026.12.14')).toBe('2026.12.14');
  });
});

describe('SPONSOR_URL', () => {
  it('是 https 链接', () => {
    expect(SPONSOR_URL).toMatch(/^https:\/\//);
  });
});