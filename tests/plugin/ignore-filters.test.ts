import type { App } from "obsidian";
import { describe, expect, it } from "vitest";
import { DEFAULT_SETTINGS } from "../../src/constants";
import {
  expandObsidianIgnoreFilters,
  mergeExcludeGlobs,
} from "../../src/ignore-filters";
import { cloneSettings, settingsImpact } from "../../src/settings";

function makeMockApp(filters: unknown): App {
  return {
    vault: {
      getConfig: (key: string) =>
        key === "userIgnoreFilters" ? filters : undefined,
    },
  } as unknown as App;
}

describe("ignore-filters helper", () => {
  it("expands folders, keeps globs and /regex/ verbatim", () => {
    const app = makeMockApp([
      "9_Archive",
      "tmp/*.bak",
      "/^private_\\d+/",
      "  ",
    ]);
    expect(expandObsidianIgnoreFilters(app)).toEqual([
      "9_Archive",
      "9_Archive/**",
      "tmp/*.bak",
      "/^private_\\d+/",
    ]);
  });

  it("merges only when honorIgnoredFolders is true", () => {
    const app = makeMockApp(["9_Archive"]);
    const base = [".obsidian/**", "**/node_modules/**"];
    expect(mergeExcludeGlobs(app, base, false)).toEqual(base);
    expect(mergeExcludeGlobs(app, base, true)).toEqual([
      ".obsidian/**",
      "**/node_modules/**",
      "9_Archive",
      "9_Archive/**",
    ]);
  });

  it("classifies honorIgnoredFolders and indexBases as scope impact", () => {
    const cur = cloneSettings(DEFAULT_SETTINGS);
    const nextHonor = cloneSettings(cur);
    nextHonor.honorIgnoredFolders = !cur.honorIgnoredFolders;
    expect(settingsImpact(cur, nextHonor)).toBe("scope");
    const nextBases = cloneSettings(cur);
    nextBases.indexBases = !cur.indexBases;
    expect(settingsImpact(cur, nextBases)).toBe("scope");
  });
});
