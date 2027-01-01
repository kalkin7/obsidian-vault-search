/** Mobile read-only loader for the unified `knotes-mobile/1` package.
 *  Uses Obsidian's `app.vault.adapter` only — zero Node built-ins. */

import { normalizePath, type App } from "obsidian";
import {
  verifyAndReadKnotesPackage,
  type KnotesCurrentPointer,
  type VerifiedKnotesPackage,
} from "../knotes-export/reader";

export interface LoadedKnotesPackage {
  folder: string;
  releaseId: string;
  manifestSha256: string;
  totalBytes: number;
  pkg: VerifiedKnotesPackage;
}

interface AdapterReader {
  exists(path: string): Promise<boolean>;
  readBinary(path: string): Promise<ArrayBuffer>;
}

function normalizeFolder(raw: string): string {
  return normalizePath(
    (raw || "9_System/knotes-mobile").replace(/\\/g, "/").trim().replace(/^\/+|\/+$/g, ""),
  );
}

function decodeUtf8(bytes: Uint8Array): string {
  return new TextDecoder().decode(bytes);
}

export class KnotesPackageStore {
  private cached: LoadedKnotesPackage | null = null;
  private loadingPromise: Promise<LoadedKnotesPackage | null> | null = null;

  constructor(
    private readonly app: App,
    private readonly getFolder: () => string,
  ) {}

  private get adapter(): AdapterReader {
    return this.app.vault.adapter as unknown as AdapterReader;
  }

  private get folder(): string {
    return normalizeFolder(this.getFolder());
  }

  async hasPackage(): Promise<boolean> {
    const folder = this.folder;
    if (!folder) return false;
    try {
      return await this.adapter.exists(`${folder}/current.json`);
    } catch {
      return false;
    }
  }

  clear(): void {
    this.cached = null;
  }

  async ensureLoaded(forceRefresh = false): Promise<LoadedKnotesPackage | null> {
    if (this.loadingPromise) return this.loadingPromise;
    const task = this.loadInternal(forceRefresh).finally(() => {
      this.loadingPromise = null;
    });
    this.loadingPromise = task;
    return task;
  }

  private async loadInternal(
    forceRefresh: boolean,
  ): Promise<LoadedKnotesPackage | null> {
    const folder = this.folder;
    if (!folder) return null;

    const pointerPath = `${folder}/current.json`;
    if (!(await this.adapter.exists(pointerPath))) {
      this.cached = null;
      return null;
    }

    const pointerBuf = await this.adapter.readBinary(pointerPath);
    const currentJsonBytes = new Uint8Array(pointerBuf);
    const pointer = JSON.parse(decodeUtf8(currentJsonBytes)) as Partial<KnotesCurrentPointer>;
    const releaseId = typeof pointer.releaseId === "string" ? pointer.releaseId : "";
    const manifestPath =
      typeof pointer.manifestPath === "string" ? pointer.manifestPath : "";
    const manifestSha256 =
      typeof pointer.manifestSha256 === "string" ? pointer.manifestSha256 : "";

    if (
      !forceRefresh &&
      this.cached &&
      this.cached.folder === folder &&
      this.cached.releaseId === releaseId &&
      this.cached.manifestSha256 === manifestSha256
    ) {
      return this.cached;
    }

    const fullManifestPath = normalizePath(`${folder}/${manifestPath}`);
    if (!(await this.adapter.exists(fullManifestPath))) {
      throw new Error(`knotes-mobile manifest missing: ${fullManifestPath}`);
    }
    const manifestBytes = new Uint8Array(
      await this.adapter.readBinary(fullManifestPath),
    );
    const rawManifest = JSON.parse(decodeUtf8(manifestBytes)) as {
      files?: Array<{ name?: string; bytes?: number }>;
    };
    const fileList = Array.isArray(rawManifest.files) ? rawManifest.files : [];
    const files: Record<string, Uint8Array> = {};
    let totalBytes = currentJsonBytes.byteLength + manifestBytes.byteLength;
    for (const entry of fileList) {
      const name = typeof entry?.name === "string" ? entry.name : "";
      if (!name) continue;
      const fullPath = normalizePath(`${folder}/releases/${releaseId}/${name}`);
      if (!(await this.adapter.exists(fullPath))) {
        throw new Error(`knotes-mobile file missing: ${fullPath}`);
      }
      const raw = new Uint8Array(await this.adapter.readBinary(fullPath));
      files[name] = raw;
      totalBytes += raw.byteLength;
    }

    const pkg = verifyAndReadKnotesPackage(currentJsonBytes, manifestBytes, files);
    const loaded: LoadedKnotesPackage = {
      folder,
      releaseId: pkg.pointer.releaseId,
      manifestSha256: pkg.pointer.manifestSha256,
      totalBytes,
      pkg,
    };
    this.cached = loaded;
    return loaded;
  }
}
