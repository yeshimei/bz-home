/* ============================================================
 * bz home · 工作台 · 数据服务（五域 provider 的聚合与动作总线）
 *
 * - load()：并发读读书 / 复习 / 记账 / BZ 工具 + 授权态，再带着它们算首页概览
 * - act()：把组件动作转给对应域 provider，成功后写时间线并刷新
 * - 任何域读取抛错只影响该域（status:error），不拖垮其它域
 * ============================================================ */
import type { App } from 'obsidian';
import type {
  ActionResult,
  Domain,
  WorkbenchData,
  WorkbenchEntitlement,
  WorkbenchServices,
} from './types';
import { emptyReaderSnap, loadReader, actReader } from './provider-reader';
import { emptyReviewSnap, loadReview, actReview } from './provider-review';
import { emptyBillSnap, loadBill, actBill } from './provider-bill';
import { emptySyncSnap, loadSync, actSync } from './provider-sync';
import { emptyHomeSnap, loadHome, actHome, snapshotHomeMem, toPomodoroLive } from './provider-home';
import { bzLink, readerLink } from './links';
import { emptyBzSnap, loadBz, actBz } from './provider-bz';
import { emptyEntitlement, loadEntitlement } from './entitlement';
import type { HomePersist } from './provider-home';

export interface ServiceOptions {
  app: unknown;
  copyText?: (text: string) => Promise<void> | void;
  runCommand?: (id: string) => boolean;
  now?: () => number;
  openEntry?: (entryId: string) => void;
  toast?: (msg: string) => void;
  log?: (domain: Domain, text: string) => void;
  openUrl?: (url: string) => void;
  /** 首页倒计时（工作台自带）的落盘回调（宿主写入副本 data.home 并保存） */
  homeState?: { save?: (state: HomePersist) => void };
  /** bz home 自身是不是赞助人激活（宿主从 activationInfo 传；缺省按否） */
  patron?: () => boolean;
  /** 外部注入的固定授权态（测试用；提供后不再读各插件 data.json） */
  entitlement?: WorkbenchEntitlement;
}

function emptyData(at = 0): WorkbenchData {
  return {
    reader: emptyReaderSnap('empty'),
    review: emptyReviewSnap('empty'),
    bill: emptyBillSnap('empty'),
    sync: emptySyncSnap('empty'),
    home: emptyHomeSnap('empty'),
    bz: emptyBzSnap('empty'),
    loadedAt: at,
  };
}

export class WorkbenchService implements WorkbenchServices {
  private opts: ServiceOptions;
  private data: WorkbenchData;
  private ent: WorkbenchEntitlement;
  private inflight: Promise<WorkbenchData> | null = null;
  private listeners = new Set<(d: WorkbenchData, changed: Domain[]) => void>();
  private reloadChain: Promise<void> = Promise.resolve();
  private now: () => number;

  constructor(opts: ServiceOptions) {
    this.opts = opts;
    this.now = opts.now || (() => Date.now());
    this.ent = opts.entitlement ?? emptyEntitlement();
    this.data = emptyData(this.now());
  }

  /** 最近一次读到的快照（未加载前是五域空快照） */
  snapshot(): WorkbenchData {
    return this.data;
  }

  /** 最近一次读到的授权态（组件解锁用） */
  entitlement(): WorkbenchEntitlement {
    return this.ent;
  }

  subscribe(fn: (d: WorkbenchData, changed: Domain[]) => void): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  private deps() {
    const app = this.opts.app as App;
    return {
      app: app as unknown,
      copyText: this.opts.copyText,
      runCommand: this.opts.runCommand,
      now: this.now,
    };
  }

  /** 读取五域 + 授权态；并发调用复用同一次读取 */
  load(): Promise<WorkbenchData> {
    if (this.inflight) return this.inflight;
    const deps = this.deps();
    const p = (async () => {
      const entP: Promise<WorkbenchEntitlement> = this.opts.entitlement
        ? Promise.resolve(this.opts.entitlement)
        : loadEntitlement(this.opts.app, {
          patron: this.opts.patron ? this.opts.patron() === true : false,
          now: this.now(),
        }).catch(() => emptyEntitlement());
      const [reader, review, bill, sync, bz, ent] = await Promise.all([
        loadReader(deps).catch((e: unknown) => emptyReaderSnap('error', msgOf(e))),
        loadReview(deps).catch((e: unknown) => emptyReviewSnap('error', msgOf(e))),
        loadBill(deps).catch((e: unknown) => emptyBillSnap('error', msgOf(e))),
        loadSync(deps).catch((e: unknown) => emptySyncSnap('error', msgOf(e))),
        loadBz(deps).catch((e: unknown) => emptyBzSnap('error', msgOf(e))),
        entP,
      ]);
      const home = await loadHome(deps, { reader, review, bill }).catch((e: unknown) => emptyHomeSnap('error', msgOf(e)));
      this.ent = ent;
      this.data = { reader, review, bill, sync, home, bz, loadedAt: this.now() };
      this.notify(['reader', 'review', 'bill', 'sync', 'home', 'bz']);
      return this.data;
    })();
    this.inflight = p;
    void p.finally(() => { if (this.inflight === p) this.inflight = null; });
    return p;
  }

