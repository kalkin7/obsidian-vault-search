import { readFileSync } from "node:fs";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  LEFT_DEFAULT_WIDTH,
  LEFT_MAX_WIDTH,
  LEFT_MIN_WIDTH,
  RIGHT_DEFAULT_WIDTH,
  RIGHT_MAX_WIDTH,
  RIGHT_MIN_WIDTH,
  clampLeftWidth,
  clampRightWidth,
  computeLayoutMode,
  loadLayoutPrefs,
  saveLayoutPrefs,
} from "../../src/dashboard/layout";

describe("dashboard layout", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("maps container width boundaries to 3, 2, and 1 column modes", () => {
    expect(computeLayoutMode(1280)).toBe("three-column");
    expect(computeLayoutMode(1120)).toBe("three-column");
    expect(computeLayoutMode(1119)).toBe("two-column");
    expect(computeLayoutMode(900)).toBe("two-column");
    expect(computeLayoutMode(760)).toBe("two-column");
    expect(computeLayoutMode(759)).toBe("single-column");
    expect(computeLayoutMode(600)).toBe("single-column");
    expect(computeLayoutMode(Number.NaN)).toBe("single-column");
  });

  it("clamps left and right pane widths to spec ranges", () => {
    expect(clampLeftWidth(100)).toBe(LEFT_MIN_WIDTH);
    expect(clampLeftWidth(240)).toBe(240);
    expect(clampLeftWidth(500)).toBe(LEFT_MAX_WIDTH);
    expect(clampLeftWidth(Number.NaN)).toBe(LEFT_DEFAULT_WIDTH);

    expect(clampRightWidth(200)).toBe(RIGHT_MIN_WIDTH);
    expect(clampRightWidth(365)).toBe(365);
    expect(clampRightWidth(700)).toBe(RIGHT_MAX_WIDTH);
    expect(clampRightWidth(Number.NaN)).toBe(RIGHT_DEFAULT_WIDTH);
  });

  it("persists and restores layout prefs safely", () => {
    const store = new Map<string, string>();
    vi.stubGlobal("window", {
      localStorage: {
        getItem: (key: string) => store.get(key) ?? null,
        setItem: (key: string, value: string) => {
          store.set(key, value);
        },
      },
    });
    saveLayoutPrefs({
      leftWidth: 250,
      rightWidth: 390,
      sidebarCollapsed: true,
    });
    expect(loadLayoutPrefs()).toEqual({
      leftWidth: 250,
      rightWidth: 390,
      sidebarCollapsed: true,
    });

    // Out-of-range stored values are clamped on load.
    saveLayoutPrefs({
      leftWidth: 999,
      rightWidth: 10,
      sidebarCollapsed: false,
    });
    expect(loadLayoutPrefs()).toEqual({
      leftWidth: LEFT_MAX_WIDTH,
      rightWidth: RIGHT_MIN_WIDTH,
      sidebarCollapsed: false,
    });
  });

  it("scopes all dashboard styles under .vs-wiki-dashboard and supports light theme", () => {
    const css = readFileSync(path.resolve(process.cwd(), "styles.css"), "utf8");
    const marker = css.indexOf("Wiki Dashboard");
    expect(marker).toBeGreaterThan(-1);
    const dashboardCss = css.slice(marker);
    expect(dashboardCss).toContain(".vs-wiki-dashboard");
    expect(dashboardCss).toContain(".theme-light .vs-wiki-dashboard");
    expect(dashboardCss).toContain(".vs-dash-highlight");
    // Ensure no unscoped global resets were introduced in the dashboard block.
    const rules = dashboardCss
      .replace(/\/\*[\s\S]*?\*\//g, "")
      .split("}")
      .map((r) => r.trim())
      .filter(Boolean);
    for (const rule of rules) {
      const selectorPart = rule.split("{")[0].trim();
      for (const sel of selectorPart.split(",").map((s) => s.trim())) {
        expect(sel).toContain(".vs-wiki-dashboard");
      }
    }
  });
});
