import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  ActivationGate,
  STORED_ACTIVATION_CODE,
  isActivationRecord,
  resolveActivationCode,
  sealActivationRecord,
  type ActivationRecord,
} from '../src/activation';

const b64url = (text: string): string =>
  btoa(text).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

const fakeBeta = (body: string): string => ['BZB', body].join('-');

const NOW = Date.now();

beforeEach(() => {
  vi.spyOn(console, 'warn').mockImplementation(() => {});
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  document.body.innerHTML = '';
});

describe('resolveActivationCode · 内测短码', () => {
  it('格式不对、空、乱码都拒绝', () => {
    for (const raw of ['', '   ', fakeBeta('12345678'), fakeBeta('1234567'), fakeBeta('123456789'), 'hello', 'BZP1']) {
      expect(resolveActivationCode(raw)).toBeNull();
    }
  });

  it('大小写与分隔符归一化后仍然不认假码', () => {
    expect(resolveActivationCode('bzb 1234 5678')).toBeNull();
    expect(resolveActivationCode('BZB12345678')).toBeNull();
  });
});

describe('resolveActivationCode · 赞助人码', () => {
  it('前缀 / 段数 / 签名长度不对都拒绝', () => {
    expect(resolveActivationCode('BZP1.abc')).toBeNull();
    expect(resolveActivationCode('BZP1.abc.def.ghi')).toBeNull();
    expect(resolveActivationCode(`BZP1.${b64url('{}')}.${'A'.repeat(10)}`)).toBeNull();
  });

  it('签名对不上内置公钥时拒绝', () => {
    const payload = b64url(JSON.stringify({ v: 1, k: 'patron', i: 'p-1', a: NOW }));
    const sig = b64url('x'.repeat(64));
    expect(resolveActivationCode(`BZP1.${payload}.${sig}`)).toBeNull();
    expect(resolveActivationCode(`BZHOME1.${payload}.${sig}`)).toBeNull();
  });

  it('bz 家族前缀（BZR / BZP）签名无效时拒绝', () => {
    const payload = b64url(JSON.stringify({ v: 1, patron: true, id: 'p' }));
    const sig = b64url('y'.repeat(64));
    for (const p of ['BZR1', 'BZR2', 'BZP1', 'BZP2', 'BZR3']) {
      expect(resolveActivationCode(`${p}.${payload}.${sig}`)).toBeNull();
    }
  });

  it('非三段的家族码直接拒绝', () => {
    expect(resolveActivationCode('BZR1.only')).toBeNull();
  });
});

describe('sealActivationRecord', () => {
  const raw: ActivationRecord = { v: 2, code: fakeBeta('ABCDEFGH'), kind: 'beta', at: 123, id: 'beta-0', exp: 999 };

  it('把原文换成占位，保留元信息并写入库名', () => {
    expect(sealActivationRecord(raw, 'abc')).toEqual({
      v: 2,
      code: STORED_ACTIVATION_CODE,
      kind: 'beta',
      at: 123,
      id: 'beta-0',
      exp: 999,
      vault: 'abc',
    });
  });

  it('已经封存过就只补库名，不覆盖原库名', () => {
    const stored: ActivationRecord = { ...raw, code: STORED_ACTIVATION_CODE, vault: 'old' };
    expect(sealActivationRecord(stored, 'new').vault).toBe('old');
    const noVault = { ...stored } as ActivationRecord;
    delete (noVault as { vault?: string }).vault;
    expect(sealActivationRecord(noVault, 'new').vault).toBe('new');
  });
});

describe('isActivationRecord', () => {
  const base = { v: 2, code: STORED_ACTIVATION_CODE, kind: 'beta' as const, at: 0, id: 'beta-0', vault: 'vault-a' };

  it('非对象 / 版本不对 / code 不是字符串都拒绝', () => {
    expect(isActivationRecord(null)).toBe(false);
    expect(isActivationRecord('x')).toBe(false);
    expect(isActivationRecord({ ...base, v: 1 })).toBe(false);
    expect(isActivationRecord({ ...base, code: 3 })).toBe(false);
  });

  it('占位记录必须有库名、id，且库名要对得上', () => {
    expect(isActivationRecord(base, 'vault-a')).toBe(true);
    expect(isActivationRecord(base, 'vault-b')).toBe(false);
    expect(isActivationRecord({ ...base, vault: '' })).toBe(false);
    expect(isActivationRecord({ ...base, id: '' })).toBe(false);
  });

  it('占位记录过期即无效', () => {
    expect(isActivationRecord({ ...base, exp: NOW - 1000 })).toBe(false);
    expect(isActivationRecord({ ...base, exp: NOW + 100000 })).toBe(true);
  });

  it('未封存的记录要能重新解出同样的 kind / id / at', () => {
    expect(isActivationRecord({ ...base, code: fakeBeta('ABCDEFGH') })).toBe(false);
    expect(isActivationRecord({ ...base, code: '随便一段' })).toBe(false);
  });
});

