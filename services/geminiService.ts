import type {
  AdaptationConfig,
  AuTrope,
  ChapterTwist,
  ChronicleEntry,
  CompiledStoryResult,
  CreatorConfig,
  GameContextState,
  NarrativePov,
  TurnResponse,
  WorldBibleResult,
} from "../types";

export class NarrativeApiError extends Error {
  code?: string;
  status: number;

  constructor(message: string, status = 500, code?: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

async function postJson<T>(url: string, body: unknown): Promise<T> {
  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });

  const data = (await response.json().catch(() => ({}))) as {
    error?: string;
    code?: string;
  } & T;

  if (!response.ok) {
    throw new NarrativeApiError(
      data?.error || `Request failed (${response.status})`,
      response.status,
      data?.code
    );
  }

  return data;
}

export async function analyzeSourceMaterialChapters(
  sourceMaterial: string,
  language: string
): Promise<ChapterTwist[]> {
  const data = await postJson<{ twists: ChapterTwist[] }>(
    "/api/narrative/analyze-chapters",
    { sourceMaterial, language }
  );
  return Array.isArray(data.twists) ? data.twists : [];
}

export async function regenerateWhatIf(
  sourceMaterial: string,
  currentTwist: string,
  language: string,
  auTrope?: AuTrope
): Promise<string> {
  const data = await postJson<{ twist: string }>(
    "/api/narrative/regenerate-twist",
    { sourceMaterial, currentTwist, language, auTrope }
  );
  return data.twist || currentTwist;
}

export async function generateWorldBible(
  config: CreatorConfig
): Promise<WorldBibleResult> {
  return postJson<WorldBibleResult>("/api/narrative/world-bible", config);
}

export async function analyzeAdaptation(
  config: AdaptationConfig
): Promise<WorldBibleResult> {
  return postJson<WorldBibleResult>("/api/narrative/analyze-adaptation", config);
}

export async function generateNextTurn(
  context: GameContextState,
  userAction: string,
  language: "Russian" | "English"
): Promise<TurnResponse> {
  return postJson<TurnResponse>("/api/narrative/turn", {
    context,
    userAction,
    language,
  });
}

export async function generateSceneImage(
  imagePrompt: string
): Promise<string> {
  const data = await postJson<{ imageDataUrl: string }>(
    "/api/narrative/scene-image",
    { imagePrompt }
  );
  return data.imageDataUrl;
}

export async function compileFanficStory(params: {
  worldBible: string;
  chronicle: ChronicleEntry[];
  titleHint: string;
  language: "Russian" | "English";
  auTrope?: AuTrope;
  narrativePov?: NarrativePov;
}): Promise<CompiledStoryResult> {
  return postJson<CompiledStoryResult>("/api/narrative/compile-story", params);
}
