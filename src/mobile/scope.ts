export function isSafeVaultRelativePath(raw: string): boolean {
  const slashNorm = (raw || "").trim().replace(/\\/g, "/");
  if (!slashNorm || slashNorm.startsWith("/") || /^[a-zA-Z]:/.test(slashNorm)) {
    return false;
  }
  const parts = slashNorm.split("/");
  return parts.every((part) => part !== "" && part !== "." && part !== "..");
}

export function isObsidianConfigPath(relPath: string): boolean {
  const norm = (relPath || "").trim().replace(/\\/g, "/").replace(/^\/+/, "");
  const first = norm.split("/")[0] || "";
  return first.toLowerCase() === ".obsidian";
}

export function globToRegex(glob: string): RegExp {
  const norm = glob.replace(/\\/g, "/").trim();
  let regex = "^";
  let i = 0;
  while (i < norm.length) {
    const ch = norm[i];
    if (ch === "*") {
      if (norm[i + 1] === "*") {
        if (norm[i + 2] === "/") {
          regex += "(?:.*/)?";
          i += 3;
        } else {
          regex += ".*";
          i += 2;
        }
      } else {
        regex += "[^/]*";
        i += 1;
      }
    } else if (ch === "?") {
      regex += "[^/]";
      i += 1;
    } else {
      regex += ch.replace(/[.+^${}()|[\]\\]/g, "\\$&");
      i += 1;
    }
  }
  regex += "$";
  return new RegExp(regex, "i");
}

export function isPathInScope(
  relPath: string,
  includeGlobs: string[],
  excludeGlobs: string[],
): boolean {
  const norm = relPath.replace(/\\/g, "/");
  if (excludeGlobs.some((g) => globToRegex(g).test(norm))) return false;
  if (includeGlobs.length === 0) return true;
  return includeGlobs.some((g) => globToRegex(g).test(norm));
}
