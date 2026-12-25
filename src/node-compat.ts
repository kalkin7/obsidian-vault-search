/** Lazy desktop-only loaders for Node.js built-ins and adm-zip.
 *
 *  All `require(...)` calls stay inside getter functions using an indirect
 *  reference so esbuild never hoists top-level `require("fs" | "net" | ...)`
 *  into `main.js`. Obsidian Mobile never calls these getters. */

type RequireFn = (id: string) => unknown;

function lazyRequire<T>(id: string): T {
  const nodeRequire = (
    (globalThis as { require?: RequireFn }).require ??
    (typeof require === "function" ? (require as unknown as RequireFn) : undefined)
  );
  if (!nodeRequire) {
    throw new Error(`Node module '${id}' is unavailable on this platform`);
  }
  return nodeRequire(id) as T;
}

export function getNodeFs(): typeof import("fs") {
  return lazyRequire<typeof import("fs")>("fs");
}

export function getNodeFsPromises(): typeof import("fs/promises") {
  return lazyRequire<typeof import("fs/promises")>("fs/promises");
}

export function getNodePath(): typeof import("path") {
  return lazyRequire<typeof import("path")>("path");
}

export function getNodeChildProcess(): typeof import("child_process") {
  return lazyRequire<typeof import("child_process")>("child_process");
}

export function getNodeNet(): typeof import("net") {
  return lazyRequire<typeof import("net")>("net");
}

export function getNodeStringDecoder(): typeof import("string_decoder") {
  return lazyRequire<typeof import("string_decoder")>("string_decoder");
}
