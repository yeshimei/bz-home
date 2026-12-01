/**
 * 入口注册表：Home 不内置任何域，只收「别人给的入口」。
 *
 * 两个来源：
 *  1. 自动发现——启动时扫一遍 Obsidian 命令表，把各插件注册的 `*-open` 类命令
 *     （bz 的 21 个域入口就是这样来的）收成入口；
 *  2. 主动注册——其他插件通过全局桥 `window.bzHome.register(...)` 把自己的入口
 *     （图标 / 名称 / 命令或回调）交给 Home。
 *
 * 注册表只管「收」，不碰 DOM；记不住「用户隐藏了哪些」由插件数据层负责。
 */

export interface BzHomeEntry {
  /** 唯一 id（自动发现用命令 id；外部注册用对方给的 id） */
  id: string;
  name: string;
  /** lucide 图标名；缺省 box */
  icon?: string;
  /** 图标颜色（bz 首页按域色着色；缺省紫） */
  color?: string;
  /** 副标题：一句话说这个入口是干嘛的 */
  desc?: string;
  /** 点击执行的命令 id（与 run 二选一；都有时优先 run） */
  command?: string;
  /** 点击执行的回调（同进程插件可直接给函数） */
  run?: () => void | Promise<void>;
  /** 来源标签：bz / 插件 id / 手动 */
  owner?: string;
  /** 排序权重（小的在前；缺省按名称） */
  order?: number;
}

/** 自动发现时的命令判定：插件注册的「打开」类命令（核心命令不收） */
function looksLikeEntryCommand(bare: string): boolean {
  if (!(bare === 'open' || /-open$/.test(bare) || /^open-/.test(bare))) return false;
  if (/settings|setup|guide|changelog|help|vault|sandbox|another/i.test(bare)) return false;
  return true;
}

export class EntryRegistry {
  private entries = new Map<string, BzHomeEntry>();
  private hidden = new Set<string>();

  /** 主动注册（重复 id 覆盖；owner 可用于分组/清理） */
  register(entry: BzHomeEntry): void {
    if (!entry?.id || !entry.name) return;
    this.entries.set(entry.id, {
      icon: 'box',
      ...entry,
      owner: entry.owner || 'external',
    });
  }

  unregister(id: string): void {
    this.entries.delete(id);
  }

  unregisterByOwner(owner: string): void {
    for (const [id, e] of [...this.entries]) {
      if (e.owner === owner) this.entries.delete(id);
    }
  }

  has(id: string): boolean {
    return this.entries.has(id);
  }

  /** 全部入口（按 order / 名称排序，隐藏项不出现） */
  list(): BzHomeEntry[] {
    const all = [...this.entries.values()].filter((e) => !this.hidden.has(e.id));
    all.sort((a, b) => {
      const oa = a.order ?? 999;
      const ob = b.order ?? 999;
      if (oa !== ob) return oa - ob;
      return a.name.localeCompare(b.name, 'zh-Hans-CN');
    });
    return all;
  }

  /** 含隐藏项（设置/管理界面用） */
  all(): BzHomeEntry[] {
    return [...this.entries.values()];
  }

  isHidden(id: string): boolean {
    return this.hidden.has(id);
  }

  setHidden(id: string, hidden: boolean): void {
    if (hidden) this.hidden.add(id);
    else this.hidden.delete(id);
  }

  hiddenIds(): string[] {
    return [...this.hidden];
  }

  restoreHidden(ids: string[] | undefined): void {
    this.hidden = new Set(Array.isArray(ids) ? ids.map(String) : []);
  }

  /**
   * 从 Obsidian 命令表自动收入口。
   * 只收「已装插件」注册的「打开」类命令（核心命令的前缀不在插件清单里，天然排除），
   * 已注册的同 id 不覆盖（外部注册优先）；`exclude` 里的命令（内置配套插件）不重复收。
   */
  discover(app: unknown, exclude?: ReadonlySet<string>): number {
    const a = app as {
      commands?: { commands?: Record<string, unknown> };
      plugins?: { manifests?: Record<string, unknown> };
    };
    const commands = a?.commands?.commands;
    const manifests = a?.plugins?.manifests ?? {};
    const pluginIds = new Set(Object.keys(manifests));
    if (!commands || typeof commands !== 'object') return 0;
    let added = 0;
    for (const [id, raw] of Object.entries(commands)) {
      if (exclude?.has(id)) continue;
      const cmd = raw as { name?: string; icon?: string } | null;
      if (!cmd || typeof cmd.name !== 'string') continue;
      const sep = id.indexOf(':');
      if (sep <= 0) continue; // 没有插件前缀 = 核心命令
      const prefix = id.slice(0, sep);
      if (!pluginIds.has(prefix)) continue;
      if (prefix === 'bz-home') continue; // 不收自己
      const bare = id.slice(sep + 1);
      if (!looksLikeEntryCommand(bare)) continue;
      if (this.entries.has(id)) continue;
      this.register({
        id,
        name: cmd.name,
        icon: cmd.icon || 'box',
        desc: `来自 ${prefix}`,
        command: id,
        owner: prefix,
        order: 100,
      });
      added++;
    }
    return added;
  }
}

/** 全局桥：其他插件在 onload 里拿到 Home 插件实例后用 */
export interface BzHomeBridge {
  version: 1;
  register(entry: BzHomeEntry): void;
  unregister(id: string): void;
  unregisterOwner(owner: string): void;
  list(): BzHomeEntry[];
  open(): void;
}

export const BRIDGE_KEY = 'bzHome';
