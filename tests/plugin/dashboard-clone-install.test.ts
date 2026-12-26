import {
  copyFileSync,
  existsSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
  mkdirSync,
} from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";

describe("clone vault install/uninstall smoke check (PC-06)", () => {
  it("installs built artifacts into an isolated temp vault and removes cleanly without touching notes or data.json", () => {
    const tmpVault = mkdtempSync(path.join(os.tmpdir(), "knotes-clone-vault-"));
    try {
      const notePath = path.join(tmpVault, "2_Notes", "sample.md");
      mkdirSync(path.dirname(notePath), { recursive: true });
      writeFileSync(notePath, "# Existing Note\nPreserved content.\n", "utf8");

      const pluginDir = path.join(
        tmpVault,
        ".obsidian",
        "plugins",
        "obsidian-vault-search",
      );
      mkdirSync(pluginDir, { recursive: true });

      const userDataPath = path.join(pluginDir, "data.json");
      writeFileSync(userDataPath, JSON.stringify({ answerModel: "keep-me" }), "utf8");

      // Install built plugin artifacts
      const repoRoot = process.cwd();
      for (const file of ["main.js", "manifest.json", "styles.css"]) {
        const src = path.join(repoRoot, file);
        expect(existsSync(src)).toBe(true);
        copyFileSync(src, path.join(pluginDir, file));
      }

      const installedManifest = JSON.parse(
        readFileSync(path.join(pluginDir, "manifest.json"), "utf8"),
      );
      expect(installedManifest.id).toBe("obsidian-vault-search");
      expect(
        readFileSync(path.join(pluginDir, "main.js"), "utf8"),
      ).toContain("vault-search-wiki-dashboard");
      expect(
        readFileSync(path.join(pluginDir, "styles.css"), "utf8"),
      ).toContain(".vs-wiki-dashboard");

      // Uninstall plugin code artifacts while preserving data.json and user notes
      for (const file of ["main.js", "manifest.json", "styles.css"]) {
        rmSync(path.join(pluginDir, file));
      }

      expect(existsSync(path.join(pluginDir, "main.js"))).toBe(false);
      expect(JSON.parse(readFileSync(userDataPath, "utf8"))).toEqual({
        answerModel: "keep-me",
      });
      expect(readFileSync(notePath, "utf8")).toContain("Preserved content.");
    } finally {
      rmSync(tmpVault, { recursive: true, force: true });
    }
  });
});
