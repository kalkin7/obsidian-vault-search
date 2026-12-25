import { sha256Hex } from "./sha256";
import { getNodeFs, getNodePath } from "./node-compat";

export function canonicalVaultPath(vaultPath: string): string {
  const fs = getNodeFs();
  const path = getNodePath();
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
  return sha256Hex(canonicalVaultPath(vaultPath)).slice(0, 20);
}

export function localDataRoot(): string {
  const path = getNodePath();
  const root = process.env.LOCALAPPDATA || path.join(process.env.HOME || process.cwd(), ".local", "share");
  return path.join(root, "ObsidianVaultSearch");
}

export function vaultDataDir(vaultPath: string): string {
  return getNodePath().join(localDataRoot(), "vaults", vaultId(vaultPath));
}
