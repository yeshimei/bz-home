/**
 * obsidian 运行时替身：只实现 bz home 源码真正用到的那部分 API。
 *
 * 设计原则：
 *  - 结构与 Obsidian 同形（方法名、链式返回值），源码不需要为测试改一行；
 *  - 可观测：Notice 进 __notices，requestUrl 可换 handler，图标目录可换；
 *  - 不模拟真实渲染，只保证 DOM 结构、事件与生命周期成立。
 */

/* ==================== 事件 / 组件 ==================== */

type Listener = (...args: never[]) => unknown;

export interface EventRef {
  name: string;
  callback: Listener;
}

export class Events {
  private handlers = new Map<string, Set<Listener>>();

  on(name: string, callback: Listener): EventRef {
    if (!this.handlers.has(name)) this.handlers.set(name, new Set());
    this.handlers.get(name)!.add(callback);
    return { name, callback };
  }

  off(name: string, callback: Listener): void {
    this.handlers.get(name)?.delete(callback);
  }

  offref(ref: EventRef | null | undefined): void {
    if (ref) this.off(ref.name, ref.callback);
  }

  trigger(name: string, ...args: never[]): void {
    for (const cb of [...(this.handlers.get(name) ?? [])]) cb(...args);
  }
}

export class Component {
  private __loaded = false;

  load(): void {
    if (this.__loaded) return;
    this.__loaded = true;
    this.onload();
  }

  unload(): void {
    if (!this.__loaded) return;
    this.__loaded = false;
    this.onunload();
  }

  onload(): void {}

  onunload(): void {}

  register(cb: () => void): void {
    cb();
  }

  registerEvent(_ref: EventRef | null | undefined): void {}

  registerDomEvent(el: EventTarget, type: string, cb: EventListenerOrEventListenerObject, opts?: AddEventListenerOptions): void {
    el.addEventListener(type, cb, opts);
  }

  registerInterval(id: number): number {
    return id;
  }

  addChild<T extends Component>(child: T): T {
    child.load();
    return child;
  }

  removeChild<T extends Component>(child: T): T {
    child.unload();
    return child;
  }
}

/* ==================== 插件 / 视图 ==================== */

export interface CommandDef {
  id: string;
  name: string;
  icon?: string;
  callback?: () => unknown;
  checkCallback?: (checking: boolean) => boolean | void;
  hotkeys?: unknown[];
}

export class Plugin extends Component {
  app: App;
  manifest: { id: string; version: string; [key: string]: unknown };
  commands: CommandDef[] = [];
  ribbonIcons: Array<{ icon: string; title: string; el: HTMLElement; callback: () => unknown }> = [];
  settingTabs: PluginSettingTab[] = [];
  views = new Map<string, unknown>();
  statusBarItems: HTMLElement[] = [];
  __data: unknown = null;

  constructor(app: App, manifest: Record<string, unknown>) {
    super();
    this.app = app;
    this.manifest = manifest as Plugin['manifest'];
  }

  addCommand(cmd: CommandDef): CommandDef {
    this.commands.push(cmd);
    return cmd;
  }

  addRibbonIcon(icon: string, title: string, callback: () => unknown): HTMLElement {
    const el = document.createElement('div');
    el.className = 'side-dock-ribbon-action';
    el.setAttribute('aria-label', title);
    el.addEventListener('click', () => callback());
    this.ribbonIcons.push({ icon, title, el, callback });
    return el;
  }

  addSettingTab(tab: PluginSettingTab): void {
    this.settingTabs.push(tab);
  }

  registerView(type: string, factory: unknown): void {
    this.views.set(type, factory);
  }

  async loadData(): Promise<unknown> {
    return this.__data ?? {};
  }

  async saveData(data: unknown): Promise<void> {
    this.__data = data;
  }

  addStatusBarItem(): HTMLElement {
    const el = document.createElement('div');
    el.className = 'status-bar-item';
    this.statusBarItems.push(el);
    return el;
  }

  registerMarkdownPostProcessor(_fn: unknown): void {}

  registerMarkdownCodeBlockProcessor(_lang: string, _fn: unknown): void {}
}

export class WorkspaceLeaf {
  app: App;
  containerEl: HTMLElement;
  view: ItemView | null = null;
  viewState: Record<string, unknown> = {};
  detached = false;

