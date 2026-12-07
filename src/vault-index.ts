/**
 * 库内索引：一次扫描，之后只查内存。
 *
 * 契约（2026-12-07 冻结，界面侧只按这个签名调用）：
 *   const idx = new VaultIndex(app);
 *   idx.build()        // 首次扫描；已有索引直接返回条目数
 *   idx.invalidate()   // 库变更时置脏，下次 build/search 重建
 *   idx.search(q, 50)  // 返回按分数降序的命中，最多 limit 条
 *   idx.byPath(p) / idx.byName(n)
 *
 * 设计约束：
 * - 每篇只存一次 { path, name, dir, ext, kind, mtime }，不做 per-keystroke 的 vault 访问。
 * - search 只读内存数组，无 DOM、无格式化。
 * - 视频/音频/图片按扩展名判定，不额外扫盘。
 */
import type { App, TFile } from 'obsidian';

export type IndexKind = 'note' | 'image' | 'video' | 'audio' | 'pdf' | 'script' | 'file';

export interface IndexEntry {
  path: string;
  name: string;
  dir: string;
  ext: string;
  kind: IndexKind;
  mtime: number;
}

export interface SearchHit {
  entry: IndexEntry;
  score: number;
}

const KIND_BY_EXT: Record<string, IndexKind> = {
  md: 'note', markdown: 'note', canvas: 'note',
  png: 'image', jpg: 'image', jpeg: 'image', gif: 'image', webp: 'image', svg: 'image', bmp: 'image', avif: 'image',
  mp4: 'video', mov: 'video', mkv: 'video', webm: 'video', avi: 'video', m4v: 'video', flv: 'video', wmv: 'video',
  mp3: 'audio', wav: 'audio', m4a: 'audio', flac: 'audio', ogg: 'audio', aac: 'audio',
  pdf: 'pdf',
  js: 'script',
};

export function kindOfExt(ext: string): IndexKind {
  return KIND_BY_EXT[ext.toLowerCase()] || 'file';
}

function splitPath(path: string): { dir: string; name: string; ext: string } {
  const slash = path.lastIndexOf('/');
  const dir = slash >= 0 ? path.slice(0, slash) : '';
  const name = slash >= 0 ? path.slice(slash + 1) : path;
  const dot = name.lastIndexOf('.');
  const ext = dot > 0 ? name.slice(dot + 1).toLowerCase() : '';
  return { dir, name, ext };
}

export class VaultIndex {
  private app: App;
  private entries: IndexEntry[] = [];
  private byPathMap = new Map<string, IndexEntry>();
  private byNameMap = new Map<string, IndexEntry>();
  private lower: string[] = [];
  private built = false;

  constructor(app: App) {
    this.app = app;
  }

  get size(): number {
    return this.entries.length;
  }

  get isBuilt(): boolean {
    return this.built;
  }

  build(force = false): number {
    if (this.built && !force) return this.entries.length;
    const files = this.app.vault.getFiles();
    const entries: IndexEntry[] = new Array(files.length);
    for (let i = 0; i < files.length; i++) {
      const f: TFile = files[i];
      const { dir, name, ext } = splitPath(f.path);
      entries[i] = { path: f.path, name, dir, ext, kind: kindOfExt(ext), mtime: f.stat?.mtime || 0 };
    }
    this.entries = entries;
    this.byPathMap.clear();
    this.byNameMap.clear();
    this.lower = new Array(entries.length);
    for (let i = 0; i < entries.length; i++) {
      const e = entries[i];
      this.byPathMap.set(e.path, e);
      const key = e.name.toLowerCase();
      if (!this.byNameMap.has(key)) this.byNameMap.set(key, e);
      this.lower[i] = (key + '\u0000' + e.path.toLowerCase());
    }
    this.built = true;
    return entries.length;
  }

  invalidate(): void {
    this.built = false;
  }

  byPath(path: string): IndexEntry | null {
    this.build();
    return this.byPathMap.get(path) || null;
  }

  byName(name: string): IndexEntry | null {
    this.build();
    const hit = this.byNameMap.get(name.toLowerCase());
    if (hit) return hit;
    // 不带扩展名的名字也认：读书.md → 读书
    const hit2 = this.byNameMap.get(`${name.toLowerCase()}.md`);
    return hit2 || null;
  }

  /** 子串打分：名字前缀 > 名字包含 > 路径包含；同一层里短名优先。 */
  search(query: string, limit = 50): SearchHit[] {
    this.build();
    const q = query.trim().toLowerCase();
    if (!q) return [];
    const hits: SearchHit[] = [];
    const push = (i: number, score: number) => hits.push({ entry: this.entries[i], score });
    for (let i = 0; i < this.entries.length; i++) {
      const row = this.lower[i];
      const at = row.indexOf(q);
      if (at < 0) continue;
      const nameLen = this.entries[i].name.length;
      const inName = at < nameLen;
      let score = inName ? (at === 0 ? 100 : 60) : 20;
      score -= Math.min(20, nameLen / 8);
      score += Math.min(10, q.length);
      push(i, score);
    }
    hits.sort((a, b) => b.score - a.score || a.entry.name.length - b.entry.name.length);
    return limit > 0 ? hits.slice(0, limit) : hits;
  }
}

export function debounce<T extends (...args: never[]) => void>(fn: T, ms: number): T & { cancel(): void } {
  let timer = 0;
  const wrapped = ((...args: never[]) => {
    window.clearTimeout(timer);
    timer = window.setTimeout(() => fn(...args), ms);
  }) as T & { cancel(): void };
  wrapped.cancel = () => window.clearTimeout(timer);
  return wrapped;
}
