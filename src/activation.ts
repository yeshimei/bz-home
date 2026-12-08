/* ============================================================
 * bz home · 内测激活
 *
 * 内测版没有激活记录时，插件不注册任何入口/命令/视图，只挂这一张
 * 不可关闭的输入层。激活码只校验、只存本机 data.json，不上传。
 * 码表集中在这里，发码/换码只改这一处。
 * ============================================================ */
import { brandHtml, iconHtml } from './panel';

export type ActivationKind = 'beta' | 'patron';

export interface ActivationRecord {
  code: string;
  kind: ActivationKind;
  at: number;
}

interface CodeSpec {
  code: string;
  kind: ActivationKind;
}

/** 指定内测码 */
const BETA_CODES = [
  '***REMOVED***',
  '***REMOVED***',
  '***REMOVED***',
];

/** 赞助人激活码 */
const PATRON_CODES = [
  '***REMOVED***',
  '***REMOVED***',
  '***REMOVED***',
  '***REMOVED***',
  '***REMOVED***',
  '***REMOVED***',
];

const CODE_SPECS: CodeSpec[] = [
  ...BETA_CODES.map((code) => ({ code, kind: 'beta' as const })),
  ...PATRON_CODES.map((code) => ({ code, kind: 'patron' as const })),
];

/** 内测码领取群；换群只改这一处 */
const QQ_GROUP = '1130883117';

export function resolveActivationCode(raw: string): ActivationRecord | null {
  const code = raw.trim().toUpperCase();
  if (!code) return null;
  const spec = CODE_SPECS.find((c) => c.code === code);
  if (!spec) return null;
  return { code: spec.code, kind: spec.kind, at: Date.now() };
}

export function isActivationRecord(value: unknown): value is ActivationRecord {
  if (!value || typeof value !== 'object') return false;
  const v = value as Partial<ActivationRecord>;
  return typeof v.code === 'string'
    && (v.kind === 'beta' || v.kind === 'patron')
    && typeof v.at === 'number';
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
          <div class="bzhm-activate-kicker">BZ HOME · PRIVATE BETA</div>
        </div>
        <div class="bzhm-activate-body">
          <h3>输入内测码 <span class="bzhm-activate-beta">内测版</span></h3>
          <p class="bzhm-activate-lead">QQ 群可领内测码；<b>赞助人可直接参与内测</b>。</p>
          <label class="bzhm-activate-field">
            <span>内测码</span>
            <input type="text" data-act-input placeholder="BZHOME-…" autocomplete="off" autocapitalize="characters" spellcheck="false" aria-label="内测码">
          </label>
          <p class="bzhm-activate-err" data-act-err role="alert"></p>
          <button type="button" class="bzhm-mdl-btn bzhm-mdl-btn--primary bzhm-activate-submit" data-act-submit>进入内测</button>
          <div class="bzhm-activate-ways">
            <span>没有码？</span>
            <button type="button" class="bzhm-activate-qq" data-act-qq aria-label="复制 QQ 群号 ${QQ_GROUP}" title="点击复制群号">
              <i class="bzhm-activate-qq-dot"></i>QQ 群 ${QQ_GROUP}
              <span class="bzhm-activate-qq-copy" data-act-qq-copy aria-live="polite">复制</span>
            </button>
            <span class="bzhm-activate-way">赞助人用发放的激活码</span>
          </div>
          <p class="bzhm-activate-foot">正式发布后将作为免费插件上架 Obsidian 社区插件市场。</p>
          <div class="bzhm-activate-meta">
            <span>${iconHtml('check', 12)} 本机校验</span>
            <span>${iconHtml('check', 12)} 不上传</span>
            <span>${iconHtml('check', 12)} 可随时换码</span>
          </div>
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