  constructor(app: App) {
    this.app = app;
    this.containerEl = document.createElement('div');
    this.containerEl.className = 'workspace-leaf';
  }

  setViewState(state: Record<string, unknown>): Promise<void> {
    this.viewState = state;
    return Promise.resolve();
  }

  getViewState(): Record<string, unknown> {
    return this.viewState;
  }

  detach(): Promise<void> {
    this.detached = true;
    return Promise.resolve();
  }

  openFile(): Promise<void> {
    return Promise.resolve();
  }
}

export class ItemView extends Component {
  app: App;
  leaf: WorkspaceLeaf;
  containerEl: HTMLElement;
  contentEl: HTMLElement;
  scope = new Scope();

  constructor(leaf: WorkspaceLeaf) {
    super();
    this.leaf = leaf;
    this.app = leaf.app;
    this.containerEl = document.createElement('div');
    this.containerEl.className = 'view-content';
    this.contentEl = this.containerEl.createDiv();
  }

  getViewType(): string {
    return 'mock-view';
  }

  getDisplayText(): string {
    return '';
  }

  getIcon(): string {
    return 'box';
  }

  onOpen(): Promise<void> | void {}

  onClose(): Promise<void> | void {}

  addAction(icon: string, title: string, callback: (evt: MouseEvent) => unknown): HTMLElement {
    const el = this.containerEl.createDiv('view-action');
    el.setAttribute('aria-label', title);
    el.setAttribute('data-icon', icon);
    el.addEventListener('click', callback as EventListener);
    return el;
  }
}

export class MarkdownView extends ItemView {
  editor: { getValue?: () => string; setValue?: (v: string) => void } = {};
  file: TFile | null = null;
}

export class MarkdownRenderChild extends Component {
  containerEl: HTMLElement;
  constructor(containerEl: HTMLElement) {
    super();
    this.containerEl = containerEl;
  }
}

/* ==================== 弹窗 / 设置 ==================== */

export class Scope {
  keys: unknown[] = [];
  register(): void {}
  unregister(): void {}
}

export class Modal {
  app: App;
  containerEl: HTMLElement;
  modalEl: HTMLElement;
  titleEl: HTMLElement;
  contentEl: HTMLElement;
  scope = new Scope();
  isOpen = false;

  constructor(app: App) {
    this.app = app;
    this.containerEl = document.createElement('div');
    this.containerEl.className = 'modal-container';
    this.modalEl = this.containerEl.createDiv('modal');
    this.titleEl = this.modalEl.createDiv('modal-title');
    this.contentEl = this.modalEl.createDiv('modal-content');
    document.body.appendChild(this.containerEl);
  }

  open(): void {
    this.isOpen = true;
    this.onOpen();
  }

  close(): void {
    this.isOpen = false;
    this.onClose();
    this.containerEl.remove();
  }

  onOpen(): void {}

  onClose(): void {}
}

export class FuzzySuggestModal<T> extends Modal {
  inputEl: HTMLInputElement;
  resultContainerEl: HTMLElement;

  constructor(app: App) {
    super(app);
    this.inputEl = document.createElement('input');
    this.resultContainerEl = this.modalEl.createDiv('prompt-results');
  }

  setPlaceholder(text: string): this {
    this.inputEl.placeholder = text;
    return this;
  }

  getItems(): T[] {
    return [];
  }

  getItemText(item: T): string {
    return String(item);
  }

  onChooseItem(_item: T, _evt?: MouseEvent | KeyboardEvent): void {}
}

export class PluginSettingTab {
  app: App;
  plugin: Plugin;
  containerEl: HTMLElement;

  constructor(app: App, plugin: Plugin) {
    this.app = app;
    this.plugin = plugin;
    this.containerEl = document.createElement('div');
    this.containerEl.className = 'vertical-tab-content';
  }

  display(): void {}

  hide(): void {}
}

class ButtonComponent {
  buttonEl: HTMLButtonElement;
  constructor(el: HTMLButtonElement) {
    this.buttonEl = el;
  }
  setButtonText(text: string): this {
    this.buttonEl.textContent = text;
    return this;
  }
  setCta(): this {
    this.buttonEl.classList.add('mod-cta');
    return this;
  }
  setIcon(icon: string): this {
    this.buttonEl.setAttribute('data-icon', icon);
    return this;
  }
  setTooltip(text: string): this {
    this.buttonEl.setAttribute('aria-label', text);
    return this;
  }
  setDisabled(v: boolean): this {
    this.buttonEl.disabled = v;
    return this;
  }
  onClick(cb: (evt: MouseEvent) => unknown): this {
    this.buttonEl.addEventListener('click', cb as EventListener);
    return this;
  }
}

