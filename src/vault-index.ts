/**
 * 库内索引：一次扫描，之后只查内存。
 *
 * 契约（2026-12-07 冻结，界面侧只按这个签名调用）：
 *   const idx = new VaultIndex(app);
 *   idx.build()        // 首次扫描；已有索引且未置脏时 O(1) 返回条目数
 *   idx.invalidate()   // 库变更时置脏，下次 build/search 重建
 *   idx.search(q, 50)  // 返回按分数降序的命中，最多 limit 条
 *   idx.byPath(p) / idx.byName(n)
 *
 * 设计约束：
 * - 构造入参只要求最小结构化接口 getFiles()，不直接依赖 Obsidian App 运行时；
 *   Obsidian App 结构上满足（app.vault.getFiles()），可直接传入而不报错。
 * - 每篇只存一次 { path, name, dir, ext, kind, mtime }，不做 per-keystroke 的库访问。
 * - search 只读内存数组，无 DOM、无格式化。
 * - 视频/音频/图片按扩展名判定，不额外扫盘。
 */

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

/** 最小文件结构：与 Obsidian TFile 结构兼容，stat 可缺省。 */
export interface IndexFileStat {
  mtime?: number;
}

export interface IndexFile {
  path: string;
  stat?: IndexFileStat;
}

/** 最小数据源：只需要能列出文件。 */
export interface IndexSource {
  getFiles(): IndexFile[];
}

/**
 * 构造入参：Obsidian App（取 app.vault.getFiles()）或直接实现 getFiles() 的对象。
 * 类型为结构化接口，不 import obsidian 运行时类型。
 */
export type IndexHost = { vault: IndexSource } | IndexSource;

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

function splitPath(path: string): { dir: string; name: string; ext: string; base: string } {
  const slash = path.lastIndexOf('/');
  const dir = slash >= 0 ? path.slice(0, slash) : '';
  const name = slash >= 0 ? path.slice(slash + 1) : path;
  const dot = name.lastIndexOf('.');
  const ext = dot > 0 ? name.slice(dot + 1).toLowerCase() : '';
  const base = dot > 0 ? name.slice(0, dot) : name;
  return { dir, name, ext, base };
}

interface InternalHit {
  entry: IndexEntry;
  score: number;
  tier: number;
  nameLen: number;
  depth: number;
  pathLen: number;
}

export class VaultIndex {
  private source: IndexSource;
  private entries: IndexEntry[] = [];
  private nameLower: string[] = [];
  private pathLower: string[] = [];
  private pathDepth: number[] = [];
  private byPathMap = new Map<string, IndexEntry>();
  private byNameMap = new Map<string, IndexEntry>();
  private byBaseNameMap = new Map<string, IndexEntry>();
  private built = false;
  private dirty = false;

  constructor(host: IndexHost) {
    this.source = 'vault' in host ? host.vault : host;
  }

  get size(): number {
    return this.entries.length;
  }

  get isBuilt(): boolean {
    return this.built;
  }

  /**
   * 扫描建索引。已构建且未置脏时直接返回条目数（O(1)）；
   * force = true 强制重建。
   */
  build(force = false): number {
    if (this.built && !force && !this.dirty) return this.entries.length;

    const files = this.source.getFiles();
    const count = files.length;
    const entries: IndexEntry[] = new Array<IndexEntry>(count);
    const nameLower = new Array<string>(count);
    const pathLower = new Array<string>(count);
    const pathDepth = new Array<number>(count);
    const byPathMap = new Map<string, IndexEntry>();
    const byNameMap = new Map<string, IndexEntry>();
    const byBaseNameMap = new Map<string, IndexEntry>();

    for (let i = 0; i < count; i++) {
      const f = files[i];
      const { dir, name, ext, base } = splitPath(f.path);
      const entry: IndexEntry = {
        path: f.path,
        name,
        dir,
        ext,
        kind: kindOfExt(ext),
        mtime: f.stat?.mtime || 0,
      };
      entries[i] = entry;
      nameLower[i] = name.toLowerCase();
      pathLower[i] = f.path.toLowerCase();
      pathDepth[i] = dir === '' ? 0 : dir.split('/').length;
      byPathMap.set(entry.path, entry);
      const nameKey = nameLower[i];
      if (!byNameMap.has(nameKey)) byNameMap.set(nameKey, entry);
      const baseKey = base.toLowerCase();
      if (!byBaseNameMap.has(baseKey)) byBaseNameMap.set(baseKey, entry);
    }

    this.entries = entries;
    this.nameLower = nameLower;
    this.pathLower = pathLower;
    this.pathDepth = pathDepth;
    this.byPathMap = byPathMap;
    this.byNameMap = byNameMap;
    this.byBaseNameMap = byBaseNameMap;
    this.built = true;
    this.dirty = false;
    return count;
  }

  /** 库发生 create/delete/rename 后置脏；下次 build/search 自动重建。 */
  invalidate(): void {
    this.dirty = true;
    this.built = false;
  }

  byPath(path: string): IndexEntry | null {
    this.build();
    return this.byPathMap.get(path) || null;
  }

  byName(name: string): IndexEntry | null {
    this.build();
    const q = name.trim().toLowerCase();
    if (!q) return null;
    // 先按完整文件名（含扩展名），再按去掉扩展名的基础名认。
    return this.byNameMap.get(q) || this.byBaseNameMap.get(q) || null;
  }

  /**
   * 内存搜索。空查询返回空数组（界面自行决定空态文案）。
   * 优先级：名称前缀 > 名称包含 > 路径包含；同档内短名优先，
   * 同名多文件按路径层级浅深（层级少在前）、路径长短排序。
   */
  search(query: string, limit = 50): SearchHit[] {
    this.build();
    const q = query.trim().toLowerCase();
    if (!q) return [];

    const n = this.entries.length;
    const hits: InternalHit[] = [];
    for (let i = 0; i < n; i++) {
      const nl = this.nameLower[i];
      let tier = 0;
      const atName = nl.indexOf(q);
      if (atName === 0) tier = 3;
      else if (atName > 0) tier = 2;
      else if (this.pathLower[i].indexOf(q) >= 0) tier = 1;
      if (tier === 0) continue;

      const e = this.entries[i];
      hits.push({
        entry: e,
        score: tier * 100,
        tier,
        nameLen: e.name.length,
        depth: this.pathDepth[i],
        pathLen: e.path.length,
      });
    }

    hits.sort((a, b) =>
      b.tier - a.tier ||
      a.nameLen - b.nameLen ||
      a.depth - b.depth ||
      a.pathLen - b.pathLen ||
      a.entry.path.localeCompare(b.entry.path),
    );

    const lim = limit > 0 ? limit : hits.length;
    return hits.slice(0, lim).map(h => ({ entry: h.entry, score: h.score }));
  }
}

/** 通用防抖；定时器走全局 setTimeout，不绑死 window。 */
export function debounce<T extends (...args: never[]) => void>(fn: T, ms: number): T & { cancel(): void } {
  let timer: number | undefined;
  const clear = () => {
    if (timer !== undefined) {
      window.clearTimeout(timer);
      timer = undefined;
    }
  };
  const wrapped = ((...args: never[]) => {
    clear();
    timer = window.setTimeout(() => {
      timer = undefined;
      fn(...args);
    }, ms);
  }) as T & { cancel(): void };
  wrapped.cancel = clear;
  return wrapped;
}
