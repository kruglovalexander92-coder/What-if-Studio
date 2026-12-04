import express, { type Request, type Response, type NextFunction } from "express";
import path from "path";
import { fileURLToPath } from "url";
import { GoogleGenAI, ThinkingLevel, Type, type Schema } from "@google/genai";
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
} from "./types";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

class ApiHttpError extends Error {
  status: number;
  code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === "PLACEHOLDER_API_KEY") {
    throw new ApiHttpError(
      503,
      "MISSING_API_KEY",
      "Gemini API key is not configured. Please check Settings > Secrets."
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build",
      },
    },
  });
}

function mapGeminiError(err: unknown): ApiHttpError {
  if (err instanceof ApiHttpError) return err;
  const anyErr = err as { status?: number; message?: string; code?: string } | undefined;
  const status = typeof anyErr?.status === "number" ? anyErr.status : 500;
  const rawMsg = typeof anyErr?.message === "string" ? anyErr.message : "AI request failed";

  if (status === 403 || rawMsg.includes("PERMISSION_DENIED")) {
    return new ApiHttpError(
      403,
      "PERMISSION_DENIED",
      "Permission denied. Please verify your API key in Settings > Secrets."
    );
  }
  if (status === 400 || rawMsg.includes("API_KEY_INVALID")) {
    return new ApiHttpError(
      400,
      "INVALID_REQUEST",
      "The AI request could not be completed. Please verify your input and API key in Settings > Secrets."
    );
  }
  if (status === 429 || rawMsg.includes("RESOURCE_EXHAUSTED")) {
    return new ApiHttpError(
      429,
      "RESOURCE_EXHAUSTED",
      "Rate limit or quota reached. Please wait a moment or check your billing-enabled key in Settings > Secrets."
    );
  }
  if (status === 404 || rawMsg.includes("NOT_FOUND")) {
    return new ApiHttpError(
      404,
      "MODEL_NOT_FOUND",
      "Requested AI model is unavailable."
    );
  }
  return new ApiHttpError(500, "AI_ENGINE_ERROR", "The narrative engine encountered an error. Please retry.");
}

async function withRetry<T>(fn: () => Promise<T>, maxRetries = 2): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastError = err;
      const anyErr = err as { status?: number };
      const status = anyErr?.status;
      const retryable = status === undefined || status >= 500;
      if (!retryable || attempt === maxRetries) {
        throw err;
      }
      await new Promise((resolve) => setTimeout(resolve, 450 * Math.pow(2, attempt)));
    }
  }
  throw lastError;
}

function assertNonEmptyString(value: unknown, field: string, maxLen = 600): string {
  if (typeof value !== "string") {
    throw new ApiHttpError(400, "VALIDATION_ERROR", `${field} must be a string.`);
  }
  const trimmed = value.trim();
  if (!trimmed) {
    throw new ApiHttpError(400, "VALIDATION_ERROR", `${field} is required.`);
  }
  if (trimmed.length > maxLen) {
    throw new ApiHttpError(400, "VALIDATION_ERROR", `${field} exceeds ${maxLen} characters.`);
  }
  return trimmed;
}

function optionalString(value: unknown, maxLen = 1000): string {
  if (typeof value !== "string") return "";
  return value.trim().slice(0, maxLen);
}

function normalizeLanguage(lang: unknown): "Russian" | "English" {
  return lang === "English" ? "English" : "Russian";
}

function safeJsonParse<T>(rawText: string | undefined, fallback: T): T {
  if (!rawText) return fallback;
  try {
    return JSON.parse(rawText) as T;
  } catch {
    return fallback;
  }
}

const TROPE_MAP: Record<AuTrope, string> = {
  canon_divergence: "Canon Divergence: branch sharply from a pivotal canonical moment while preserving authentic character voices.",
  fix_it: "Fix-It AU: give characters a second chance, foresight, or timely intervention to avert tragedy or rewrite a flawed ending.",
  role_swap: "Role Swap AU: invert moral alignments, social roles, or hero/antagonist positions from the opening scene.",
  missing_scene: "Missing Scene / Unseen POV: explore hidden conversations, unspoken motives, and events occurring between canon chapters.",
  modern_au: "Modern AU: reimagine the characters, dynamics, and core conflicts inside a contemporary urban setting.",
  crossover: "Crossover / World Collision: weave colliding mythologies, laws of magic/technology, and unexpected character pairings.",
};