class TextComponent {
  inputEl: HTMLInputElement;
  constructor(el: HTMLInputElement) {
    this.inputEl = el;
  }
  setValue(v: string): this {
    this.inputEl.value = v;
    return this;
  }
  getValue(): string {
    return this.inputEl.value;
  }
  setPlaceholder(v: string): this {
    this.inputEl.placeholder = v;
    return this;
  }
  onChange(cb: (v: string) => unknown): this {
    this.inputEl.addEventListener('input', () => cb(this.inputEl.value));
    return this;
  }
}

class ToggleComponent {
  toggleEl: HTMLElement;
  private value = false;
  private cb: ((v: boolean) => unknown) | null = null;
  constructor(el: HTMLElement) {
    this.toggleEl = el;
  }
  setValue(v: boolean): this {
    this.value = v;
    return this;
  }
  getValue(): boolean {
    return this.value;
  }
  onChange(cb: (v: boolean) => unknown): this {
    this.cb = cb;
    this.toggleEl.addEventListener('click', () => {
      this.value = !this.value;
      this.cb?.(this.value);
    });
    return this;
  }
}

class DropdownComponent {
  selectEl: HTMLSelectElement;
  constructor(el: HTMLSelectElement) {
    this.selectEl = el;
  }
  addOption(value: string, label: string): this {
    this.selectEl.createEl('option', { value, text: label });
    this.selectEl.value = value;
    return this;
  }
  addOptions(options: Record<string, string>): this {
    for (const [v, l] of Object.entries(options)) this.addOption(v, l);
    return this;
  }
  setValue(v: string): this {
    this.selectEl.value = v;
    return this;
  }
  onChange(cb: (v: string) => unknown): this {
    this.selectEl.addEventListener('change', () => cb(this.selectEl.value));
    return this;
  }
}

class ExtraButtonComponent {
  extraSettingsEl: HTMLElement;
  constructor(el: HTMLElement) {
    this.extraSettingsEl = el;
  }
  setIcon(icon: string): this {
    this.extraSettingsEl.setAttribute('data-icon', icon);
    return this;
  }
  setTooltip(text: string): this {
    this.extraSettingsEl.setAttribute('aria-label', text);
    return this;
  }
  onClick(cb: () => unknown): this {
    this.extraSettingsEl.addEventListener('click', () => cb());
    return this;
  }
}

export class Setting {
  settingEl: HTMLElement;
  nameEl: HTMLElement;
  descEl: HTMLElement;
  controlEl: HTMLElement;
  components: unknown[] = [];

  constructor(containerEl: HTMLElement) {
    this.settingEl = containerEl.createDiv('setting-item');
    this.nameEl = this.settingEl.createDiv('setting-item-name');
    this.descEl = this.settingEl.createDiv('setting-item-description');
    this.controlEl = this.settingEl.createDiv('setting-item-control');
  }

  setName(name: string): this {
    this.nameEl.textContent = name;
    return this;
  }

  setDesc(desc: string): this {
    this.descEl.textContent = desc;
    return this;
  }

  setHeading(): this {
    this.settingEl.classList.add('setting-item-heading');
    return this;
  }

  addButton(cb: (c: ButtonComponent) => unknown): this {
    const btn = document.createElement('button');
    this.controlEl.appendChild(btn);
    const comp = new ButtonComponent(btn);
    this.components.push(comp);
    cb(comp);
    return this;
  }

  addText(cb: (c: TextComponent) => unknown): this {
    const input = document.createElement('input');
    this.controlEl.appendChild(input);
    const comp = new TextComponent(input);
    this.components.push(comp);
    cb(comp);
    return this;
  }

  addToggle(cb: (c: ToggleComponent) => unknown): this {
    const el = this.controlEl.createDiv('checkbox-container');
    const comp = new ToggleComponent(el);
    this.components.push(comp);
    cb(comp);
    return this;
  }

  addDropdown(cb: (c: DropdownComponent) => unknown): this {
    const sel = document.createElement('select');
    this.controlEl.appendChild(sel);
    const comp = new DropdownComponent(sel);
    this.components.push(comp);
    cb(comp);
    return this;
  }

