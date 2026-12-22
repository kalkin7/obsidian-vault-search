import { createHash } from "crypto";
import * as fs from "fs";
import * as path from "path";

export function canonicalVaultPath(vaultPath: string): string {
  let resolved: string;
  try {
    resolved = fs.realpathSync(vaultPath);
  } catch {
    resolved = path.resolve(vaultPath);
  }
  const normalized = resolved.replace(/\\/g, "/");
  return process.platform === "win32" ? normalized.toLowerCase() : normalized;
}

export function vaultId(vaultPath: string): string {
  return createHash("sha256").update(canonicalVaultPath(vaultPath), "utf8").digest("hex").slice(0, 20);
}

export function localDataRoot(): string {
  const root = process.env.LOCALAPPDATA || path.join(process.env.HOME || process.cwd(), ".local", "share");
  return path.join(root, "ObsidianVaultSearch");
}

export function vaultDataDir(vaultPath: string): string {
  return path.join(localDataRoot(), "vaults", vaultId(vaultPath));
}