const POV_MAP: Record<NarrativePov, string> = {
  third_literary: "Close Third-Person Literary Prose (deep interiority, atmospheric description, rich dialogue).",
  first_person: "First-Person Intimate Voice (direct internal monologue, subjective perception, emotional immediacy).",
  screenplay: "Cinematic Scene & Dialogue-Driven Format (crisp visual beats, sharp subtext, vivid character interplay).",
};

const chapterTwistSchema: Schema = {
  type: Type.ARRAY,
  items: {
    type: Type.OBJECT,
    properties: {
      chapterTitle: { type: Type.STRING },
      twistDescription: { type: Type.STRING },
      dramaticWeight: { type: Type.INTEGER },
      chaosCoefficient: { type: Type.INTEGER },
      plotForecast: { type: Type.STRING },
      endingImpact: { type: Type.STRING },
    },
    required: [
      "chapterTitle",
      "twistDescription",
      "dramaticWeight",
      "chaosCoefficient",
      "plotForecast",
      "endingImpact",
    ],
  },
};

const compiledStorySchema: Schema = {
  type: Type.OBJECT,
  properties: {
    title: { type: Type.STRING, description: "Evocative literary title for this fanfic chapter or alternate timeline." },
    premise: { type: Type.STRING, description: "A 1-2 sentence 'What if...' epigraph summarizing the divergence." },
    body: { type: Type.STRING, description: "Cohesive, publication-ready literary prose uniting all turns and choices smoothly without game-UI prompts." },
  },
  required: ["title", "premise", "body"],
};

const worldBibleSchema: Schema = {
  type: Type.OBJECT,
  properties: {
    worldBible: {
      type: Type.STRING,
      description:
        "Comprehensive lore, setting rules, atmosphere, key factions/characters, protagonist appearance and clothing.",
    },
    currencyName: {
      type: Type.STRING,
      description: "The local currency unit name (e.g., Rubles, Crowns, Credits, Florins).",
    },
    initialLocation: {
      type: Type.STRING,
      description: "The starting location name in the story's language.",
    },
    initialCharacterLog: {
      type: Type.STRING,
      description: "Concise baseline appearance, attire, and physical condition of the protagonist.",
    },
  },
  required: ["worldBible", "currencyName", "initialLocation", "initialCharacterLog"],
};

const turnResponseSchema: Schema = {
  type: Type.OBJECT,
  properties: {
    narrative: { type: Type.STRING, description: "The story prose for this turn (2-4 rich paragraphs)." },
    choices: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          id: { type: Type.STRING },
          text: { type: Type.STRING },
          type: { type: Type.STRING, enum: ["lore", "dramatic"] },
        },
        required: ["id", "text", "type"],
      },
    },
    characterUpdate: {
      type: Type.STRING,
      description: "Updated physical appearance, attire, injuries, or equipment of the protagonist.",
    },
    stateUpdate: {
      type: Type.OBJECT,
      properties: {
        chaos: { type: Type.INTEGER, description: "Updated absolute chaos score from 0 to 100." },
        fate: { type: Type.INTEGER, description: "Updated absolute fate score from 0 to 100." },
        progress: { type: Type.INTEGER, description: "Updated story completion progress from 0 to 100." },
        health: { type: Type.INTEGER, description: "Updated protagonist health from 0 to 100." },
        money: { type: Type.INTEGER, description: "Updated protagonist currency balance (>= 0)." },
        reputation: { type: Type.INTEGER, description: "Updated reputation from -100 to 100." },
      },
    },
    inventoryUpdate: {
      type: Type.OBJECT,
      properties: {
        add: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              id: { type: Type.STRING },
              name: { type: Type.STRING },
              description: { type: Type.STRING },
              type: { type: Type.STRING, enum: ["food", "medicine", "gear", "clue", "utility"] },
              quantity: { type: Type.INTEGER },
              effect: { type: Type.STRING },
            },
            required: ["id", "name", "description", "type", "quantity"],
          },
        },
        removeIds: { type: Type.ARRAY, items: { type: Type.STRING } },
      },
    },
    locationUpdate: {
      type: Type.OBJECT,
      properties: {
        current: { type: Type.STRING },
        hierarchyUpdate: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              id: { type: Type.STRING },
              name: { type: Type.STRING },
              status: { type: Type.STRING, enum: ["visited", "known", "unknown"] },
            },
            required: ["id", "name", "status"],
          },
        },
      },
    },
    worldFlagsUpdate: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          name: { type: Type.STRING },
          value: { type: Type.BOOLEAN },
        },
        required: ["name", "value"],
      },
    },
    chapterAdvance: {
      type: Type.BOOLEAN,
      description: "True only when a major narrative act or chapter transition occurs.",
    },
    imagePrompt: {
      type: Type.STRING,
      description: "Detailed English visual scene description suitable for cinematic illustration.",
    },
  },
  required: ["narrative", "choices"],
};

