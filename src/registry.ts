/**
 * 入口注册表：Home 不内置任何域，只收「别人给的入口」。
 *
 * 两个来源：
 *  1. 自动发现——启动时扫一遍 Obsidian 命令表，把各插件注册的 `*-open` 类命令
 *     （bz 的域入口就是这样来的，`bz-diary-open` 这种扁平写法也认）收成入口；
 *  2. 主动注册——其他插件通过全局桥 `window.bzHome.register(...)` 把自己的入口
 *     （图标 / 名称 / 命令或回调）交给 Home。
 *
 * 注册表只管「收」，不碰 DOM；记不住「用户隐藏了哪些」由插件数据层负责。
 */

import { FALLBACK_ORDER, KNOWN_ENTRIES, SKIP_COMMANDS, knownOf } from './known';

export type EntryTargetKind =
  | 'command'
  | 'note'
  | 'file'
  | 'image'
  | 'video'
  | 'audio'
  | 'link'
  | 'script'
  | 'entry';

/** 点击入口后去哪：命令、库内文件、外链、一段脚本，或 registry 里的另一个入口 */
export interface EntryTarget {
  kind: EntryTargetKind;
  /** command 用 */
  command?: string;
  /** 库内文件（note/file/image/video/audio/script）用，路径相对库根 */
  path?: string;
  /** link 用 */
  url?: string;
  /** entry 用：registry 入口 id（图标「链接至 bz 功能」只存它，不存命令名） */
  entryId?: string;
}

/**
 * 缩略形态图标（图标区 / 状态栏 / 页眉图标）的自定义链接。
 * 缺省（未存这条）= 点击打开本副本的入口面板；存了之后点击执行该目标。
 * 名称 / 图标留空时按目标推导：命令取命令名与命令图标，文件按类型给。
 */
export interface IconLink {
  target: EntryTarget;
  /** 自定义名称；缺省按目标推导 */
  name?: string;
  /** 自定义图标名；缺省按目标类型推导 */
  icon?: string;
}

/** 外部插件 / 手改 data.json 传来的图标链接不可信，先收口成合法结构 */
export function normalizeIconLink(value: unknown): IconLink | undefined {
  if (!value || typeof value !== 'object') return undefined;
  const raw = value as Partial<IconLink>;
  const target = raw.target;
  if (!target || typeof target !== 'object' || !isEntryTargetKind(target.kind)) return undefined;
  // 指向 registry 入口的链接没有入口 id 就等于没有目标，别留下一条点不动的图标
  if (target.kind === 'entry' && !(typeof target.entryId === 'string' && target.entryId.trim())) {
    return undefined;
  }
  const clean: IconLink = { target };
  if (typeof raw.name === 'string' && raw.name.trim()) clean.name = raw.name.trim();
  if (typeof raw.icon === 'string' && raw.icon.trim()) clean.icon = raw.icon.trim();
  return clean;
}

const TARGET_KINDS = new Set<string>([
  'command', 'note', 'file', 'image', 'video', 'audio', 'link', 'script', 'entry',
]);

/** 外部插件 / 手改 data.json 传来的 kind 不可信，入口渲染前先收口 */
export function isEntryTargetKind(value: unknown): value is EntryTargetKind {
  return typeof value === 'string' && TARGET_KINDS.has(value);
}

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
  /** 副标题明确留空：不再回退到路径 / 链接 */
  hideDesc?: boolean;
  /** 点击执行的命令 id（与 run 二选一；都有时优先 run） */
  command?: string;
  /** 点击执行的回调（同进程插件可直接给函数） */
  run?: () => void | Promise<void>;
  /** 内容入口：命令 / 笔记 / 文件 / 链接 / 脚本（有 target 时优先于 command） */
  target?: EntryTarget;
  /** 来源标签：bz / 插件 id / 手动 */
  owner?: string;
  /** 排序权重（小的在前；缺省按名称） */
  order?: number;
}

/** 自动发现时的命令判定：插件注册的「打开」类命令（核心命令不收） */
function looksLikeEntryCommand(bare: string): boolean {
  if (!(bare === 'open' || /-open$/.test(bare) || /^open-/.test(bare))) return false;
  // 报告 / 分析 / 统计 / 练习 这类是某个域的子入口，不是首页上的一行
  if (/(^|-)(quiz|report|analysis|stats|checkup|guide|changelog|help|sandbox|another)(-|$)/i.test(bare)) return false;
  // 设置面板是 bz 首页的一行，其余「设置」类命令仍是子入口
  if (/settings|setup/i.test(bare) && bare !== 'settings-panel-open') return false;
  return true;
}

/** BZ 系列插件的 owner：bz 本体或 bz-*；配套三件套用 companion，单独处理 */
function isBzFamily(owner: string | undefined): boolean {
  const value = (owner || '').toLowerCase();
  return value === 'bz' || value.startsWith('bz-');
}

/**
 * BZ 专区只收「功能主界面」：bz 本体与 bz-* 插件里，只认 known.ts 已登记的
 * 主入口命令（日记本、备忘录…）。账单审核 / 账单视图 / 分析 / AI 对话
 * 这类子命令不再自动变成入口。配套三件套本来就由 companions 注册。
 */
