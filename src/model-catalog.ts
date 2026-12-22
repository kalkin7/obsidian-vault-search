import type { LLMProviderId } from "./types";

type RawProviderModel = { id: string; created: number };

// The OpenAI models endpoint includes models that cannot answer the plugin's
// grounded text prompt (audio, transcription, embeddings, and so on).
const OPENAI_NON_CHAT_MARKERS = [
  "audio",
  "dall-e",
  "embedding",
  "image",
  "moderation",
  "realtime",
  "transcribe",
  "tts",
  "whisper",
] as const;

// The models endpoint also lists dated snapshot ids (gpt-4o-2024-08-06). The
// undated alias (gpt-4o) always resolves to the newest snapshot, so dated ids
// only clutter the model picker.
const OPENAI_DATED_SNAPSHOT = /-\d{4}-\d{2}-\d{2}$/;

export function isSelectableAnswerModel(
  provider: LLMProviderId,
  modelId: string,
): boolean {
  if (provider !== "openai") return true;
  const normalized = modelId.trim().toLowerCase();
  if (
    !normalized ||
    OPENAI_NON_CHAT_MARKERS.some((marker) => normalized.includes(marker))
  ) {
    return false;
  }
  if (OPENAI_DATED_SNAPSHOT.test(normalized)) return false;
  // The endpoint does not expose a capability field, so keep the known text
  // model families supported by the Responses adapter.
  return /^(?:gpt(?:-|$)|chatgpt-|codex-|o\d+(?:-|$))/.test(normalized);
}

export function normalizeProviderModels(
  provider: LLMProviderId,
  data: unknown[],
): string[] {
  const models = data
    .map((item: unknown): RawProviderModel | null => {
      if (!item || typeof item !== "object") return null;
      const value = item as {
        id?: unknown;
        created?: unknown;
        supported_endpoints?: unknown;
      };
      const id = typeof value.id === "string" ? value.id.trim() : "";
      if (!id || !isSelectableAnswerModel(provider, id)) return null;
      if (
        provider === "command-code" &&
        Array.isArray(value.supported_endpoints) &&
        value.supported_endpoints.length > 0
      ) {
        const supportsChatCompletions = value.supported_endpoints.some(
          (endpoint) =>
            typeof endpoint === "string" &&
            endpoint.trim().toLowerCase().endsWith("/chat/completions"),
        );
        if (!supportsChatCompletions) return null;
      }
      return {
        id,
        created: typeof value.created === "number" ? value.created : 0,
      };
    })
    .filter((item): item is RawProviderModel => item !== null)
    .sort((a, b) => b.created - a.created || a.id.localeCompare(b.id));
  return [...new Set(models.map((item) => item.id))].slice(0, 200);
}

export function chooseProviderModel(
  availableModels: string[],
  rememberedModel: string | undefined,
  fallbackModel: string,
): string {
  const remembered = rememberedModel?.trim() || "";
  if (availableModels.length) {
    return availableModels.includes(remembered)
      ? remembered
      : availableModels[0];
  }
  return remembered || fallbackModel;
}
