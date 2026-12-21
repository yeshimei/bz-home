import { describe, expect, it } from 'vitest';
import { COMPANION_ORDER, FALLBACK_ORDER, KNOWN_ENTRIES, SKIP_COMMANDS, knownOf } from '../src/known';

describe('known 表', () => {
  it('knownOf 精确命中，未登记返回 undefined', () => {
    expect(knownOf('bz-diary-open')?.name).toBe('日记本');
    expect(knownOf('bz-settings-panel-open')?.name).toBe('设置');
    expect(knownOf('bz-not-exist-open')).toBeUndefined();
    expect(knownOf('foo:open')).toBeUndefined();
  });

  it('每条登记都有名字、颜色与排位，且排位唯一', () => {
    const orders = new Set<number>();
    for (const [id, entry] of Object.entries(KNOWN_ENTRIES)) {
      expect(id, id).toMatch(/^bz-[a-z-]+-(open|panel)$/);
      expect(entry.name, id).not.toBe('');
      expect(entry.color, id).toMatch(/^#[0-9a-f]{6}$/i);
      expect(entry.icon, id).not.toBe('');
      expect(orders.has(entry.order), `${id} 的 order 与其它条目重复`).toBe(false);
      orders.add(entry.order);
    }
  });

  it('配套三件套的排位夹在已知域之间', () => {
    expect(COMPANION_ORDER['bz-reader']).toBeLessThan(COMPANION_ORDER['bz-review']);
    expect(COMPANION_ORDER['bz-review']).toBeLessThan(COMPANION_ORDER['bz-bill']);
  });

  it('表外入口统一排在 900，且晚于所有登记项', () => {
    expect(FALLBACK_ORDER).toBe(900);
    for (const entry of Object.values(KNOWN_ENTRIES)) {
      expect(entry.order).toBeLessThan(FALLBACK_ORDER);
    }
  });

  it('与内置入口同义的复习命令被跳过', () => {
    expect(SKIP_COMMANDS.has('bz-review-open')).toBe(true);
    expect(SKIP_COMMANDS.has('bz-diary-open')).toBe(false);
  });
});