/* ============================================================
 * bz home · 内测激活
 *
 * 离线激活：内测短码只在本机比对哈希；赞助人码用内置公钥做
 * Ed25519 验签。插件里没有可用码表；签发私钥在仓库外。
 *
 * 卡片版式与 design/activation-minimal-prototype.html（已验收的极简版）一致：
 * 品牌 / 一句标题 / 一个输入 / 一个按钮 / 一条领码。检测到 bz 时，标题与输入之间
 * 多一条提示：激活后 bz 的首页路由直接指向 bz home，右侧开关决定要不要接替。
 * ============================================================ */
import nacl from 'tweetnacl';
import { p256 } from '@noble/curves/nist.js';
import { sha256 } from '@noble/hashes/sha2';
import { brandHtml, iconHtml } from './panel';
import { t } from './i18n';
import { VIDEO_URL } from './data/plugin-update';
import { setHtml } from './ui/dom';
import { bindMaskDismiss } from './mask-dismiss';

export type ActivationKind = 'beta' | 'patron';

export interface ActivationRecord {
  v: 2;
  code: string;
  kind: ActivationKind;
  at: number;
  id: string;
  exp?: number;
  /** 已激活的库名：这条记录只在同一个库生效，复制 data.json 到别的库无效 */
  vault?: string;
}

/** data.json 里只留这个占位，不保存激活码原文 */
export const STORED_ACTIVATION_CODE = 'stored';

interface ActivationPayload {
  v: 1;
  k: ActivationKind;
  i: string;
  a: number;
  e?: number;
}

/** 赞助人码和新版签名码前缀；旧 BZHOME1. 仅作过渡兼容。 */
const PATRON_PREFIX = 'BZP1.';
const LEGACY_PREFIX = 'BZHOME1.';
const BETA_DOMAIN = 'bz-home:beta:v1:';

/**
 * 内测短码的 SHA-512 哈希。源码里只有哈希，没有可用码。
 * 轮换：node scripts/issue-code.mjs --kind beta --out <仓库外路径>
 * 把输出的 BETA_HASH_B64 加进这个数组。
 */
const BETA_HASHES_B64: readonly string[] = [
  'LdJsqVzY6Anu9JFj4QkCm44b0PiFdGRP3bLzLglDNpKtOhmNXFWK0B5IZJhqNLyzXn/vJl0KVE8cVtAw0ZnFvg==',
];
const BETA_HASHES = BETA_HASHES_B64.map(decodeBase64);

/** Ed25519 公钥；私钥只在本机仓库外，换密钥时只改这一处。 */
const PUBLIC_KEY_B64 = '8eQ81CBy5JcD/bkA6Xos066FIkuq8rXf6BrtDqn25SU=';
const PUBLIC_KEY = decodeBase64(PUBLIC_KEY_B64);

/**
 * bz 家族的赞助人码（bz-reader / bz-review 签发，ECDSA P-256）。
 * 赞助人码本来就是跨插件通用的：Reader 的 BZR* 与 Review 的 BZP* 都认 patron===true。
 * 公钥与那两个插件里内嵌的是同一份（公开材料，不是密钥）。
 */
const FAMILY_READER_PUB_SPKI_B64 =
  'MFkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAEDlauLuKMfRhggbifaU3QcR1R+gX7518ibeYfPeyFzLYcQesrjY0vViS/SukngZqMZDPwBbebtPoGqw/pLJRnxg==';
const FAMILY_REVIEW_PUB_SPKI_B64 =
  'MFkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAEF6+mBvqMpLZTZIK7w5nTzVbqRJ9MfLMcbp1fcq4FPFqYa4S/EstvYC7KcUcLSRpiaXOLxspUVUzAsjqbrD65sQ==';

/** SPKI DER 的末 65 字节就是未压缩点 04||X||Y，noble 只要这一段 */
function spkiPoint(spkiB64: string): Uint8Array | null {
  let raw: Uint8Array;
  try {
    raw = decodeBase64(spkiB64);
  } catch {
    return null;
  }
  if (raw.length < 65) return null;
  const point = raw.subarray(raw.length - 65);
  return point[0] === 0x04 ? point : null;
}

