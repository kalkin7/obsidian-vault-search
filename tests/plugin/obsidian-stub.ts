/** Minimal runtime stand-in for the `obsidian` module in vitest.
 *
 * The published `obsidian` package is types-only (no JS entry), so vite cannot
 * resolve it as a runtime module. Tests that exercise src modules importing
 * obsidian symbols alias it to this stub; `vi.mock("obsidian")` then overrides
 * the specific functions under test.
 */
export function requestUrl(): never {
  throw new Error("obsidian.requestUrl was not mocked");
}

/** Minimal Obsidian-compatible path normalization (used by history.ts). */
export function normalizePath(path: string): string {
  const parts: string[] = [];
  for (const part of path.replace(/\\/g, "/").split("/")) {
    if (part === "" || part === ".") continue;
    if (part === "..") parts.pop();
    else parts.push(part);
  }
  return parts.join("/");
}

export class Notice {
  constructor(_message: string, _timeout?: number) {}
}

export function setIcon(_el: unknown, _icon: string): void {}

export const Platform = {
  isMobile: false,
  isDesktop: true,
};

export class FileSystemAdapter {
  getBasePath(): string {
    return "";
  }
}

export class TFile {
  path: string;
  basename: string;
  name: string;
  extension: string;
  stat: { mtime: number; ctime: number; size: number };
  constructor(path = "", mtime = 0, size = 0) {
    this.path = path;
    const base = path.split("/").pop() ?? path;
    this.name = base;
    const dot = base.lastIndexOf(".");
    this.extension = dot >= 0 ? base.slice(dot + 1) : "";
    this.basename = dot >= 0 ? base.slice(0, dot) : base;
    this.stat = { mtime, ctime: mtime, size };
  }
}

