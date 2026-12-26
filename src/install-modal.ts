/**
 * 内置入口未安装时的说明 / 安装小窗。
 *
 * 交互与 bz 首页「记账本 / 复习」那条外部入口一致：
 * 说明它是什么 → 点「安装并打开」→ 走 companions.ts 的安装链路（GitHub 主 → 码云备）
 * → 装好自动启用 → 关窗 → 让位并打开它。
 */
import { setIcon } from 'obsidian';
import type { App } from 'obsidian';
import {
  COMPANION_COLOR,
  companionRepoUrl,
  installCompanion,
  type CompanionSpec,
} from './companions';
import { PaperModal } from './paper-modal';
import { locale, t } from './i18n';

export interface InstallModalOptions {
  app: App;
  spec: CompanionSpec;
  /** 半装（目录在、manifest 读不出）：按钮改「重新安装」 */
  broken?: boolean;
  /** 工作台里触发的安装：装好启用后留在当前页，不跳转打开对方 */
  stay?: boolean;
  /** 装好并启用后调用：调用方负责让位（收起首页）并打开对方 */
  onInstalled: () => void | Promise<void>;
}

export class CompanionInstallModal extends PaperModal {
  private spec: CompanionSpec;
  private broken: boolean;
  private stay: boolean;
  private onInstalled: () => void | Promise<void>;
  private busy = false;
  private stageEl!: HTMLElement;
  private installBtn!: HTMLButtonElement;
  private laterBtn!: HTMLButtonElement;
  private repoBtn!: HTMLButtonElement;

  constructor(opts: InstallModalOptions) {
    super(opts.app, 'bzhm-host-install-modal');
    this.spec = opts.spec;
    this.broken = !!opts.broken;
    this.stay = !!opts.stay;
    this.onInstalled = opts.onInstalled;
  }

  protected onOpen(): void {
    const contentEl = this.contentEl;
    contentEl.addClass('bzhm-host-ext');
    contentEl.style.setProperty('--hx-accent-base', COMPANION_COLOR[this.spec.id] || '#5f7f57');

    /* ---------- 头部：图标 + 名字 ---------- */
    const hero = contentEl.createDiv('bzhm-host-ext-hero');
    const iconBox = hero.createSpan('bzhm-host-ext-ic');
    setIcon(iconBox, this.spec.icon);
    const meta = hero.createDiv('bzhm-host-ext-meta');
    meta.createDiv({ cls: 'bzhm-host-ext-title', text: t(this.spec.entryName) });
    const isBz = this.spec.id === 'bz';
    meta.createDiv({
      cls: 'bzhm-host-ext-sub',
      text: this.broken
        ? (isBz
          ? t('{name} · BZ 系列主插件 · 安装不完整，重装一下', { name: this.spec.name })
          : t('{name} · 独立插件 · 安装不完整，重装一下', { name: this.spec.name }))
        : (isBz
          ? t('{name} · BZ 系列主插件', { name: this.spec.name })
          : t('{name} · 独立插件', { name: this.spec.name })),
    });

    /* ---------- 描述与说明 ---------- */
    contentEl.createEl('p', { cls: 'bzhm-host-ext-desc', text: companionDesc(this.spec) });
    contentEl.createEl('p', {
      cls: 'bzhm-host-ext-note',
      text: this.stay
        ? t('点下面的按钮会拉取最新版，装好并自动启用后回到工作台；GitHub 不通时会自动改走码云。')
        : isBz
          ? t('bz 需要从 GitHub 下载安装：点下面的按钮会拉取最新版，装好、自动启用并打开；GitHub 不通时会自动改走码云。')
          : t('已在 Obsidian 社区插件市场上架。不用跳出去找：点下面的按钮就会装好、自动启用并打开。'),
    });

    /* ---------- 阶段提示（安装时才出现） ---------- */
    this.stageEl = contentEl.createDiv('bzhm-host-ext-stage');
    this.stageEl.hidden = true;

    /* ---------- 动作 ---------- */
    const actions = contentEl.createDiv('bzhm-host-ext-actions');
    this.repoBtn = actions.createEl('button', { cls: 'bzhm-host-ext-repo', text: 'GitHub' });
    this.repoBtn.type = 'button';
    actions.createSpan({ cls: 'bzhm-host-ext-spacer' });
    this.laterBtn = actions.createEl('button', { cls: 'bzhm-host-ext-later', text: t('稍后') });
    this.laterBtn.type = 'button';
    this.installBtn = actions.createEl('button', {
      cls: 'bzhm-host-ext-install',
      text: this.stay
        ? (this.broken ? t('重新安装') : t('安装'))
        : (this.broken ? t('重新安装并打开') : t('安装并打开')),
    });
    this.installBtn.type = 'button';

    this.installBtn.onclick = () => void this.doInstall();
    this.laterBtn.onclick = () => this.close();
    this.repoBtn.onclick = () => window.open(companionRepoUrl(this.spec), '_blank');
  }