const TONE_MAP: Record<number, string> = {
  [-2]: "Cheerful, lighthearted, witty, and optimistic",
  [-1]: "Warm, sympathetic, and engaging",
  [0]: "Balanced literary voice faithful to the genre and source author",
  [1]: "Dramatic, poetic, emotionally intense, and solemn",
  [2]: "Dark, suspenseful, claustrophobic, and foreboding",
};

const TEXT_MODEL = "gemini-4-hydrogen";
const IMAGE_MODEL = "gemini-3.1-flash-lite-image";

async function startServer() {
  const app = express();
  app.use(express.json({ limit: "1mb" }));

  app.use((_req: Request, res: Response, next: NextFunction) => {
    res.setHeader("X-Content-Type-Options", "nosniff");
    next();
  });

  app.post("/api/narrative/analyze-chapters", async (req: Request, res: Response, next: NextFunction) => {
    try {
      const sourceMaterial = assertNonEmptyString(req.body?.sourceMaterial, "sourceMaterial", 300);
      const language = normalizeLanguage(req.body?.language);
      const ai = getAiClient();

      const prompt = `Perform a deep literary analysis of "${sourceMaterial}".
1. Identify 4 to 6 pivotal chapters or turning points.
2. For each, propose an inventive, concrete "What if" divergence twist.
3. Assign integer metrics: dramaticWeight (1-100) and chaosCoefficient (1-100).
4. Provide a concise plotForecast and endingImpact.
Write all text values in ${language}.`;

      const response = await withRetry(() =>
        ai.models.generateContent({
          model: TEXT_MODEL,
          contents: prompt,
          config: {
            responseMimeType: "application/json",
            responseSchema: chapterTwistSchema,
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          },
        })
      );

      const twists = safeJsonParse<ChapterTwist[]>(response.text, []);
      res.json({ twists });
    } catch (err) {
      next(err);
    }
  });

  app.post("/api/narrative/regenerate-twist", async (req: Request, res: Response, next: NextFunction) => {
    try {
      const sourceMaterial = assertNonEmptyString(req.body?.sourceMaterial, "sourceMaterial", 300);
      const currentTwist = optionalString(req.body?.currentTwist, 600);
      const language = normalizeLanguage(req.body?.language);
      const auTrope = req.body?.auTrope as AuTrope | undefined;
      const tropeContext = auTrope && TROPE_MAP[auTrope] ? `Focus on the trope — ${TROPE_MAP[auTrope]}` : "";
      const ai = getAiClient();

      const prompt = `Based on the work or universe "${sourceMaterial}"${
        currentTwist ? `, avoiding the previous premise "${currentTwist}"` : ""
      }, propose ONE fresh, high-stakes, character-driven "What if...?" divergence point for an alternate plotline or fanfiction.
${tropeContext}
Output ONLY the single "What if..." premise in ${language}, without quotes or extra commentary.`;

      const response = await withRetry(() =>
        ai.models.generateContent({
          model: TEXT_MODEL,
          contents: prompt,
          config: {
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          },
        })
      );

      res.json({ twist: response.text?.trim() || currentTwist });
    } catch (err) {
      next(err);
    }
  });

  app.post("/api/narrative/world-bible", async (req: Request, res: Response, next: NextFunction) => {
    try {
      const body = req.body as Partial<CreatorConfig>;
      const genre = assertNonEmptyString(body?.genre, "genre", 200);
      const setting = assertNonEmptyString(body?.setting, "setting", 1500);
      const protagonist = assertNonEmptyString(body?.protagonist, "protagonist", 500);
      const tone = optionalString(body?.tone, 200);
      const language = normalizeLanguage(body?.language);
      const tropeDesc = body?.auTrope && TROPE_MAP[body.auTrope] ? TROPE_MAP[body.auTrope] : "";
      const povDesc = body?.narrativePov && POV_MAP[body.narrativePov] ? POV_MAP[body.narrativePov] : "";
      const ai = getAiClient();

      const prompt = `Create a structured "What If?" Alternate Story World Bible in ${language}.
Genre: ${genre}
Setting & Premise: ${setting}
Protagonist: ${protagonist}
${tone ? `Narrative Tone: ${tone}` : ""}
${tropeDesc ? `Creative Trope: ${tropeDesc}` : ""}
${povDesc ? `Writing Format / POV: ${povDesc}` : ""}
Include atmospheric rules, central "What if?" tension, starting characters/factions, local currency name, starting location name, and the protagonist's initial appearance/gear log.`;

      const response = await withRetry(() =>
        ai.models.generateContent({
          model: TEXT_MODEL,
          contents: prompt,
          config: {
            responseMimeType: "application/json",
            responseSchema: worldBibleSchema,
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          },
        })
      );

      const result = safeJsonParse<WorldBibleResult>(response.text, {
        worldBible: `${genre} — ${setting}. Protagonist: ${protagonist}.`,
        currencyName: language === "Russian" ? "Монеты" : "Coins",
        initialLocation: language === "Russian" ? "Начало ветки" : "Prologue",
        initialCharacterLog: protagonist,
      });
      res.json(result);
    } catch (err) {
      next(err);
    }
  });

  app.post("/api/narrative/analyze-adaptation", async (req: Request, res: Response, next: NextFunction) => {
    try {
      const body = req.body as Partial<AdaptationConfig>;
      const sourceMaterial = assertNonEmptyString(body?.sourceMaterial, "sourceMaterial", 300);
      const deviationPoint = assertNonEmptyString(body?.deviationPoint, "deviationPoint", 1000);
      const language = normalizeLanguage(body?.language);
      const tropeDesc = body?.auTrope && TROPE_MAP[body.auTrope] ? TROPE_MAP[body.auTrope] : "";
      const povDesc = body?.narrativePov && POV_MAP[body.narrativePov] ? POV_MAP[body.narrativePov] : "";
      const ai = getAiClient();

      const prompt = `Analyze an alternate plotline / fanfiction adaptation of "${sourceMaterial}" starting from the "What if?" divergence point: "${deviationPoint}".
Write all output in ${language}.
${tropeDesc ? `AU / Fanfiction Format: ${tropeDesc}` : ""}
${povDesc ? `Narrative POV: ${povDesc}` : ""}
Establish canon character voices, clothing, speech patterns, central ripple effects of the divergence, appropriate historical/fictional currency name, exact starting location, and protagonist baseline character log.`;

      const response = await withRetry(() =>
        ai.models.generateContent({
          model: TEXT_MODEL,
          contents: prompt,
          config: {
            responseMimeType: "application/json",
            responseSchema: worldBibleSchema,
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          },
        })
      );

      const result = safeJsonParse<WorldBibleResult>(response.text, {
        worldBible: `${sourceMaterial}. Divergence: ${deviationPoint}`,
        currencyName: language === "Russian" ? "Монеты" : "Coins",
        initialLocation: language === "Russian" ? "Точка расхождения" : "Divergence Point",
        initialCharacterLog: sourceMaterial,
      });
      res.json(result);
    } catch (err) {
      next(err);
    }
  });

  app.post("/api/narrative/turn", async (req: Request, res: Response, next: NextFunction) => {
    try {
      const context = req.body?.context as GameContextState | undefined;
      const userAction = assertNonEmptyString(req.body?.userAction, "userAction", 1000);
      const language = normalizeLanguage(req.body?.language);

      if (!context || typeof context !== "object" || !context.stats || !context.world) {
        throw new ApiHttpError(400, "VALIDATION_ERROR", "Invalid game context.");
      }

      const rawTone = Number(context.narratorTone ?? 0);
      const clampedTone = Math.max(-2, Math.min(2, Number.isFinite(rawTone) ? Math.round(rawTone) : 0));
      const toneDesc = TONE_MAP[clampedTone] || TONE_MAP[0];
      const tropeDesc = context.auTrope && TROPE_MAP[context.auTrope] ? TROPE_MAP[context.auTrope] : "";
      const povDesc = context.narrativePov && POV_MAP[context.narrativePov] ? POV_MAP[context.narrativePov] : POV_MAP.third_literary;

      const worldBible = optionalString(context.worldBible, 12000);
      const characterLog = optionalString(context.characterLog, 2000);
      const historyItems = Array.isArray(context.history) ? context.history.slice(-12) : [];
      const historyLimit = historyItems
        .map((h) => `${h.role === "user" ? "Author Direction" : "Scene"}: ${optionalString(h.text, 1500)}`)
        .join("\n");

      const systemPrompt = `You are a co-author and literary director powering a "What If?" alternate timeline & fanfiction studio. Write ALL prose, choices, item names/descriptions, and location names in ${language} (except imagePrompt, which must be in concise cinematic English).

World Bible & Canon Anchor:
${worldBible}

Character Consistency Log:
${characterLog}

Requested Tone: ${toneDesc}.
Narrative POV & Format: ${povDesc}
${tropeDesc ? `Active Trope Focus: ${tropeDesc}` : ""}

NARRATIVE QUALITY RULES:
1. SPIRAL STORYTELLING: Advance the alternate plotline meaningfully every turn. Explore butterfly-effect consequences of the divergence. Never stall or repeat prior descriptions.
2. BRANCHING CHOICE DESIGN: Offer 3 distinct narrative directions (mix of 'lore' character/dialogue/investigative beats and 'dramatic' high-stakes turning points).
3. CHARACTER VOICE & CONSISTENCY: Keep canonical personalities, attire, injuries, and relationships authentic to the World Bible unless transformed by story events.
4. DEJA-VU PREVENTION: Avoid repeating adjectives or opening structures from recent turns.
5. SYSTEM ACCURACY: Update stateUpdate with absolute values (health 0-100, progress 0-100, chaos [canon divergence] 0-100, fate [plot tension] 0-100, reputation -100..100, money >= 0). Add or remove inventory items only when earned, found, bought, or consumed. Update locationHierarchy with discovered/visited locations.

Current State: ${JSON.stringify({
        stats: context.stats,
        world: {
          currentLocation: context.world.currentLocation,
          chapter: context.world.chapter,
          inventory: context.world.inventory,
          flags: context.world.flags,
          locationHierarchy: context.world.locationHierarchy,
        },
      })}

Recent History:
${historyLimit}`;

      const ai = getAiClient();
      const response = await withRetry(() =>
        ai.models.generateContent({
          model: TEXT_MODEL,
          contents: `Author Direction / Action: ${userAction}`,
          config: {
            systemInstruction: systemPrompt,
            responseMimeType: "application/json",
            responseSchema: turnResponseSchema,
            thinkingConfig: { thinkingLevel: ThinkingLevel.MEDIUM },
          },
        })
      );

      const raw = safeJsonParse<Record<string, unknown>>(response.text, {});
      if (Array.isArray(raw.worldFlagsUpdate)) {
        const flags: Record<string, boolean> = {};
        for (const f of raw.worldFlagsUpdate) {
          if (f && typeof f === "object" && typeof (f as { name?: unknown }).name === "string") {
            flags[(f as { name: string }).name] = Boolean((f as { value?: unknown }).value);
          }
        }
        raw.worldFlagsUpdate = flags;
      }

      if (typeof raw.narrative !== "string" || !raw.narrative.trim()) {
        throw new ApiHttpError(502, "EMPTY_RESPONSE", "The storyteller returned an empty turn. Please try again.");
      }

      res.json(raw as unknown as TurnResponse);
    } catch (err) {
      next(err);
    }
  });

  app.post("/api/narrative/compile-story", async (req: Request, res: Response, next: NextFunction) => {
    try {
      const worldBible = optionalString(req.body?.worldBible, 8000);
      const titleHint = optionalString(req.body?.titleHint, 200);
      const language = normalizeLanguage(req.body?.language);
      const chronicle = req.body?.chronicle as ChronicleEntry[] | undefined;
      const auTrope = req.body?.auTrope as AuTrope | undefined;
      const narrativePov = req.body?.narrativePov as NarrativePov | undefined;

      if (!Array.isArray(chronicle) || chronicle.length === 0) {
        throw new ApiHttpError(400, "VALIDATION_ERROR", "Chronicle has no scenes to compile.");
      }

      const trimmedEntries = chronicle
        .slice(-50)
        .map((e) =>
          e.type === "choice"
            ? `[Key Decision / Direction]: ${optionalString(e.text, 600)}`
            : optionalString(e.text, 2500)
        )
        .filter(Boolean)
        .join("\n\n");

      const tropeDesc = auTrope && TROPE_MAP[auTrope] ? TROPE_MAP[auTrope] : "";
      const povDesc = narrativePov && POV_MAP[narrativePov] ? POV_MAP[narrativePov] : POV_MAP.third_literary;

      const prompt = `Transform the following interactive alternate-timeline chronicle into a cohesive, polished fanfiction chapter / short story in ${language}.
${titleHint ? `Project / Fandom Reference: ${titleHint}` : ""}
${tropeDesc ? `AU Trope: ${tropeDesc}` : ""}
POV Style: ${povDesc}
${worldBible ? `World & Character Context:\n${worldBible.slice(0, 3000)}` : ""}

Guidelines:
- Smoothly weave every [Key Decision / Direction] directly into the prose as organic character choices and actions (do NOT leave bullet points or game prompts).
- Preserve all plot events, dialogue highlights, and emotional beats faithfully without inventing unrelated endings unless rounding off the final scene gracefully.
- Create an evocative title and a 1-2 sentence "What if..." premise epigraph.

Chronicle Draft:
${trimmedEntries}`;

      const ai = getAiClient();
      const response = await withRetry(() =>
        ai.models.generateContent({
          model: TEXT_MODEL,
          contents: prompt,
          config: {
            responseMimeType: "application/json",
            responseSchema: compiledStorySchema,
            thinkingConfig: { thinkingLevel: ThinkingLevel.MEDIUM },
          },
        })
      );

      const compiled = safeJsonParse<CompiledStoryResult>(response.text, {
        title: titleHint || (language === "Russian" ? "Альтернативная глава" : "Alternate Chapter"),
        premise: "",
        body: trimmedEntries,
      });

      res.json(compiled);
    } catch (err) {
      next(err);
    }
  });

  app.post("/api/narrative/scene-image", async (req: Request, res: Response, next: NextFunction) => {
    try {
      const imagePrompt = assertNonEmptyString(req.body?.imagePrompt, "imagePrompt", 1200);
      const ai = getAiClient();

      const response = await ai.models.generateContent({
        model: IMAGE_MODEL,
        contents: `Cinematic literary illustration, painterly realism, atmospheric lighting, cohesive color grading, no text or watermarks. Scene: ${imagePrompt}`,
        config: {
          imageConfig: {
            aspectRatio: "16:9",
          },
        },
      });

      const parts = response.candidates?.[0]?.content?.parts ?? [];
      for (const part of parts) {
        if (part.inlineData?.data) {
          const mime = part.inlineData.mimeType ?? "image/png";
          res.json({ imageDataUrl: `data:${mime};base64,${part.inlineData.data}` });
          return;
        }
      }

      throw new ApiHttpError(502, "NO_IMAGE_RETURNED", "No illustration was returned for this scene.");
    } catch (err) {
      next(err);
    }
  });

  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    const mapped = mapGeminiError(err);
    res.status(mapped.status).json({
      error: mapped.message,
      code: mapped.code,
    });
  });

  if (process.env.NODE_ENV === "production") {
    const distDir = path.resolve(__dirname, "dist");
    app.use(express.static(distDir));
    app.get("*", (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, "index.html"));
    });
  } else {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  }

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, "0.0.0.0", () => {
    console.log(`NarrativeGen AI server listening on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
