import type { LLMProviderId, VaultSearchSettings } from "./types";

export const PLUGIN_ID = "obsidian-vault-search";
export const PROTOCOL_VERSION = 1;
export const VIEW_TYPE_VAULT_AI_SEARCH = "vault-ai-search";
export const VIEW_TYPE_WIKI_DASHBOARD = "vault-search-wiki-dashboard";
export const BACKEND_VERSION = "0.1.77";
export const GITHUB_REPO = "kalkin7/obsidian-vault-search";

/** Bounds mirrored by the Python side (plan §6.2/§6.3). */
export const MAX_PROJECT_RULES_CHARS = 32_000;
export const MAX_MCP_SERVERS = 20;
export const MAX_MCP_ARGS = 64;
export const MAX_MCP_ARG_CHARS = 2_048;
export const MAX_MCP_URL_CHARS = 2_048;
/** Must match the mcp pin in backend/requirements*.txt. The official SDK 1.x
 *  line is required: the unrelated PyPI "mcp" 2.0.0 distro ships a different
 *  API (streamable_http_client) that this plugin cannot drive. */
export const MCP_SDK_SPEC = "mcp==1.28.1";
export const MAX_SKILL_ROOTS = 20;
export const MCP_SECRET_PAYLOAD_LIMIT_BYTES = 32 * 1024;
export const MCP_SECRET_NAME_MAX = 128;
export const MCP_SECRET_VALUE_MAX = 8 * 1024;

export const MODEL_PROFILES: Record<
  string,
  {
    name: string;
    modelId: string;
    queryPrefix: string;
    documentPrefix: string;
    note: string;
  }
> = {
  "multilingual-e5-base": {
    name: "Multilingual E5 Base (권장, 저자원, MIT)",
    modelId: "intfloat/multilingual-e5-base",
    queryPrefix: "query: ",
    documentPrefix: "passage: ",
    note: "현재 K_Notes 기본 모델. 약 1.2GB 메모리, ONNX CUDA/TensorRT 지원.",
  },
  "jina-v5-nano": {
    name: "Jina v5 Text Nano Retrieval (고성능·저VRAM, ONNX 지원, CC BY-NC 4.0)",
    modelId: "jinaai/jina-embeddings-v5-text-nano-retrieval",
    queryPrefix: "Query: ",
    documentPrefix: "Document: ",
    note: "768차원, 최대 8,192토큰(ONNX 기본 1,024). 약 0.7GB VRAM, DEV72 MRR@10 0.9152. 비상업용(CC BY-NC 4.0) 라이선스.",
  },
  "bge-m3": {
    name: "BGE-M3 (고성능, 고자원)",
    modelId: "BAAI/bge-m3",
    queryPrefix: "",
    documentPrefix: "",
    note: "약 2.3GB 메모리. 모델 변경 후 벡터 재구축이 필요합니다.",
  },
  koe5: {
    name: "KoE5 (한국어 특화, 고자원)",
    modelId: "nlpai-lab/KoE5",
    queryPrefix: "query: ",
    documentPrefix: "passage: ",
    note: "한국어 특화 모델. 약 2.3GB 메모리입니다.",
  },
  custom: {
    name: "사용자 지정 Sentence Transformers 모델",
    modelId: "",
    queryPrefix: "",
    documentPrefix: "",
    note: "Hugging Face 모델 ID와 접두어를 직접 지정합니다.",
  },
};

export const GEMINI_EMBEDDING_SECRET_ID = "vault-search-gemini-api-key";
export const GEMINI_EMBEDDING_ENV = "GEMINI_API_KEY";
export const GEMINI_EMBEDDING_DEFAULT_MODEL = "gemini-embedding-001";
export const GEMINI_EMBEDDING_DEFAULT_DIM = 768;
export const DEFAULT_MOBILE_SNAPSHOT_FOLDER = "AI Vault Search/mobile-index";

