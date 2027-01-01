import { DEFAULT_MOBILE_SNAPSHOT_FOLDER } from "./constants";
import type {
  EnginePreference,
  LoadPolicy,
  VaultSearchSettings,
} from "./types";

export type SettingsImpact =
  | "none"
  | "hot"
  | "scope"
  | "restart"
  | "vectors"
  | "all";

const ALL_KEYS: (keyof VaultSearchSettings)[] = [
  "chunkChars",
  "chunkOverlap",
  "chunkingStrategy",
];
const VECTOR_KEYS: (keyof VaultSearchSettings)[] = [
  "modelProfile",
  "modelId",
  "device",
  "engine",
  "queryPrefix",
  "documentPrefix",
  "normalizeEmbeddings",
];
const SCOPE_KEYS: (keyof VaultSearchSettings)[] = [
  "includeGlobs",
  "excludeGlobs",
  "honorIgnoredFolders",
  "indexBases",
];
const RESTART_KEYS: (keyof VaultSearchSettings)[] = [
  "pythonExecutable",
  "modelIdleTimeoutSeconds",
  // MCP/skills lifecycle lives in the sidecar; structural changes need a
  // restart so sessions and registries rebuild cleanly.
  "mcpEnabled",
  "mcpServers",
  "skillsEnabled",
  "skillRoots",
  "enabledSkills",
];
const HOT_KEYS: (keyof VaultSearchSettings)[] = [
  "bm25TopK",
  "vectorTopK",
  "finalTopK",
  "rrfK",
  "maxChunksPerFile",
  "titleRrfWeight",
  "prefixFallback",
  "recencyMode",
  "recencyDateField",
  "recencyCreatedProp",
  "synonymExpansion",
  "wikiFolders",
  "answerProvider",
  "answerModel",
  "answerReasoningEffort",
  "favoriteAnswerModels",
  "answerMaxContextChars",
  "answerMaxOutputTokens",
  "answerTimeoutSeconds",
  "answerDeepMaxTurns",
  "answerDeepMaxToolCallsPerTurn",
  // Project rules ride the hot config path (system-instruction section).
  "answerProjectRules",
  "answerProjectRulesSource",
  // Mobile snapshot export settings hot-update without restarting the sidecar.
  "mobileSearchBackend",
  "mobileExportEnabled",
  "mobileSnapshotFolder",
  "mobileEmbeddingModel",
  "mobileEmbeddingDim",
  "mobileExportAutoDebounceSeconds",
];

function equal(a: unknown, b: unknown): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

/** Engine-aware load policy default. ONNX starts fast (~1.5 s CPU) so it
 * defaults to loading on first search; PyTorch cold start is slow (~9 s), so
 * it defaults to preloading at vault open. Explicit choices are respected. */
export function defaultLoadPolicy(engine: EnginePreference): LoadPolicy {
  return engine === "onnx" ? "first-search" : "vault-open";
}

export function settingsImpact(
  current: VaultSearchSettings,
  next: VaultSearchSettings,
): SettingsImpact {
  if (ALL_KEYS.some((key) => !equal(current[key], next[key]))) return "all";
  const providerChangedForOnnx =
    (current.engine === "onnx" || next.engine === "onnx") &&
    !equal(current.provider, next.provider);
  if (
    VECTOR_KEYS.some((key) => !equal(current[key], next[key])) ||
    providerChangedForOnnx
  )
    return "vectors";
  if (RESTART_KEYS.some((key) => !equal(current[key], next[key])))
    return "restart";
  if (SCOPE_KEYS.some((key) => !equal(current[key], next[key]))) return "scope";
  if (HOT_KEYS.some((key) => !equal(current[key], next[key]))) return "hot";
  return equal(current, next) ? "none" : "hot";
}

export function cloneSettings(
  settings: VaultSearchSettings,
): VaultSearchSettings {
  return {
    ...settings,
    includeGlobs: [...settings.includeGlobs],
    excludeGlobs: [...settings.excludeGlobs],
    wikiFolders: [...settings.wikiFolders],
    favoriteAnswerModels: (settings.favoriteAnswerModels || []).map(
      (favorite) => ({ ...favorite }),
    ),
    // Nested agent-extension structures must never alias the source object:
    // draft edits would otherwise mutate saved settings in place.
    mcpServers: (settings.mcpServers || []).map((server) => ({
      ...server,
      args: [...server.args],
      envNames: [...server.envNames],
      toolPolicies: { ...server.toolPolicies },
    })),
    skillRoots: (settings.skillRoots || []).map((root) => ({ ...root })),
    enabledSkills: [...(settings.enabledSkills || [])],
    mcpHttpUrlsMigrated: settings.mcpHttpUrlsMigrated,
  };
}