const FAMILY_READER_POINT = spkiPoint(FAMILY_READER_PUB_SPKI_B64);
const FAMILY_REVIEW_POINT = spkiPoint(FAMILY_REVIEW_PUB_SPKI_B64);

const TEXT_DECODER = new TextDecoder();
const TEXT_ENCODER = new TextEncoder();

/** 内测码领取群；换群只改这一处 */
const QQ_GROUP = '1130883117';

/** 链动小铺：赞助人激活码领取页 */
const SPONSOR_URL = 'https://wzyp.cn/shop/IFCEI5I3';

/**
 * 内测卡「去了解 bz home」的落点：教程与演示视频，和关于页的视频入口同一条。
 */
const LEARN_URL = VIDEO_URL;

export function resolveActivationCode(raw: string): ActivationRecord | null {
  const beta = resolveBetaCode(raw);
  if (beta) return beta;
  const code = raw.trim();
  return resolveEd25519Code(code) ?? resolveFamilyCode(code);
}

/** 内测码：BZB- 加八位字母数字，大小写和分隔符都做归一化。 */
function normalizeBetaCode(raw: string): string | null {
  const compact = raw.trim().toUpperCase().replace(/[\s-]/g, '');
  if (!/^BZB[0-9A-Z]{8}$/.test(compact)) return null;
  return `BZB-${compact.slice(3)}`;
}

function resolveBetaCode(raw: string): ActivationRecord | null {
  const code = normalizeBetaCode(raw);
  if (!code || !BETA_HASHES.length) return null;
  const digest = nacl.hash(TEXT_ENCODER.encode(BETA_DOMAIN + code));
  for (let i = 0; i < BETA_HASHES.length; i++) {
    if (equalBytes(digest, BETA_HASHES[i])) {
      return { v: 2, code, kind: 'beta', at: 0, id: `beta-${i}` };
    }
  }
  return null;
}

function equalBytes(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a[i] ^ b[i];
  return diff === 0;
}

/** 赞助人码：BZP1.<payload>.<signature>；旧 BZHOME1. 兼容过渡。 */
function resolveEd25519Code(code: string): ActivationRecord | null {
  const isPatron = code.startsWith(PATRON_PREFIX);
  const isLegacy = code.startsWith(LEGACY_PREFIX);
  if (!isPatron && !isLegacy) return null;
  const parts = code.split('.');
  if (parts.length !== 3) return null;
  let payloadBytes: Uint8Array;
  let signature: Uint8Array;
  try {
    payloadBytes = decodeBase64Url(parts[1]);
    signature = decodeBase64Url(parts[2]);
  } catch {
    return null;
  }
  if (signature.length !== 64) return null;
  try {
    if (!nacl.sign.detached.verify(payloadBytes, signature, PUBLIC_KEY)) return null;
  } catch {
    return null;
  }
  let payload: ActivationPayload;
  try {
    payload = JSON.parse(TEXT_DECODER.decode(payloadBytes)) as ActivationPayload;
  } catch {
    return null;
  }
  if (!payload || payload.v !== 1) return null;
  if (payload.k !== 'patron') return null;
  if (typeof payload.i !== 'string' || !payload.i) return null;
  if (typeof payload.a !== 'number' || !Number.isFinite(payload.a)) return null;
  if (payload.e !== undefined && (typeof payload.e !== 'number' || payload.e < Date.now())) return null;
  return { v: 2, code, kind: payload.k, at: payload.a, id: payload.i, exp: payload.e };
}

/**
 * bz 家族的赞助人码：`<BZR1|BZR2|BZP1|BZP2>.<payload>.<sig>`，ECDSA P-256 + SHA-256，
 * 裸签名 r||s 各 32 字节。只放行 `patron === true`（赞助人码），普通高级版码不放行；
 * 到期与签名规则跟对应插件一致。
 */