export const DEFAULT_SETTINGS: VaultSearchSettings = {
  loadPolicy: "first-search",
  pythonExecutable: "python",
  modelProfile: "multilingual-e5-base",
  modelId: "intfloat/multilingual-e5-base",
  engine: "onnx",
  provider: "auto",
  device: "auto",
  queryPrefix: "query: ",
  documentPrefix: "passage: ",
  normalizeEmbeddings: true,
  includeGlobs: ["**/*.md"],
  excludeGlobs: [".obsidian/**", "**/node_modules/**"],
  honorIgnoredFolders: true,
  indexBases: true,
  wikiFolders: ["5_Wiki/issues", "5_Wiki/entities", "5_Wiki/decisions"],
  chunkChars: 400,
  chunkOverlap: 60,
  chunkingStrategy: "paragraph-v1",
  bm25TopK: 80,
  vectorTopK: 80,
  finalTopK: 40,
  rrfK: 60,
  maxChunksPerFile: 1,
  titleRrfWeight: 1,
  prefixFallback: true,
  recencyMode: "off",
  recencyDateField: "modified",
  recencyCreatedProp: "created",
  synonymExpansion: false,
  syncDebounceMs: 1500,
  autoSync: true,
  startupReconcile: true,
  modelIdleTimeoutSeconds: 300,
  answerProvider: "openai",
  answerModel: "",
  answerReasoningEffort: "auto",
  favoriteAnswerModels: [],
  answerMaxContextChars: 24000,
  answerMaxOutputTokens: 4000,
  answerTimeoutSeconds: 60,
  answerDeepMaxTurns: 10,
  answerDeepMaxToolCallsPerTurn: 6,
  historyFolder: "AI Vault Search/history",
  historyAutosave: true,
  historyMaxEntries: 0,
  // Persisted fetched model lists (see VaultSearchSettings.fetchedProviderModels).
  fetchedProviderModels: {},
  // --- API agent extensions (all off by default) ---
  answerProjectRules: "",
  answerProjectRulesSource: "custom",
  mcpEnabled: false,
  mcpServers: [],
  skillsEnabled: false,
  skillRoots: [],
  enabledSkills: [],
  mobileSearchBackend: "auto",
  mobileExportEnabled: false,
  mobileSnapshotFolder: DEFAULT_MOBILE_SNAPSHOT_FOLDER,
  mobileEmbeddingModel: GEMINI_EMBEDDING_DEFAULT_MODEL,
  mobileEmbeddingDim: GEMINI_EMBEDDING_DEFAULT_DIM,
  mobileExportAutoDebounceSeconds: 45,
};

export const LLM_PROVIDER_DEFAULTS = {
  openai: {
    name: "OpenAI Responses API",
    model: "gpt-5.6",
    env: "OPENAI_API_KEY",
  },
  "opencode-go": {
    name: "OpenCode Go",
    // OpenCode Go renamed this catalog entry (deepseek-v4-flash is retired).
    model: "deepseek-v4.1-flash",
    env: "OPENCODE_GO_API_KEY",
  },
  "command-code": {
    name: "Command Code",
    model: "deepseek/deepseek-v4.1-flash",
    env: "COMMAND_CODE_API_KEY",
  },
  deepseek: {
    name: "DeepSeek",
    model: "deepseek-v4-flash",
    env: "DEEPSEEK_API_KEY",
  },
} as const;

export const LLM_SECRET_IDS = {
  openai: "vault-search-openai-api-key",
  "opencode-go": "vault-search-opencode-go-api-key",
  "command-code": "vault-search-command-code-api-key",
  deepseek: "vault-search-deepseek-api-key",
} as const;

export const LLM_MODEL_ENDPOINTS = {
  openai: "https://api.openai.com/v1/models",
  // The Go gateway moved from /zen/go to /inference/go (the old path still
  // resolves, but the documented base URL is the former).
  "opencode-go": "https://opencode.ai/inference/go/v1/models",
  "command-code": "https://api.commandcode.ai/provider/v1/models",
  deepseek: "https://api.deepseek.com/models",
} as const;

/** Chat endpoints probed to validate a key. The models endpoint does not check
 *  credentials, so a real completion request is the only reliable proof. */
export const LLM_CHAT_ENDPOINTS = {
  openai: "https://api.openai.com/v1/responses",
  "opencode-go": "https://opencode.ai/inference/go/openai/v1/chat/completions",
  "command-code": "https://api.commandcode.ai/provider/v1/chat/completions",
  deepseek: "https://api.deepseek.com/chat/completions",
} as const;

/** Sent so gateways can identify the client instead of a generic HTTP stack.
 *  A browser-like User-Agent avoids Cloudflare 403 error 1010 bot filtering. */