  refresh(): Promise<void> {
    return this.load().then(() => undefined);
  }

  private notify(changed: Domain[]): void {
    for (const fn of this.listeners) {
      try { fn(this.data, changed); } catch { /* 单个订阅者出错不影响其它 */ }
    }
  }

  /** 仅重读指定域（外加依赖它的域），并按变更域通知视图只重挂受影响卡片 */
  private reloadDomains(domains: Domain[]): Promise<void> {
    const next = this.reloadChain.then(async () => {
      const deps = this.deps();
      const set = new Set<Domain>(domains);
      /* 首页概览是读书 / 复习 / 记账的汇总；首页待办 / 速记联动 bz 备忘录 */
      const has = (x: Domain): boolean => set.has(x);
      const need: Record<Domain, boolean> = {
        reader: has('reader'),
        review: has('review'),
        bill: has('bill'),
        sync: has('sync'),
        bz: has('bz') || has('home'),
        home: has('home') || has('reader') || has('review') || has('bill'),
      };
      const [reader, review, bill, sync, bz] = await Promise.all([
        need.reader ? loadReader(deps).catch((e: unknown) => emptyReaderSnap('error', msgOf(e))) : this.data.reader,
        need.review ? loadReview(deps).catch((e: unknown) => emptyReviewSnap('error', msgOf(e))) : this.data.review,
        need.bill ? loadBill(deps).catch((e: unknown) => emptyBillSnap('error', msgOf(e))) : this.data.bill,
        need.sync ? loadSync(deps).catch((e: unknown) => emptySyncSnap('error', msgOf(e))) : this.data.sync,
        need.bz ? loadBz(deps).catch((e: unknown) => emptyBzSnap('error', msgOf(e))) : this.data.bz,
      ]);
      const home = need.home
        ? await loadHome(deps, { reader, review, bill }).catch((e: unknown) => emptyHomeSnap('error', msgOf(e)))
        : this.data.home;
      this.data = { reader, review, bill, sync, home, bz, loadedAt: this.now() };
      const changed: Domain[] = [];
      if (need.reader) changed.push('reader');
      if (need.review) changed.push('review');
      if (need.bill) changed.push('bill');
      if (need.sync) changed.push('sync');
      if (need.home) changed.push('home');
      if (need.bz) changed.push('bz');
      this.notify(changed);
    });
    this.reloadChain = next.catch(() => undefined);
    return next;
  }

  async act(domain: Domain, action: string, payload?: Record<string, unknown>): Promise<ActionResult> {
    const deps = this.deps();
    let res: ActionResult;
    try {
      if (domain === 'reader') res = await actReader(deps, action, payload);
      else if (domain === 'review') res = await actReview(deps, action, payload);
      else if (domain === 'bill') res = await actBill(deps, action, payload);
      else if (domain === 'sync') res = await actSync(deps, action, payload);
      else if (domain === 'bz') res = await actBz(deps, action, payload);
      else {
        res = await actHome(deps, action, payload, this.data);
        if (res.ok && action !== 'launch') {
          try { this.opts.homeState?.save?.(snapshotHomeMem()); } catch { /* 落盘失败不影响本次动作 */ }
        }
      }
    } catch (e: unknown) {
      res = { ok: false, message: msgOf(e) };
    }
    if (res.ok) {
      if (res.message && this.opts.toast) this.opts.toast(res.message);
      const changed: Domain[] = domain === 'home' ? ['home', 'bz'] : [domain];
      await this.reloadDomains(changed);
    } else if (res.message && this.opts.toast) {
      this.opts.toast(res.message);
    }
    return res;
  }

  openEntry(entryId: string): void {
    this.opts.openEntry?.(entryId);
  }

  toast(message: string): void {
    this.opts.toast?.(message);
  }

  log(domain: Domain, text: string): void {
    this.opts.log?.(domain, text);
  }

  openUrl(url: string): void {
    this.opts.openUrl?.(url);
  }

  /** bz-reader 朗读实时状态（工作台听书卡轮询） */
  readerTts() {
    const api = readerLink(this.opts.app);
    if (!api?.ttsState) return null;
    try {
      const st = api.ttsState();
      const rate = api.getTtsRate ? api.getTtsRate() : 1;
      const bookId = typeof st?.bookId === 'string' ? st.bookId : undefined;
      const chapterTitle = typeof st?.chapterTitle === 'string' ? st.chapterTitle : undefined;
      return {
        speaking: st?.speaking === true,
        rate: Number.isFinite(rate) ? rate : 1,
        ...(bookId ? { bookId } : {}),
        ...(chapterTitle ? { chapterTitle } : {}),
      };
    } catch {
      return null;
    }
  }

  /** bz 番茄钟实时快照（工作台番茄钟卡秒级轮询，与 bz 本体同一个计时器） */
  pomodoroLive() {
    const api = bzLink(this.opts.app);
    try {
      const live = api?.pomodoro?.snapshot ? api.pomodoro.snapshot() : null;
      return live ? toPomodoroLive(live) : null;
    } catch {
      return null;
    }
  }
}

function msgOf(e: unknown): string {
  if (e instanceof Error && e.message) return e.message;
  return typeof e === 'string' ? e : '未知错误';
}