class StubElement {
  tag = "div";
  children: StubElement[] = [];
  parent: StubElement | null = null;
  attributes: Record<string, string> = {};
  listeners: Record<string, Array<(event?: unknown) => void>> = {};
  textContent = "";
  value = "";
  disabled = false;
  checked = false;
  type = "";
  scrollHeight = 20;
  scrollTop = 0;
  clientWidth = 1280;
  focused = false;
  private classes = new Set<string>();
  style: Record<string, unknown> & {
    setProperty?: (name: string, value: string) => void;
    getPropertyValue?: (name: string) => string;
  } = {
    setProperty(name: string, value: string) {
      this[name] = value;
    },
    getPropertyValue(name: string) {
      const v = this[name];
      return typeof v === "string" ? v : "";
    },
  };
  classList = {
    add: (...names: string[]) => {
      for (const raw of names) {
        for (const name of String(raw).split(/\s+/).filter(Boolean)) {
          this.classes.add(name);
        }
      }
    },
    remove: (...names: string[]) => {
      for (const name of names) this.classes.delete(name);
    },
    contains: (name: string) => this.classes.has(name),
    toggle: (name: string, force?: boolean) => {
      const add = force ?? !this.classes.has(name);
      if (add) this.classes.add(name);
      else this.classes.delete(name);
      return add;
    },
  };
  createEl(tag: string, options?: { text?: string; cls?: string; attr?: Record<string, string | number> }): StubElement {
    const child = new StubElement();
    child.tag = tag;
    child.parent = this;
    if (options?.text !== undefined) child.textContent = options.text;
    if (options?.cls) child.classList.add(options.cls);
    for (const [key, val] of Object.entries(options?.attr || {})) {
      child.attributes[key] = String(val);
      if (key === "type") child.type = String(val);
      if (key === "checked") child.checked = true;
      if (key === "disabled") child.disabled = true;
    }
    if (tag === "button") {
      // Mirror the disabled semantics real buttons need for the approval
      // double-click guard.
      let currentDisabled = child.disabled;
      Object.defineProperty(child, "disabled", {
        get: () => currentDisabled,
        set: (value: boolean) => {
          currentDisabled = value;
        },
      });
    }
    this.children.push(child);
    return child;
  }
  createDiv(options?: { text?: string; cls?: string; attr?: Record<string, string | number> }): StubElement {
    return this.createEl("div", options);
  }
  createSpan(options?: { text?: string; cls?: string; attr?: Record<string, string | number> }): StubElement {
    return this.createEl("span", options);
  }
  empty(): void {
    this.children = [];
    this.textContent = "";
  }
  remove(): void {
    if (!this.parent) return;
    this.parent.children = this.parent.children.filter((c) => c !== this);
    this.parent = null;
  }
  contains(node: unknown): boolean {
    if (node === this) return true;
    return this.children.some((c) => c.contains(node));
  }
  setText(value: string): void {
    this.textContent = value;
  }
  addClass(...names: string[]): void {
    this.classList.add(...names);
  }
  removeClass(...names: string[]): void {
    this.classList.remove(...names);
  }
  addEventListener(type: string, handler: (event?: unknown) => void): void {
    (this.listeners[type] ||= []).push(handler);
  }
  removeEventListener(type: string, handler: (event?: unknown) => void): void {
    this.listeners[type] = (this.listeners[type] || []).filter(
      (entry) => entry !== handler,
    );
  }
  /** Test helper: fire registered handlers without a real DOM event. */
  dispatch(type: string, event?: unknown): void {
    for (const handler of [...(this.listeners[type] || [])]) handler(event);
  }
  setAttribute(name: string, value: string): void {
    this.attributes[name] = value;
  }
  getAttribute(name: string): string | null {
    return this.attributes[name] ?? null;
  }
  /** Recursive text content (mirrors DOM textContent aggregation). */
  get flattenedText(): string {
    const parts: string[] = [this.textContent];
    for (const child of this.children) parts.push(child.flattenedText);
    return parts.join("");
  }
  private matchesSelector(selector: string): boolean {
    const sel = selector.trim();
    if (!sel) return false;
    const unquotedSpace = /\s+(?=(?:[^"]*"[^"]*")*[^"]*$)/;
    if (unquotedSpace.test(sel)) {
      const parts = sel.split(unquotedSpace);
      const last = parts.pop()!;
      if (!this.matchesSelector(last)) return false;
      let ancestor = this.parent;
      while (ancestor && parts.length > 0) {
        if (ancestor.matchesSelector(parts[parts.length - 1])) {
          parts.pop();
        }
        ancestor = ancestor.parent;
      }
      return parts.length === 0;
    }
    const attrMatch = /^\[([a-zA-Z0-9_-]+)(?:="([^"]*)")?\]$/.exec(sel);
    if (attrMatch) {
      const [, attr, expected] = attrMatch;
      if (!(attr in this.attributes)) return false;
      return expected === undefined ? true : this.attributes[attr] === expected;
    }
    const compoundAttr = /^([a-zA-Z0-9_-]*|\.[a-zA-Z0-9_-]+)\[([a-zA-Z0-9_-]+)(?:="([^"]*)")?\]$/.exec(sel);
    if (compoundAttr) {
      const [, base, attr, expected] = compoundAttr;
      const baseOk = base.startsWith(".")
        ? this.classList.contains(base.slice(1))
        : base
          ? this.tag === base
          : true;
      if (!baseOk || !(attr in this.attributes)) return false;
      return expected === undefined ? true : this.attributes[attr] === expected;
    }
    if (sel.startsWith(".")) {
      return sel
        .split(".")
        .filter(Boolean)
        .every((cls) => this.classList.contains(cls));
    }
    return this.tag === sel;
  }
  querySelectorAll(selector: string): StubElement[] {
    const found: StubElement[] = [];
    const walk = (node: StubElement): void => {
      for (const child of node.children) {
        if (child.matchesSelector(selector)) found.push(child);
        walk(child);
      }
    };
    walk(this);
    return found;
  }
  querySelector(selector: string): StubElement | null {
    return this.querySelectorAll(selector)[0] ?? null;
  }
  focus(): void {
    this.focused = true;
  }
  setSelectionRange(): void {}
}

export class WorkspaceLeaf {
  view: unknown = null;
  private state: Record<string, unknown> = {};
  getViewState(): Record<string, unknown> {
    return this.state;
  }
  async setViewState(state: Record<string, unknown>): Promise<void> {
    this.state = state;
  }
}

export class ItemView {
  app: unknown;
  contentEl = new StubElement() as unknown as HTMLElement;
  leaf: WorkspaceLeaf;
  constructor(leaf: WorkspaceLeaf) {
    this.leaf = leaf;
    this.app = {};
  }
  async setState(_state: unknown, _result: unknown): Promise<void> {}
}

export class MarkdownView {
  file: TFile | null = null;
  editor: unknown = null;
}

/** Exposed for DOM-behavior tests of pure renderer modules. */
export { StubElement };