export function isBzMainEntry(entry: Pick<BzHomeEntry, 'id' | 'owner'>): boolean {
  const owner = (entry.owner || '').toLowerCase();
  if (owner === 'companion') return true;
  if (!isBzFamily(owner)) return false;
  return !!knownOf(entry.id);
}

/** 剥掉命令名里的插件前缀：`bz · 日记本` → `日记本`，`Foo: 打开…` → `打开…` */
function stripPrefix(name: string, prefix: string): string {
  const escaped = prefix.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const out = name.replace(new RegExp(`^\\s*${escaped}\\s*[·:：\\-]\\s*`, 'i'), '').trim();
  return out || name;
}

export class EntryRegistry {
  private entries = new Map<string, BzHomeEntry>();

  /** 主动注册（重复 id 覆盖；owner 可用于分组/清理） */
  register(entry: BzHomeEntry): void {
    if (!entry?.id || !entry.name) return;
    const target = entry.target && isEntryTargetKind(entry.target.kind) ? entry.target : undefined;
    this.entries.set(entry.id, {
      icon: 'box',
      ...entry,
      target,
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

  /** 按 id 取一条入口：图标「链接至 bz 功能」执行时要拿回活的入口（含 run / 安装流程） */
  get(id: string): BzHomeEntry | undefined {
    return this.entries.get(id);
  }

  /** 全部入口（按 order 排；同 order 保持注册顺序，不再按名字重排） */
  list(): BzHomeEntry[] {
    const all = [...this.entries.values()];
    // Array.prototype.sort 是稳定排序：order 相同即保持 Map 的插入序（= bz 命令表的注册序）
    all.sort((a, b) => (a.order ?? FALLBACK_ORDER) - (b.order ?? FALLBACK_ORDER));
    return all;
  }

  /** 与 list 同义，设置/管理界面用 */
  all(): BzHomeEntry[] {
    return this.list();
  }

  /**
   * 从 Obsidian 命令表自动收入口。
   * 只收「已装插件」注册的「打开」类命令（核心命令的前缀不在插件清单里，天然排除），
   * 已注册的同 id 不覆盖（外部注册优先）；`exclude` 里的命令（内置配套插件）不重复收。
   *
   * 命令 id 有两种写法，都要认：
   *   - `插件id:命令id`（Obsidian 标准）；
   *   - `插件id-命令id`（bz 系的扁平写法，如 `bz-diary-open`）。
   * 扁平写法没有冒号，但第一段仍是插件 id，故按第一段去插件清单里核。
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
    // 旧版本可能已经把子命令收进来了；发现阶段先清掉非主界面的 BZ 条目
    for (const [id, entry] of [...this.entries]) {
      const owner = (entry.owner || '').toLowerCase();
      if (owner === 'companion' || owner === 'user' || !isBzFamily(owner)) continue;
      if (!KNOWN_ENTRIES[id]) this.entries.delete(id);
    }
    let added = 0;
    let fallback = 0;
    for (const [id, raw] of Object.entries(commands)) {
      if (exclude?.has(id)) continue;
      if (SKIP_COMMANDS.has(id)) continue;
      const cmd = raw as { name?: string; icon?: string } | null;
      if (!cmd || typeof cmd.name !== 'string') continue;
      const sep = id.indexOf(':');
      let prefix: string;
      let bare: string;
      if (sep > 0) {
        prefix = id.slice(0, sep);
        bare = id.slice(sep + 1);
      } else {
        const flat = /^([a-z0-9]+)-(.+)$/.exec(id);
        if (!flat) continue;
        prefix = flat[1];
        bare = flat[2];
      }
      if (!pluginIds.has(prefix)) continue;
      if (prefix === 'bz-home') continue; // 不收自己
      if (prefix === 'bz' && bare === 'home-open') continue; // bz 的内容首页与 Home 同义，别收成入口
      if (!looksLikeEntryCommand(bare)) continue;
      const known = knownOf(id);
      // BZ 系列只收主界面；子命令（账单审核 / 视图 / 分析 / AI 对话…）不进首页
      if (isBzFamily(prefix) && !known) continue;
      if (this.entries.has(id)) continue;
      this.register({
        id,
        name: known?.name ?? stripPrefix(cmd.name, prefix),
        icon: cmd.icon || 'box',
        color: known?.color,
        // 表外入口没有可信的副题（命令名已经说了是干什么的），留空比「来自 bz」干净
        desc: '',
        command: id,
        owner: prefix,
        order: known?.order ?? FALLBACK_ORDER + fallback++,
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
  /** 确保面板打开：已开就抬到前台，不 toggle 关掉（外部「首页/内容首页」入口用） */
  reveal(): void;
  /** 面板当前是不是真的摆着（shelf 寄存、离场动画中都不算） */
  isOpen(): boolean;
  /** 收起面板（外层入口做 toggle 时用） */
  close(): void;
  /** BSP v1 状态卡总线；宿主版本旧时可能没有 */
  surface?: unknown;
}

export const BRIDGE_KEY = 'bzHome';