export function hotConfig(
  settings: VaultSearchSettings,
): Record<string, unknown> {
  return {
    bm25TopK: settings.bm25TopK,
    vectorTopK: settings.vectorTopK,
    finalTopK: settings.finalTopK,
    rrfK: settings.rrfK,
    maxChunksPerFile: settings.maxChunksPerFile,
    titleRrfWeight: settings.titleRrfWeight,
    prefixFallback: settings.prefixFallback,
    recencyMode: settings.recencyMode,
    recencyDateField: settings.recencyDateField,
    recencyCreatedProp: settings.recencyCreatedProp,
    synonymExpansion: settings.synonymExpansion,
    includeGlobs: settings.includeGlobs,
    excludeGlobs: settings.excludeGlobs,
    honorIgnoredFolders: settings.honorIgnoredFolders,
    indexBases: settings.indexBases,
    wikiFolders: settings.wikiFolders,
    answerProvider: settings.answerProvider,
    answerModel: settings.answerModel,
    answerReasoningEffort: settings.answerReasoningEffort,
    answerMaxContextChars: settings.answerMaxContextChars,
    answerMaxOutputTokens: settings.answerMaxOutputTokens,
    answerTimeoutSeconds: settings.answerTimeoutSeconds,
    answerDeepMaxTurns: settings.answerDeepMaxTurns,
    answerDeepMaxToolCallsPerTurn: settings.answerDeepMaxToolCallsPerTurn,
    answerProjectRules: settings.answerProjectRules,
    mobileExportEnabled: settings.mobileExportEnabled,
    mobileSnapshotFolder: settings.mobileSnapshotFolder,
    mobileEmbeddingModel: settings.mobileEmbeddingModel,
    mobileEmbeddingDim: settings.mobileEmbeddingDim,
    mobileExportAutoDebounceSeconds: settings.mobileExportAutoDebounceSeconds,
  };
}

/** Latest settings layout version. Bump when legacy defaults need to migrate. */
export const SETTINGS_VERSION = 4;
const LEGACY_DEFAULT_TOP = { bm25TopK: 30, vectorTopK: 30, finalTopK: 20 };

/** Migrate untouched legacy defaults to the benchmarked defaults.
 *
 * Only exact legacy defaults are migrated so users who customized any of the
 * three candidate-width values keep their choices. Missing settingsVersion is
 * treated as pre-migration; after migration the version is stamped so future
 * default changes do not keep rewriting user settings. Returns true when a
 * change was applied so the caller can persist it once. */
export function migrateSettings(settings: VaultSearchSettings): boolean {
  let changed = false;
  if ((settings.settingsVersion ?? 0) < 3) {
    // v3: agent-extension fields. Missing arrays/strings get defaults; the
    // extensions stay OFF so existing users see zero behavior change.
    settings.answerProjectRules = settings.answerProjectRules ?? "";
    settings.answerProjectRulesSource =
      settings.answerProjectRulesSource ?? "custom";
    settings.mcpEnabled = settings.mcpEnabled ?? false;
    settings.mcpServers = Array.isArray(settings.mcpServers)
      ? settings.mcpServers
      : [];
    settings.skillsEnabled = settings.skillsEnabled ?? false;
    settings.skillRoots = Array.isArray(settings.skillRoots)
      ? settings.skillRoots
      : [];
    settings.enabledSkills = Array.isArray(settings.enabledSkills)
      ? settings.enabledSkills
      : [];
    changed = true;
  }
  const initialVersion = settings.settingsVersion ?? 0;
  if (initialVersion < 3) {
    // v1/v2 legacy default upgrades: only apply when upgrading from pre-v3
    // so existing v3 users keep explicit modelIdleTimeoutSeconds = 0 and
    // custom top-K values when upgrading to v4.
    const top = {
      bm25TopK: settings.bm25TopK,
      vectorTopK: settings.vectorTopK,
      finalTopK: settings.finalTopK,
    };
    const untouched =
      top.bm25TopK === LEGACY_DEFAULT_TOP.bm25TopK &&
      top.vectorTopK === LEGACY_DEFAULT_TOP.vectorTopK &&
      top.finalTopK === LEGACY_DEFAULT_TOP.finalTopK;
    if (untouched) {
      settings.bm25TopK = 80;
      settings.vectorTopK = 80;
      settings.finalTopK = 40;
      changed = true;
    }
    if (settings.modelIdleTimeoutSeconds === 0) {
      settings.modelIdleTimeoutSeconds = 300;
      changed = true;
    }
  }
  if (initialVersion < 4) {
    // v4: mobile snapshot export fields (opt-in, off by default).
    settings.mobileExportEnabled = settings.mobileExportEnabled ?? false;
    settings.mobileSnapshotFolder =
      settings.mobileSnapshotFolder || DEFAULT_MOBILE_SNAPSHOT_FOLDER;
    settings.mobileEmbeddingModel =
      settings.mobileEmbeddingModel || "gemini-embedding-001";
    settings.mobileEmbeddingDim = Number(settings.mobileEmbeddingDim) || 768;
    const debounce = Number(settings.mobileExportAutoDebounceSeconds);
    settings.mobileExportAutoDebounceSeconds =
      Number.isFinite(debounce) && debounce >= 0 ? debounce : 45;
    changed = true;
  }
  if (!["auto", "seek", "snapshot"].includes(String(settings.mobileSearchBackend))) {
    settings.mobileSearchBackend = "auto";
    changed = true;
  }
  if (initialVersion >= SETTINGS_VERSION) return changed;
  settings.settingsVersion = SETTINGS_VERSION;
  return true;
}

/** Whether the stored pythonExecutable means "auto": an empty value or the
 *  bare command "python". In auto mode the service prefers a managed venv
 *  runtime (machine.json runtimes, cuda then cpu) and falls back to the PATH
 *  python; an explicit path is used as-is. */
export function isAutoPython(value: string | undefined): boolean {
  const trimmed = (value || "").trim();
  return trimmed === "" || trimmed === "python";
}