function resolveFamilyCode(code: string): ActivationRecord | null {
  const parts = code.split('.');
  if (parts.length !== 3) return null;
  const prefix = parts[0];
  const point = prefix === 'BZR1' || prefix === 'BZR2'
    ? FAMILY_READER_POINT
    : (prefix === 'BZP1' || prefix === 'BZP2' ? FAMILY_REVIEW_POINT : null);
  if (!point) return null;
  let payloadBytes: Uint8Array;
  let signature: Uint8Array;
  try {
    payloadBytes = decodeBase64Url(parts[1]);
    signature = decodeBase64Url(parts[2]);
  } catch {
    return null;
  }
  if (signature.length !== 64) return null;
  let verified = false;
  try {
    // prehash 关掉：摘要按 WebCrypto 同口径自己算，noble 只做曲线运算
    verified = p256.verify(signature, sha256(payloadBytes), point, { prehash: false, lowS: false });
  } catch {
    verified = false;
  }
  if (!verified) return null;
  let payload: { v?: unknown; id?: unknown; patron?: unknown; exp?: unknown };
  try {
    payload = JSON.parse(TEXT_DECODER.decode(payloadBytes)) as typeof payload;
  } catch {
    return null;
  }
  if (!payload || (payload.v !== 1 && payload.v !== 2)) return null;
  if (payload.patron !== true) return null;
  const exp = typeof payload.exp === 'number' && Number.isFinite(payload.exp) && payload.exp > 0
    ? payload.exp
    : 0;
  if (exp && exp < Date.now()) return null;
  const id = typeof payload.id === 'string' && payload.id.trim()
    ? payload.id.trim().slice(0, 64)
    : `patron-${prefix.toLowerCase()}`;
  return { v: 2, code, kind: 'patron', at: 0, id, exp: exp || undefined };
}

/** 保存前把原文换成占位：兑换过的记录不再需要原文，留着只会跟着备份外泄 */
export function sealActivationRecord(record: ActivationRecord, vault: string): ActivationRecord {
  if (record.code === STORED_ACTIVATION_CODE) {
    return { ...record, vault: record.vault || vault };
  }
  return {
    v: 2,
    code: STORED_ACTIVATION_CODE,
    kind: record.kind,
    at: record.at,
    id: record.id,
    exp: record.exp,
    vault,
  };
}

export function isActivationRecord(value: unknown, vault?: string): value is ActivationRecord {
  if (!value || typeof value !== 'object') return false;
  const v = value as Partial<ActivationRecord>;
  if (v.v !== 2 || typeof v.code !== 'string') return false;
  if (v.code === STORED_ACTIVATION_CODE) {
    if (typeof v.vault !== 'string' || !v.vault) return false;
    if (vault !== undefined && v.vault !== vault) return false;
    if (typeof v.id !== 'string' || !v.id) return false;
    if (v.exp !== undefined && v.exp < Date.now()) return false;
    return true;
  }
  const resolved = resolveActivationCode(v.code);
  return !!resolved
    && resolved.kind === v.kind
    && resolved.id === v.id
    && resolved.at === v.at;
}