  addExtraButton(cb: (c: ExtraButtonComponent) => unknown): this {
    const el = this.controlEl.createDiv('extra-setting-button');
    const comp = new ExtraButtonComponent(el);
    this.components.push(comp);
    cb(comp);
    return this;
  }
}

/* ==================== 文件 ==================== */

export class TAbstractFile {
  path: string;
  name: string;
  parent: TFolder | null = null;
  vault: unknown = null;
  constructor(path: string) {
    this.path = path;
    this.name = path.split('/').pop() || path;
  }
}

export class TFile extends TAbstractFile {
  basename: string;
  extension: string;
  stat = { ctime: 0, mtime: 0, size: 0 };
  constructor(path: string, stat?: { mtime?: number; ctime?: number; size?: number }) {
    super(path);
    const name = this.name;
    const dot = name.lastIndexOf('.');
    this.basename = dot > 0 ? name.slice(0, dot) : name;
    this.extension = dot > 0 ? name.slice(dot + 1) : '';
    if (stat) this.stat = { ctime: stat.ctime ?? 0, mtime: stat.mtime ?? 0, size: stat.size ?? 0 };
  }
}

export class TFolder extends TAbstractFile {
  children: TAbstractFile[] = [];
  isRoot(): boolean {
    return this.path === '/';
  }
}

/* ==================== 其余 API ==================== */

export interface NoticeRecord {
  message: string;
  noticeEl: HTMLElement;
  hidden: boolean;
}

export const __notices: NoticeRecord[] = [];

export class Notice {
  message: string;
  noticeEl: HTMLElement;
  hidden = false;

  constructor(message: string | DocumentFragment, _timeout?: number) {
    this.message = typeof message === 'string' ? message : '(fragment)';
    this.noticeEl = document.createElement('div');
    this.noticeEl.className = 'notice';
    this.noticeEl.textContent = this.message;
    __notices.push({ message: this.message, noticeEl: this.noticeEl, hidden: false });
  }

  setMessage(message: string): this {
    this.message = message;
    this.noticeEl.textContent = message;
    return this;
  }

  hide(): void {
    this.hidden = true;
  }
}

export const Platform = {
  isDesktop: true,
  isMobile: false,
  isMobileApp: false,
  isPhone: false,
  isTablet: false,
  isWin: false,
  isMacOS: false,
  isLinux: true,
  isIosApp: false,
  isAndroidApp: false,
};

let language = 'zh-CN';

export function getLanguage(): string {
  return language;
}

export function __setLanguage(next: string): void {
  language = next;
}

export function requireApiVersion(_version: string): boolean {
  return true;
}

export function normalizePath(path: string): string {
  return String(path || '')
    .replace(/\\/g, '/')
    .replace(/\/{2,}/g, '/')
    .replace(/^\/|\/$/g, '');
}

export function setIcon(el: HTMLElement, icon: string): void {
  el.setAttribute('data-icon', icon);
  el.classList.add('svg-icon');
}

let iconIds: string[] = ['lucide-box', 'lucide-star', 'lucide-file-text', 'lucide-link', 'lucide-x'];

export function getIconIds(): string[] {
  return iconIds;
}

export function __setIconIds(ids: string[]): void {
  iconIds = ids;
}

export function addIcon(_name: string, _svg: string): void {}

export interface RequestUrlParam {
  url: string;
  method?: string;
  headers?: Record<string, string>;
  body?: string;
  throw?: boolean;
}

export interface RequestUrlResponse {
  status: number;
  text: string;
  json: unknown;
  arrayBuffer: ArrayBuffer;
  headers: Record<string, string>;
}

export type RequestUrlHandler = (param: RequestUrlParam) => Promise<Partial<RequestUrlResponse>>;

async function defaultRequestUrl(_param: RequestUrlParam): Promise<RequestUrlResponse> {
  return {
    status: 200,
    text: '{}',
    json: {},
    arrayBuffer: new ArrayBuffer(0),
    headers: {},
  };
}

let requestHandler: RequestUrlHandler = defaultRequestUrl;

export function requestUrl(param: RequestUrlParam): Promise<RequestUrlResponse> {
  return requestHandler(param).then((r) => ({
    status: r.status ?? 200,
    text: r.text ?? '',
    json: r.json ?? {},
    arrayBuffer: r.arrayBuffer ?? new ArrayBuffer(0),
    headers: r.headers ?? {},
  }));
}