  protected onClose(): void {
    this.contentEl.empty();
  }

  private setStage(text: string, tone: 'info' | 'warn' | 'bad' = 'info'): void {
    this.stageEl.hidden = false;
    this.stageEl.setText(text);
    this.stageEl.toggleClass('is-warn', tone === 'warn');
    this.stageEl.toggleClass('is-bad', tone === 'bad');
  }

  private async doInstall(): Promise<void> {
    if (this.busy) return;
    this.busy = true;
    this.installBtn.disabled = true;
    this.laterBtn.disabled = true;
    this.repoBtn.disabled = true;
    this.installBtn.setText(t('安装中…'));
    this.setStage(t('获取最新版…'));
    try {
      const result = await installCompanion(this.app, this.spec, {
        onStage: (text) => this.setStage(text),
      });
      if (!result.enabled) {
        // 三件套已落盘，只是没能自动启用：说清去哪开，别把「装好了」说成「装失败」
        this.setStage(t('已装好 {v}，但没能自动启用：到「设置 → 第三方插件」里启用', { v: result.version }), 'warn');
        this.installBtn.setText(t('完成'));
        this.installBtn.disabled = false;
        this.installBtn.onclick = () => this.close();
        this.laterBtn.disabled = false;
        this.busy = false;
        return;
      }
      this.setStage(this.stay ? t('已装好，正在回到工作台…') : t('已装好，正在打开…'));
      this.close();
      await this.onInstalled();
    } catch (e) {
      const message = String((e as Error)?.message || e);
      this.setStage(t('安装失败：{err}', { err: message }), 'bad');
      this.installBtn.setText(t('重试'));
      this.installBtn.disabled = false;
      this.laterBtn.disabled = false;
      this.repoBtn.disabled = false;
      this.busy = false;
    }
  }
}

/* GitHub About 的中文原文（与 bz 首页入口同源，2026-12-01 对过）；英文同步一份 */
function companionDesc(spec: CompanionSpec): string {
  const en = locale() === 'en';
  switch (spec.id) {
    case 'bz-reader':
      return en
        ? 'Turn Obsidian into a place to read. Desktop and mobile, many formats (including PDF and comics), '
          + 'multilingual, AI anchored Q&A / whole-book Q&A / semantic search / knowledge base, offline '
          + 'text-to-speech, backlinks, stats. All data stays local.'
        : '把 Obsidian 变成一个能读书的地方。桌面端 + 移动端、多格式（包括 PDF，漫画），'
          + '多语言、AI 锚定追问 / 全书问答 / 语义搜索 / 知识库、离线听书、双链，统计，数据全部本地。';
    case 'bz-review':
      return en
        ? 'bz review hands card making and fixing to AI so you can focus on reading and reviewing. '
          + 'Built-in FSRS spaced repetition schedules by memory stability and fits parameters to your own '
          + 'review history. Fewer reviews, stronger recall.'
        : 'bz review 把制卡、整卡交给 AI，让你专注阅读与复习。'
          + '内置 FSRS 间隔重复算法，依据记忆稳定性动态排期，并按你的复习记录自适应拟合参数。'
          + '用更少的复习次数，记得更牢。';
    case 'bz-bill':
      return en
        ? 'An AI ledger that is faster, more accurate and understands you. Merchant recognition, '
          + 'disagreement flags, suggestions, screenshot quick-entry; income, categories, subscriptions '
          + 'and anomalies all covered.'
        : 'AI 记账本，更快、更准，更懂你。认商户、标注分歧、给建议、截图速记，'
          + '收支、分类、订阅与异常全掌握。';
    default:
      return t(spec.desc);
  }
}