function decodeBase64(text: string): Uint8Array {
  const bin = atob(text);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

function decodeBase64Url(text: string): Uint8Array {
  const base64 = text.replace(/-/g, '+').replace(/_/g, '/');
  const padded = base64 + '='.repeat((4 - (base64.length % 4)) % 4);
  return decodeBase64(padded);
}

export interface ActivationGateOptions {
  /** 同一个库里装了 bz：多一条提示，并给「接替首页」的开关 */
  hasBz: boolean;
  /** 开关初值（用户上次的选择） */
  takeover: boolean;
  /** 输入有效码之后：交回记录与开关状态，由宿主落盘并打开面板 */
  onActivated: (record: ActivationRecord, takeover: boolean) => void;
  /** 关掉卡（Esc / 点遮罩 / 右上角）：宿主保持未激活 */
  onDismiss?: () => void;
}

export class ActivationGate {
  private layer: HTMLElement | null = null;
  private onKey: ((e: KeyboardEvent) => void) | null = null;
  private unbindMask: (() => void) | null = null;

  constructor(private readonly opts: ActivationGateOptions) {}

  get isOpen(): boolean {
    return !!this.layer;
  }

  /** 已经开着就只把焦点还给输入框，不叠第二层 */
  show(opts?: Partial<ActivationGateOptions>): void {
    if (opts) Object.assign(this.opts, opts);
    if (this.layer) {
      this.layer.querySelector<HTMLInputElement>('[data-act-input]')?.focus();
      return;
    }
    const o = this.opts;
    const layer = createDiv();
    layer.className = 'bzhm-mdl-layer bzhm-activate-layer';
    setHtml(layer, `
      <div class="bzhm-mdl-card bzhm-mdl-card--activate" role="dialog" aria-modal="true" aria-label="${t('bz home 内测激活')}">
        <button type="button" class="bzhm-mdl-x bzhm-activate-x" data-act-close aria-label="${t('关闭')}" title="${t('关闭')}">${iconHtml('x', 16)}</button>
        <div class="bzhm-activate-hero">
          <span class="bzhm-activate-logo">${brandHtml(24)}</span>
          <div class="bzhm-activate-kicker">BZ HOME</div>
        </div>
        <div class="bzhm-activate-body">
          <h3>${t('输入内测码或')}<button type="button" class="bzhm-activate-patron-link" data-act-sponsor title="${t('去链动小铺获取赞助人激活码')}">${t('赞助人激活码')}${iconHtml('link', 11)}</button></h3>
          ${o.hasBz ? `<div class="bzhm-activate-bz">
            <span class="bzhm-activate-bz-mark">${iconHtml('grid', 14)}</span>
            <div class="bzhm-activate-bz-tx"><b>${t('检测到 bz')}</b>：${t('激活后 bz 的首页直接打开 bz home')}
              <small data-act-bz-sub>${o.takeover ? t('关掉这个开关，就只启用 bz home，首页保持原样。') : t('当前只启用 bz home，bz 的首页不会被替换。')}</small>
            </div>
            <button type="button" class="bzhm-activate-sw${o.takeover ? ' bzhm-is-on' : ''}" data-act-sw role="switch" aria-checked="${o.takeover}" aria-label="${t('接替 bz 的首页')}"></button>
          </div>` : ''}
          <label class="bzhm-activate-field">
            <input type="text" data-act-input placeholder="${t('粘贴激活码')}" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" aria-label="${t('内测码或赞助人激活码')}">
          </label>
          <p class="bzhm-activate-err" data-act-err role="alert"></p>
          <button type="button" class="bzhm-mdl-btn bzhm-mdl-btn--primary bzhm-activate-submit" data-act-submit>${t('进入内测')}</button>
          <div class="bzhm-activate-ways">
            <span>${t('没有码？进 QQ 群领码')}</span>
            <button type="button" class="bzhm-activate-qq" data-act-qq aria-label="${t('复制 QQ 群号 {n}', { n: QQ_GROUP })}" title="${t('点击复制群号')}">
              <i class="bzhm-activate-qq-dot"></i>${QQ_GROUP}
              <span class="bzhm-activate-qq-copy" data-act-qq-copy aria-live="polite">${t('复制')}</span>
            </button>
            <button type="button" class="bzhm-activate-learn" data-act-learn>${t('去了解 bz home')}${iconHtml('link', 10)}</button>
          </div>
          <p class="bzhm-activate-note">${t('正式版将作为免费插件开放使用。')}</p>
        </div>
      </div>`);
    this.layer = layer;
    const input = layer.querySelector<HTMLInputElement>('[data-act-input]');
    const err = layer.querySelector<HTMLElement>('[data-act-err]');
    const sw = layer.querySelector<HTMLButtonElement>('[data-act-sw]');
    const swSub = layer.querySelector<HTMLElement>('[data-act-bz-sub]');
    const syncSwitch = (): void => {
      if (!sw) return;
      sw.classList.toggle('bzhm-is-on', o.takeover);
      sw.setAttribute('aria-checked', String(o.takeover));
      if (swSub) {
        swSub.textContent = o.takeover
          ? t('关掉这个开关，就只启用 bz home，首页保持原样。')
          : t('当前只启用 bz home，bz 的首页不会被替换。');
      }
    };
    sw?.addEventListener('click', () => {
      o.takeover = !o.takeover;
      syncSwitch();
    });
    const submit = (): void => {
      const record = resolveActivationCode(input?.value || '');
      if (!record) {
        if (err) err.textContent = t('内测码无效，请检查后重试。');
        layer.classList.add('bzhm-activate-invalid');
        layer.classList.remove('bzhm-activate-shake');
        void layer.offsetWidth;
        layer.classList.add('bzhm-activate-shake');
        input?.focus();
        input?.select();
        return;
      }
      if (err) err.textContent = '';
      layer.classList.remove('bzhm-activate-invalid');
      this.destroy(true);
      o.onActivated(record, o.takeover);
    };
    layer.querySelector('[data-act-submit]')?.addEventListener('click', submit);
    input?.addEventListener('input', () => {
      if (err) err.textContent = '';
      layer.classList.remove('bzhm-activate-invalid');
    });
    input?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        submit();
      }
    });
    layer.querySelector('[data-act-close]')?.addEventListener('click', () => this.dismiss());
    this.unbindMask = bindMaskDismiss(layer, () => this.dismiss());
    // Esc / 点遮罩都能关。关掉后插件仍是未激活状态，命令里随时能再打开。
    this.onKey = (e: KeyboardEvent): void => {
      if (!this.layer || e.key !== 'Escape') return;
      e.preventDefault();
      e.stopPropagation();
      this.dismiss();
    };
    window.addEventListener('keydown', this.onKey, true);
    const qq = layer.querySelector<HTMLButtonElement>('[data-act-qq]');
    const qqCopy = layer.querySelector<HTMLElement>('[data-act-qq-copy]');
    let qqTimer = 0;
    qq?.addEventListener('click', () => {
      void copyText(QQ_GROUP).then(
        () => { if (qqCopy) qqCopy.textContent = t('已复制'); },
        () => { if (qqCopy) qqCopy.textContent = t('复制失败'); },
      ).finally(() => {
        window.clearTimeout(qqTimer);
        qqTimer = window.setTimeout(() => {
          if (qqCopy) qqCopy.textContent = t('复制');
        }, 1400);
      });
    });
    layer.querySelector('[data-act-learn]')?.addEventListener('click', () => {
      window.open(LEARN_URL, '_blank', 'noopener');
    });
    layer.querySelector('[data-act-sponsor]')?.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      window.open(SPONSOR_URL, '_blank', 'noopener');
    });
    document.body.appendChild(layer);
    window.setTimeout(() => input?.focus(), 40);
  }

  /** activated = true 表示是输对码之后的关闭，不再回 onDismiss */
  destroy(activated = false): void {
    this.unbindMask?.();
    this.unbindMask = null;
    if (this.onKey) window.removeEventListener('keydown', this.onKey, true);
    this.onKey = null;
    this.layer?.remove();
    this.layer = null;
    if (!activated && this.opts.onDismiss) this.opts.onDismiss();
  }

  private dismiss(): void {
    this.destroy(false);
  }
}

function copyText(text: string): Promise<void> {
  if (navigator.clipboard?.writeText) return navigator.clipboard.writeText(text);
  return new Promise((resolve, reject) => {
    const ta = createEl('textarea');
    ta.value = text;
    ta.className = 'bzhm-copy-buffer';
    document.body.appendChild(ta);
    ta.select();
    try {
      // navigator.clipboard 不可用时（部分移动端 / 旧版）只能退回 execCommand；它已弃用但仍广泛可用
      const legacyDoc = document as unknown as { execCommand?: (command: string) => boolean };
      legacyDoc.execCommand?.('copy') ? resolve() : reject(new Error('copy failed'));
    } catch (e) {
      reject(e instanceof Error ? e : new Error(String(e)));
    } finally {
      ta.remove();
    }
  });
}