export function __setRequestUrlHandler(fn: RequestUrlHandler | null): void {
  requestHandler = fn ?? defaultRequestUrl;
}

export interface MomentLike {
  format(fmt?: string): string;
  valueOf(): number;
  toDate(): Date;
  startOf(unit: string): MomentLike;
  endOf(unit: string): MomentLike;
  add(n: number, unit: string): MomentLike;
  subtract(n: number, unit: string): MomentLike;
  fromNow(): string;
  isValid(): boolean;
  locale(): string;
}

function makeMoment(input?: unknown, fmt?: unknown): MomentLike {
  let date: Date;
  if (typeof fmt === 'string' && typeof input === 'string') {
    /* 严格解析：把 format 里的令牌换成捕获组，能对上才算合法 */
    const tokenRe = /YYYY|MM|DD|HH|mm|ss/g;
    const escape = (s: string): string => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    let pattern = '';
    let last = 0;
    const fields: string[] = [];
    for (const hit of fmt.matchAll(tokenRe)) {
      pattern += escape(fmt.slice(last, hit.index));
      pattern += '(\\d{2,4})';
      fields.push(hit[0]);
      last = (hit.index ?? 0) + hit[0].length;
    }
    pattern += escape(fmt.slice(last));
    const m = new RegExp(`^${pattern}$`).exec(input);
    if (!m) {
      date = new Date(Number.NaN);
    } else {
      const parts: Record<string, number> = { YYYY: 1970, MM: 1, DD: 1, HH: 0, mm: 0, ss: 0 };
      fields.forEach((field, i) => {
        parts[field] = Number(m[i + 1]);
      });
      date = new Date(parts.YYYY, parts.MM - 1, parts.DD, parts.HH, parts.mm, parts.ss);
    }
  } else {
    date = input instanceof Date ? new Date(input) : input === undefined ? new Date() : new Date(input as string | number);
  }
  const api: MomentLike = {
    format(fmt?: string): string {
      if (!fmt) return date.toISOString();
      const pad = (n: number) => String(n).padStart(2, '0');
      return fmt
        .replace(/YYYY/g, String(date.getFullYear()))
        .replace(/MM/g, pad(date.getMonth() + 1))
        .replace(/DD/g, pad(date.getDate()))
        .replace(/HH/g, pad(date.getHours()))
        .replace(/mm/g, pad(date.getMinutes()))
        .replace(/ss/g, pad(date.getSeconds()));
    },
    valueOf: () => date.getTime(),
    toDate: () => new Date(date),
    startOf: () => api,
    endOf: () => api,
    add: () => api,
    subtract: () => api,
    fromNow: () => '',
    isValid: () => !Number.isNaN(date.getTime()),
    locale: () => 'zh-cn',
  };
  return api;
}

export const moment = makeMoment as unknown as ((input?: unknown) => MomentLike) & {
  locale: (l?: string) => string;
  unix: (n: number) => MomentLike;
};
(moment as unknown as { locale: (l?: string) => string }).locale = () => 'zh-cn';
(moment as unknown as { unix: (n: number) => MomentLike }).unix = (n: number) => makeMoment(n * 1000);

export function debounce<T extends (...args: never[]) => unknown>(
  fn: T,
  timeout = 0,
  _resetTimer = false,
): T & { cancel(): void; run(): void } {
  let timer: number | null = null;
  const wrapped = ((...args: never[]) => {
    if (timer !== null) window.clearTimeout(timer);
    timer = window.setTimeout(() => {
      timer = null;
      fn(...args);
    }, timeout);
  }) as T & { cancel(): void; run(): void };
  wrapped.cancel = () => {
    if (timer !== null) window.clearTimeout(timer);
    timer = null;
  };
  wrapped.run = () => fn();
  return wrapped;
}

export function sanitizeHTMLToDom(html: string): DocumentFragment {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  const frag = document.createDocumentFragment();
  for (const child of Array.from(doc.body.childNodes)) frag.appendChild(document.importNode(child, true));
  return frag;
}

export const MarkdownRenderer = {
  async render(): Promise<void> {},
  async renderMarkdown(): Promise<void> {},
};

export const Keymap = {
  isModEvent: () => false,
};

export class App {
  vault: unknown;
  workspace: unknown;
  [key: string]: unknown;
}