export const LLM_CLIENT_USER_AGENT =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) " +
  "AppleWebKit/537.36 (KHTML, like Gecko) " +
  "Chrome/126.0.0.0 Safari/537.36 " +
  "obsidian-vault-search";

/** OpenCode Go dropped `deepseek-v4-flash`; saved settings keep the old id
 *  until they are migrated, which would fail with "Model is unavailable". */
export const RETIRED_MODEL_ALIASES: Record<string, string> = {
  "deepseek-v4-flash": "deepseek-v4.1-flash",
};

export function migrateModelId(model: string, provider?: LLMProviderId): string {
  const trimmed = model.trim();
  if (provider && provider !== "opencode-go") return trimmed;
  return RETIRED_MODEL_ALIASES[trimmed] || trimmed;
}

/** Reasoning-effort levels each model supports.
 *
 *  Official references (checked when models are updated via 모델 최신화):
 *  - OpenAI: https://platform.openai.com/docs/guides/reasoning (effort values
 *    none/minimal/low/medium/high/xhigh/max; model pages list subsets) and
 *    the gpt-5.6-luna / gpt-5.6-terra model pages.
 *  - DeepSeek: https://api-docs.deepseek.com/api/create-chat-completion
 *    (none/low/high/max; low maps to high, no medium).
 *  - GLM/Zhipu: https://docs.bigmodel.cn/cn/guide/start/concept-param
 *    (none/low/high/max; low maps to high).
 *  - Kimi: https://www.kimi.com/help/kimi-api/api-troubleshooting
 *    (K3 reasons always: low/high/max, no none).
 *  - xAI Grok: OpenAI-style set (none/low/medium/high).
 *  - OpenCode Go gateway: https://opencode.ai/docs/go (passes reasoning_effort
 *    through; unknown models fall back to the provider default below).
 *
 *  When adding a newly fetched model, consult the provider docs above and add
 *  an entry here; until then the provider default (below) applies. "auto" is
 *  always offered on top of the levels. */
const REASONING_EFFORT_LEVELS: Record<string, readonly string[]> = {
  "gpt-5.6-luna": ["none", "low", "medium", "high", "xhigh", "max"],
  "gpt-5.6-terra": ["none", "low", "medium", "high", "xhigh", "max"],
  "deepseek-v4.1-flash": ["none", "low", "high", "max"],
  "deepseek-v4.1-flash-fast": ["none", "low", "high", "max"],
  "deepseek-v4-flash": ["none", "low", "high", "max"],
  "deepseek-v4-pro": ["none", "low", "high", "max"],
  "glm-5": ["none", "low", "high", "max"],
  "glm-5.1": ["none", "low", "high", "max"],
  "glm-5.2": ["none", "low", "high", "max"],
  "glm-5.3": ["none", "low", "high", "max"],
  "kimi-k3": ["low", "high", "max"],
  "kimi-k2.7-code": ["low", "high", "max"],
  "kimi-k2.6": ["low", "high", "max"],
  "kimi-k2.5": ["low", "high", "max"],
  "grok-4.5": ["none", "low", "medium", "high"],
};

/** Per-provider fallback for models not in the curated table, so newly
 *  fetched models still get sensible effort options until they are added
 *  above. */
const PROVIDER_REASONING_DEFAULTS: Record<LLMProviderId, readonly string[]> = {
  openai: ["none", "low", "medium", "high", "xhigh", "max"],
  "opencode-go": ["none", "low", "medium", "high", "max"],
  "command-code": ["none", "low", "medium", "high", "max"],
  deepseek: ["none", "low", "high", "max"],
};

const DEFAULT_REASONING_LEVELS: readonly string[] = [
  "none",
  "low",
  "medium",
  "high",
  "max",
];

/** Levels available for a model (and provider fallback), excluding the
 *  always-present "auto". Evaluated on every model refresh (모델 최신화) so
 *  the composer selector tracks the current model. */
export function reasoningEffortLevels(
  provider: LLMProviderId,
  model: string,
): string[] {
  const levels =
    REASONING_EFFORT_LEVELS[model] ||
    (model.includes("/")
      ? REASONING_EFFORT_LEVELS[model.slice(model.lastIndexOf("/") + 1)]
      : undefined);
  if (levels) return [...levels];
  const providerDefault = PROVIDER_REASONING_DEFAULTS[provider];
  return providerDefault ? [...providerDefault] : [...DEFAULT_REASONING_LEVELS];
}
