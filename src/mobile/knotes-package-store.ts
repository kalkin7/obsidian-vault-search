/** Mobile read-only loader for the unified `knotes-mobile/1` package.
 *  Uses Obsidian's `app.vault.adapter` only — zero Node built-ins. */

import { normalizePath, type App } from "obsidian";
import {
  ALLOWED_PACKAGE_FILES,
  KNOTES_MOBILE_SCHEMA,
  verifyAndReadKnotesPackage,
  type KnotesCurrentPointer,
  type VerifiedKnotesPackage,
} from "../knotes-export/reader";
import { validateVaultRelativeFolder } from "./snapshot-store";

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

const RELEASE_ID_RE = /^[A-Za-z0-9_-]+$/;
const MAX_PACKAGE_FILE_BYTES = 64 * 1024 * 1024;
const DEFAULT_KNOTES_FOLDER = "9_System/knotes-mobile";

function normalizeFolder(raw: string): string {
  const candidate = (raw || "").trim() || DEFAULT_KNOTES_FOLDER;
  return validateVaultRelativeFolder(candidate);
}

function decodeUtf8(bytes: Uint8Array): string {
  return new TextDecoder().decode(bytes);
}

export class KnotesPackageStore {
  private cached: LoadedKnotesPackage | null = null;
  private loadingPromise: Promise<LoadedKnotesPackage | null> | null = null;
  private loadEpoch = 0;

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
    let folder: string;
    try {
      folder = this.folder;
    } catch {
      return false;
    }
    if (!folder) return false;
    try {
      return await this.adapter.exists(`${folder}/current.json`);
    } catch {
      return false;
    }
  }

  clear(): void {
    this.loadEpoch++;
    this.cached = null;
    this.loadingPromise = null;
  }

  async ensureLoaded(forceRefresh = false): Promise<LoadedKnotesPackage | null> {
    if (!forceRefresh && this.loadingPromise) return this.loadingPromise;
    if (forceRefresh) {
      this.loadEpoch++;
    }
    const myEpoch = this.loadEpoch;
    const task = this.loadInternal(forceRefresh, myEpoch).finally(() => {
      if (this.loadingPromise === task) {
        this.loadingPromise = null;
      }
    });
    this.loadingPromise = task;
    return task;
  }

  private async loadInternal(
    forceRefresh: boolean,
    myEpoch: number,
  ): Promise<LoadedKnotesPackage | null> {
    const folder = this.folder;
    if (!folder) return null;

    const pointerPath = `${folder}/current.json`;
    if (!(await this.adapter.exists(pointerPath))) {
      if (myEpoch === this.loadEpoch) {
        this.cached = null;
      }
      return null;
    }

    const pointerBuf = await this.adapter.readBinary(pointerPath);
    const currentJsonBytes = new Uint8Array(pointerBuf);
    const parsedPointer = JSON.parse(
      decodeUtf8(currentJsonBytes),
    ) as unknown;
    if (!parsedPointer || typeof parsedPointer !== "object") {
      throw new Error("knotes-mobile current.json must be an object");
    }
    const pointer = parsedPointer as Partial<KnotesCurrentPointer>;
    if (pointer.schema !== KNOTES_MOBILE_SCHEMA) {
      throw new Error(
        `knotes-mobile unsupported schema: ${String(pointer.schema)}`,
      );
    }
    const releaseId =
      typeof pointer.releaseId === "string" ? pointer.releaseId : "";
    if (!RELEASE_ID_RE.test(releaseId)) {
      throw new Error(`knotes-mobile invalid releaseId: ${releaseId}`);
    }
    const expectedManifestPath = `releases/${releaseId}/manifest.json`;
    const manifestPath =
      typeof pointer.manifestPath === "string" ? pointer.manifestPath : "";
    if (manifestPath !== expectedManifestPath) {
      throw new Error(
        `knotes-mobile unsafe manifestPath: ${manifestPath}`,
      );
    }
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

    const fullManifestPath = normalizePath(`${folder}/${expectedManifestPath}`);
    if (!(await this.adapter.exists(fullManifestPath))) {
      throw new Error(`knotes-mobile manifest missing: ${fullManifestPath}`);
    }
    const manifestBytes = new Uint8Array(
      await this.adapter.readBinary(fullManifestPath),
    );
    const rawManifest = JSON.parse(decodeUtf8(manifestBytes)) as {
      files?: Array<{ name?: unknown; bytes?: unknown }>;
    };
    if (!rawManifest || !Array.isArray(rawManifest.files)) {
      throw new Error("knotes-mobile manifest files must be an array");
    }
    const files: Record<string, Uint8Array> = Object.create(null);
    const seenNames = new Set<string>();
    let totalBytes = currentJsonBytes.byteLength + manifestBytes.byteLength;
    for (const entry of rawManifest.files) {
      const name = typeof entry?.name === "string" ? entry.name : "";
      if (!ALLOWED_PACKAGE_FILES.has(name)) {
        throw new Error(`knotes-mobile disallowed file name: ${name}`);
      }
      if (seenNames.has(name)) {
        throw new Error(`knotes-mobile duplicate file name: ${name}`);
      }
      seenNames.add(name);
      const declaredBytes = entry?.bytes;
      if (
        typeof declaredBytes !== "number" ||
        !Number.isInteger(declaredBytes) ||
        declaredBytes < 0 ||
        declaredBytes > MAX_PACKAGE_FILE_BYTES
      ) {
        throw new Error(
          `knotes-mobile invalid byte length for ${name}: ${String(declaredBytes)}`,
        );
      }
      const fullPath = normalizePath(`${folder}/releases/${releaseId}/${name}`);
      if (!(await this.adapter.exists(fullPath))) {
        throw new Error(`knotes-mobile file missing: ${fullPath}`);
      }
      const raw = new Uint8Array(await this.adapter.readBinary(fullPath));
      if (raw.byteLength > MAX_PACKAGE_FILE_BYTES) {
        throw new Error(`knotes-mobile file exceeds max size: ${name}`);
      }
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
    if (myEpoch === this.loadEpoch) {
      this.cached = loaded;
    }
    return loaded;
  }
}
