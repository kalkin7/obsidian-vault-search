import { readFileSync } from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { describe, expect, it, vi } from "vitest";

const FORBIDDEN_MODULES = new Set([
  "fs",
  "fs/promises",
  "net",
  "child_process",
  "path",
  "crypto",
  "os",
  "zlib",
  "adm-zip",
  "string_decoder",
  "electron",
]);

describe("mobile bundle compatibility", () => {
  it("loads built main.js and runs onload() on mobile with zero Node built-in requires", async () => {
    const bundlePath = path.resolve(process.cwd(), "main.js");
    const code = readFileSync(bundlePath, "utf8");

    const requiredModules: string[] = [];
    const obsidianMock = {
      Platform: { isMobile: true, isDesktop: false },
      FileSystemAdapter: class FileSystemAdapter {},
      Notice: class Notice {},
      Plugin: class Plugin {
        app: unknown;
        manifest: unknown;
        constructor(app: unknown, manifest: unknown) {
          this.app = app;
          this.manifest = manifest;
        }
        addSettingTab() {}
        registerView() {}
        addRibbonIcon() {
          return {};
        }
        addCommand() {}
        registerEvent() {}
        async loadData() {
          return {};
        }
        async saveData() {}
      },
      PluginSettingTab: class PluginSettingTab {},
      Setting: class Setting {},
      Modal: class Modal {},
      ItemView: class ItemView {},
      TFile: class TFile {},
      normalizePath: (p: string) => p.replace(/\\/g, "/"),
      requestUrl: vi.fn(),
      setIcon: vi.fn(),
      addIcon: vi.fn(),
    };

    const customRequire = (id: string) => {
      requiredModules.push(id);
      if (id === "obsidian") return obsidianMock;
      if (FORBIDDEN_MODULES.has(id)) {
        throw new Error(`Forbidden Node module required on mobile: ${id}`);
      }
      throw new Error(`Unexpected module required on mobile: ${id}`);
    };

    const mod = { exports: {} as Record<string, unknown> };
    const context = vm.createContext({
      module: mod,
      exports: mod.exports,
      require: customRequire,
      console,
      setTimeout,
      clearTimeout,
      setInterval,
      clearInterval,
      TextEncoder,
      TextDecoder,
      Uint8Array,
      Int8Array,
      Uint32Array,
      Float32Array,
      DataView,
      ArrayBuffer,
      atob,
      btoa,
      URL,
      crypto: globalThis.crypto,
    });

    const script = new vm.Script(code, { filename: "main.js" });
    script.runInContext(context);

    expect([...new Set(requiredModules)]).toEqual(["obsidian"]);
    const PluginClass = (mod.exports.default ?? mod.exports) as new (
      app: unknown,
      manifest: unknown,
    ) => {
      isMobileMode: boolean;
      mobileBackend: unknown;
      desktopBackend: unknown;
      onload(): Promise<void>;
      onunload(): void;
    };

    const fakeApp = {
      vault: {
        adapter: {
          exists: async () => false,
          read: async () => "",
          readBinary: async () => new ArrayBuffer(0),
        },
        configDir: ".obsidian",
        on: () => ({}),
      },
      workspace: {
        onLayoutReady: (cb: () => void) => cb(),
      },
      secretStorage: {
        getSecret: () => null,
        setSecret: () => undefined,
      },
    };
    const instance = new PluginClass(fakeApp, {
      id: "obsidian-vault-search",
      version: "0.1.72",
    });

    await instance.onload();
    expect(instance.isMobileMode).toBe(true);
    expect(instance.mobileBackend).toBeTruthy();
    expect(instance.desktopBackend).toBeNull();
    expect([...new Set(requiredModules)]).toEqual(["obsidian"]);
    instance.onunload();
  });
});
