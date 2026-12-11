/**
 * 时间线的会话缓存 + 后台汇入。
 *
 * 面板永远不等数据：打开时先画现有内容（或「正在汇入…」），
 * 采集器在后台按域并行算，哪个域先算完就先并进来，算完一个补一段。
 */
import type { App } from 'obsidian';
import type { PanelTimelineItem } from '../panel';
import { t } from '../i18n';
import {
  collectTimeline,
  dayKeyOf,
  dayStartOf,
  DOMAIN_META,
  TIMELINE_DOMAINS,
  type TimelineDomain,
  type TimelineDomainEvent,
} from './collect';

const DAY_MS = 86400000;
const TTL_MS = 5 * 60 * 1000;

export interface TimelineStoreOptions {
  days: () => number;
  /** 用户点「清空记录」的时刻：早于它的动作不再显示 */
  clearedAt: () => number;
  /** 时间线有变化（汇入中 / 新数据 / 算完） */
  onChange: () => void;
}

interface TimelineView {
  items: PanelTimelineItem[];
  hot: number;
}

export class TimelineStore {
  private readonly app: App;
  private readonly opts: TimelineStoreOptions;
  private readonly byDomain = new Map<string, TimelineDomainEvent[]>();

  private version = 0;
  private pending = new Set<TimelineDomain>();
  private inflight: Promise<void> | null = null;
  private runAt = 0;
  private doneAt = 0;
  private failed = 0;
  private dirty = true;
  private runDay = '';
  private disposed = false;

  private viewKey = '';
  private view: TimelineView = { items: [], hot: 0 };
  private emitQueued = false;

  constructor(app: App, opts: TimelineStoreOptions) {
    this.app = app;
    this.opts = opts;
  }

  /** 有任意域的数据（含窗口外被过滤掉的旧动作） */
  get hasData(): boolean {
    return this.byDomain.size > 0;
  }

  /** 至少完整跑过一轮 */
  get hasRun(): boolean {
    return this.doneAt > 0;
  }

  get isPending(): boolean {
    return this.pending.size > 0;
  }

  get isError(): boolean {
    return this.failed > 0 && !this.hasData;
  }

  /** 汇入进度：已完成域 / 总域 */
  get progressText(): string {
    if (!this.isPending) return '';
    return `${TIMELINE_DOMAINS.length - this.pending.size}/${TIMELINE_DOMAINS.length}`;
  }

  /** 面板显示时催一次：会话里有缓存就直接用，没有才在后台算 */
  kick(): void {
    if (this.disposed || this.inflight) return;
    const now = Date.now();
    if (!this.dirty && this.doneAt && now - this.runAt < TTL_MS && dayKeyOf(now) === this.runDay) return;
    void this.refresh(false);
  }

  /** 数据可能变了：下一轮面板显示 / 可见重算时再读，不在打字过程中反复扫盘 */
  invalidate(): void {
    this.dirty = true;
  }

  /**
   * 后台采集。force=true 时忽略 TTL（关闭面板后再次打开、设置变更、点过入口）。
   * 同一时刻只跑一轮；正在跑时返回同一 Promise。
   */
  refresh(force = false): Promise<void> {
    if (this.disposed) return Promise.resolve();
    if (this.inflight) return this.inflight;

    const now = Date.now();
    const today = dayKeyOf(now);
    if (!force && !this.dirty && this.doneAt && now - this.runAt < TTL_MS && today === this.runDay) {
      return Promise.resolve();
    }

    this.dirty = false;
    this.runAt = now;
    this.runDay = today;
    this.failed = 0;
    this.pending = new Set(TIMELINE_DOMAINS);
    this.emitSoon();

    this.inflight = this.run(now).finally(() => {
      this.inflight = null;
    });
    return this.inflight;
  }

  private async run(now: number): Promise<void> {
    try {
      await collectTimeline(this.app, { days: this.opts.days(), now }, (domain, events) => {
        if (this.disposed) return;
        this.pending.delete(domain);
        if (events.length) this.byDomain.set(domain, events);
        else this.byDomain.delete(domain);
        this.version += 1;
        this.emitSoon();
      });
      if (this.disposed) return;
      this.pending.clear();
      this.doneAt = Date.now();
      this.version += 1;
      this.emitSoon();
    } catch {
      if (this.disposed) return;
      this.failed += 1;
      this.pending.clear();
      this.emitSoon();
    }
  }

  /** 当前窗口内的面板条目（时间倒序；窗口内全给，保证算到就补得进来） */
  items(): PanelTimelineItem[] {
    return this.currentView().items;
  }

  /** 今天有动作的域数 */
  hotCount(): number {
    return this.currentView().hot;
  }

  /** 清空 / 改保留范围后让视图立即按新口径重算 */
  refreshView(): void {
    this.viewKey = '';
    this.emitSoon();
  }

  dispose(): void {
    this.disposed = true;
    this.pending.clear();
    this.byDomain.clear();
  }

  private currentView(now = Date.now()): TimelineView {
    const days = this.opts.days();
    const cleared = this.opts.clearedAt();
    const key = `${this.version}|${dayKeyOf(now)}|${days}|${cleared}`;
    if (key === this.viewKey) return this.view;

    const since = dayStartOf(now) - (days - 1) * DAY_MS;
    const todayStart = dayStartOf(now);
    const seen = new Set<string>();
    const flat: TimelineDomainEvent[] = [];
    for (const list of this.byDomain.values()) {
      for (const event of list) {
        if (event.ts < since || event.ts <= cleared || event.ts > now + DAY_MS) continue;
        const id = `${event.domain}|${event.ts}|${event.text}`;
        if (seen.has(id)) continue;
        seen.add(id);
        flat.push(event);
      }
    }
    flat.sort((a, b) => b.ts - a.ts);

    const hot = new Set(flat.filter((e) => e.ts >= todayStart).map((e) => e.domain)).size;
    const items: PanelTimelineItem[] = flat.map((event) => {
      const date = new Date(event.ts);
      const dayStart = dayStartOf(event.ts);
      const day = dayStart === todayStart ? t('今天') : this.dayLabel(event.ts, todayStart);
      const meta = DOMAIN_META[event.domain] || { name: event.domain, color: 'var(--accent)' };      return {
        day,
        time: `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`,
        name: t(meta.name),
        title: event.text,
        sub: '',
        color: meta.color,
        at: event.ts,
        key: `${event.domain}|${event.ts}|${event.text}`,
      };
    });

    this.viewKey = key;
    this.view = { items, hot };
    return this.view;
  }

  private dayLabel(ts: number, todayStart: number): string {
    if (dayStartOf(ts) === todayStart - DAY_MS) return t('昨天');
    const d = new Date(ts);
    return `${d.getMonth() + 1}.${d.getDate()}`;
  }

  private emitSoon(): void {
    if (this.emitQueued || this.disposed) return;
    this.emitQueued = true;
    void Promise.resolve().then(() => {
      this.emitQueued = false;
      if (!this.disposed) this.opts.onChange();
    });
  }
}
