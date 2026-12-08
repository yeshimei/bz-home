/* ============================================================
 * bz home · 内测激活
 *
 * 内测版没有激活记录时，插件不注册任何入口/命令/视图，只挂这一张
 * 不可关闭的输入层。激活码只验签、只存本机 data.json，不上传。
 * 插件里只有公钥；签发私钥在仓库外，绝不进入构建产物。
 * ============================================================ */
import nacl from 'tweetnacl';
import { brandHtml, iconHtml } from './panel';

export type ActivationKind = 'beta' | 'patron';

export interface ActivationRecord {
  v: 2;
  code: string;
  kind: ActivationKind;
  at: number;
  id: string;
  exp?: number;
}

interface ActivationPayload {
  v: 1;
  k: ActivationKind;
  i: string;
  a: number;
  e?: number;
}

/** Ed25519 公钥；私钥只在本机仓库外，换密钥时只改这一处。 */
const PUBLIC_KEY_B64 = '8eQ81CBy5JcD/bkA6Xos066FIkuq8rXf6BrtDqn25SU=';
const TOKEN_PREFIX = 'BZHOME1.';
const PUBLIC_KEY = decodeBase64(PUBLIC_KEY_B64);
const UTF8 = new TextDecoder();

/** 内测码领取群；换群只改这一处 */
const QQ_GROUP = '1130883117';

/** 链动小铺：赞助人激活码领取页 */
const SPONSOR_URL = 'https://wzyp.cn/shop/IFCEI5I3';

export function resolveActivationCode(raw: string): ActivationRecord | null {
  const code = raw.trim();
  if (!code.startsWith(TOKEN_PREFIX)) return null;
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
    payload = JSON.parse(UTF8.decode(payloadBytes)) as ActivationPayload;
  } catch {
    return null;
  }
  if (!payload || payload.v !== 1) return null;
  if (payload.k !== 'beta' && payload.k !== 'patron') return null;
  if (typeof payload.i !== 'string' || !payload.i) return null;
  if (typeof payload.a !== 'number' || !Number.isFinite(payload.a)) return null;
  if (payload.e !== undefined && (typeof payload.e !== 'number' || payload.e < Date.now())) return null;
  return { v: 2, code, kind: payload.k, at: payload.a, id: payload.i, exp: payload.e };
}

export function isActivationRecord(value: unknown): value is ActivationRecord {
  if (!value || typeof value !== 'object') return false;
  const v = value as Partial<ActivationRecord>;
  if (v.v !== 2 || typeof v.code !== 'string') return false;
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

export class ActivationGate {
  private layer: HTMLElement | null = null;

  constructor(private readonly onActivated: (record: ActivationRecord) => void) {}

  get isOpen(): boolean {
    return !!this.layer;
  }

  show(): void {
    if (this.layer) {
      this.layer.querySelector<HTMLInputElement>('[data-act-input]')?.focus();
      return;
    }
    const layer = document.createElement('div');
    layer.className = 'bzhm-mdl-layer bzhm-activate-layer';
    layer.innerHTML = `
      <div class="bzhm-mdl-card bzhm-mdl-card--activate" role="dialog" aria-modal="true" aria-label="bz home 内测激活">
        <div class="bzhm-activate-hero">
          <span class="bzhm-activate-logo">${brandHtml(24)}</span>
          <div class="bzhm-activate-kicker">BZ HOME</div>
        </div>
        <div class="bzhm-activate-body">
          <h3>输入内测码或<button type="button" class="bzhm-activate-patron-link" data-act-sponsor title="去链动小铺获取赞助人激活码">赞助人激活码${iconHtml('link', 11)}</button></h3>
          <label class="bzhm-activate-field">
            <input type="text" data-act-input placeholder="粘贴激活码" autocomplete="off" autocapitalize="characters" spellcheck="false" aria-label="内测码或赞助人激活码">
          </label>
          <p class="bzhm-activate-err" data-act-err role="alert"></p>
          <button type="button" class="bzhm-mdl-btn bzhm-mdl-btn--primary bzhm-activate-submit" data-act-submit>进入内测</button>
          <div class="bzhm-activate-ways">
            <span>没有码？进 QQ 群领码</span>
            <button type="button" class="bzhm-activate-qq" data-act-qq aria-label="复制 QQ 群号 ${QQ_GROUP}" title="点击复制群号">
              <i class="bzhm-activate-qq-dot"></i>${QQ_GROUP}
              <span class="bzhm-activate-qq-copy" data-act-qq-copy aria-live="polite">复制</span>
            </button>
          </div>
          <p class="bzhm-activate-note">目前是内测版，正式版将作为免费插件开放使用。</p>
        </div>
      </div>`;
    this.layer = layer;
    const input = layer.querySelector<HTMLInputElement>('[data-act-input]');
    const err = layer.querySelector<HTMLElement>('[data-act-err]');
    const submit = (): void => {
      const record = resolveActivationCode(input?.value || '');
      if (!record) {
        if (err) err.textContent = '内测码无效，请检查后重试。';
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
      this.destroy();
      this.onActivated(record);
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
    layer.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        // 全局拦截：Esc 不关窗，只把焦点留在输入框
        e.preventDefault();
        e.stopPropagation();
        input?.focus();
      }
    });
    const qq = layer.querySelector<HTMLButtonElement>('[data-act-qq]');
    const qqCopy = layer.querySelector<HTMLElement>('[data-act-qq-copy]');
    let qqTimer = 0;
    qq?.addEventListener('click', async () => {
      try {
        await copyText(QQ_GROUP);
        if (qqCopy) qqCopy.textContent = '已复制';
      } catch {
        if (qqCopy) qqCopy.textContent = '复制失败';
      }
      window.clearTimeout(qqTimer);
      qqTimer = window.setTimeout(() => {
        if (qqCopy) qqCopy.textContent = '复制';
      }, 1400);
    });
    layer.querySelector('[data-act-sponsor]')?.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      window.open(SPONSOR_URL, '_blank', 'noopener');
    });
    mountLayer(layer);
    window.setTimeout(() => input?.focus(), 40);
  }

  destroy(): void {
    this.layer?.remove();
    this.layer = null;
  }
}

function mountLayer(el: HTMLElement): void {
  document.body.appendChild(el);
}

function copyText(text: string): Promise<void> {
  if (navigator.clipboard?.writeText) return navigator.clipboard.writeText(text);
  return new Promise((resolve, reject) => {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.left = '-9999px';
    ta.style.top = '0';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try {
      document.execCommand('copy') ? resolve() : reject(new Error('copy failed'));
    } catch (e) {
      reject(e);
    } finally {
      ta.remove();
    }
  });
}