describe('ActivationGate 交互', () => {
  let onActivated: ReturnType<typeof vi.fn>;
  let onDismiss: ReturnType<typeof vi.fn>;
  let gate: ActivationGate;

  function open(patch: { hasBz?: boolean; takeover?: boolean } = {}): HTMLElement {
    gate = new ActivationGate({
      hasBz: patch.hasBz ?? true,
      takeover: patch.takeover ?? false,
      onActivated,
      onDismiss,
    });
    gate.show();
    return document.querySelector('.bzhm-activate-layer') as HTMLElement;
  }

  beforeEach(() => {
    onActivated = vi.fn();
    onDismiss = vi.fn();
  });

  it('打开后渲染在 body，isOpen 为真，再开不叠层', () => {
    const layer = open();
    expect(gate.isOpen).toBe(true);
    expect(layer.querySelector('[data-act-input]')).toBeTruthy();
    gate.show();
    expect(document.querySelectorAll('.bzhm-activate-layer')).toHaveLength(1);
  });

  it('没有 bz 时不显示接替开关', () => {
    const layer = open({ hasBz: false });
    expect(layer.querySelector('[data-act-sw]')).toBeNull();
  });

  it('点开关切换接替状态与 aria', () => {
    const layer = open({ takeover: false });
    const sw = layer.querySelector('[data-act-sw]') as HTMLButtonElement;
    expect(sw.getAttribute('aria-checked')).toBe('false');
    sw.click();
    expect(sw.getAttribute('aria-checked')).toBe('true');
    expect(sw.classList.contains('bzhm-is-on')).toBe(true);
    expect(layer.querySelector('[data-act-bz-sub]')?.textContent).toContain('关掉这个开关');
    sw.click();
    expect(sw.getAttribute('aria-checked')).toBe('false');
  });

  it('空码提交给出错误并抖一下，输入后清掉', () => {
    const layer = open();
    const input = layer.querySelector('[data-act-input]') as HTMLInputElement;
    (layer.querySelector('[data-act-submit]') as HTMLButtonElement).click();
    expect(layer.querySelector('[data-act-err]')?.textContent).toContain('无效');
    expect(layer.classList.contains('bzhm-activate-invalid')).toBe(true);
    expect(layer.classList.contains('bzhm-activate-shake')).toBe(true);

    input.dispatchEvent(new Event('input'));
    expect(layer.classList.contains('bzhm-activate-invalid')).toBe(false);
    expect(layer.querySelector('[data-act-err]')?.textContent).toBe('');
    expect(onActivated).not.toHaveBeenCalled();
  });

  it('回车等同提交，无效码不会激活', () => {
    const layer = open();
    const input = layer.querySelector('[data-act-input]') as HTMLInputElement;
    input.value = fakeBeta('00000000');
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    expect(onActivated).not.toHaveBeenCalled();
    expect(layer.querySelector('[data-act-err]')?.textContent).toContain('无效');
  });

  it('点 X 关闭并回 onDismiss', () => {
    const layer = open();
    (layer.querySelector('[data-act-close]') as HTMLButtonElement).click();
    expect(gate.isOpen).toBe(false);
    expect(onDismiss).toHaveBeenCalledTimes(1);
    expect(document.querySelector('.bzhm-activate-layer')).toBeNull();
  });

  it('Esc 关闭，destroy(true) 不回 onDismiss', () => {
    open();
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(onDismiss).toHaveBeenCalledTimes(1);

    const layer2 = open();
    gate.destroy(true);
    expect(onDismiss).toHaveBeenCalledTimes(1);
    expect(layer2.isConnected).toBe(false);
  });

  it('非 Esc 键不关闭', () => {
    open();
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'a' }));
    expect(gate.isOpen).toBe(true);
  });

  it('赞助人链接与了解入口都新开窗口', () => {
    const openSpy = vi.spyOn(window, 'open').mockImplementation(() => null);
    const layer = open();
    (layer.querySelector('[data-act-sponsor]') as HTMLButtonElement).click();
    (layer.querySelector('[data-act-learn]') as HTMLButtonElement).click();
    expect(openSpy).toHaveBeenCalledTimes(2);
    expect(openSpy.mock.calls[0][0]).toContain('wzyp.cn');
    expect(openSpy.mock.calls[1][0]).toContain('http');
  });

  it('点 QQ 群号复制，成功后提示已复制再复位', async () => {
    vi.useFakeTimers();
    const writeText = vi.fn(async () => {});
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    const layer = open();
    (layer.querySelector('[data-act-qq]') as HTMLButtonElement).click();
    await Promise.resolve();
    await Promise.resolve();
    expect(writeText).toHaveBeenCalledWith('1130883117');
    expect(layer.querySelector('[data-act-qq-copy]')?.textContent).toContain('已复制');
    vi.advanceTimersByTime(1400);
    expect(layer.querySelector('[data-act-qq-copy]')?.textContent).toContain('复制');
  });

  it('剪贴板不可用且 execCommand 失败时提示复制失败', async () => {
    Object.defineProperty(navigator, 'clipboard', { value: undefined, configurable: true });
    const layer = open();
    (layer.querySelector('[data-act-qq]') as HTMLButtonElement).click();
    await Promise.resolve();
    await Promise.resolve();
    await Promise.resolve();
    expect(layer.querySelector('[data-act-qq-copy]')?.textContent).toContain('复制失败');
  });

  it('同一个实例可以反复打开', () => {
    open();
    gate.destroy(false);
    gate.show();
    expect(gate.isOpen).toBe(true);
  });
});