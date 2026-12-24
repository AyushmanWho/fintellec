import express, {
  type Express,
  type NextFunction,
  type Request,
  type Response,
  Router,
} from "express";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GoogleGenAI } from "@google/genai";
import {
  parseChatRequest,
  parseCoachRequest,
  parseNudgeRequest,
  type AiChatResponse,
  type AiCoachMode,
  type AiCoachResponse,
  type AiNudgeResponse,
  type ApiErrorCode,
  type ApiErrorResponse,
  type HealthResponse,
} from "./src/shared/apiContracts.ts";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DEFAULT_PORT = 3000;
const IS_PROD = process.env.NODE_ENV === "production";

export const PRIMARY_MODEL = "gemini-helium";
export const FALLBACK_MODEL = "gemini-3.5-flash-lite";

function resolvePort(): number {
  const parsed = Number(process.env.PORT || DEFAULT_PORT);
  return Number.isInteger(parsed) && parsed > 0 && parsed <= 65535 ? parsed : DEFAULT_PORT;
}

export function resolveGeminiApiKey(rawKey: string | undefined): string | null {
  const cleaned =
    rawKey
      ?.trim()
      .replace(/^["']|["']$/g, "")
      .trim() ?? "";
  if (!cleaned || /^(?:your[_-]?api[_-]?key|replace[_-]?me|changeme)$/i.test(cleaned)) {
    return null;
  }
  return cleaned;
}

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = resolveGeminiApiKey(process.env.GEMINI_API_KEY);
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build",
      },
    },
  });
}

function summarizeContext(context: unknown): string {
  if (!context || typeof context !== "object") return "No financial context provided.";
  try {
    return JSON.stringify(context).slice(0, 6000);
  } catch {
    return "Financial context unavailable.";
  }
}

export function formatGeminiError(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err ?? "");
  try {
    const parsed = JSON.parse(raw);
    if (typeof parsed?.error?.message === "string") return parsed.error.message;
  } catch {
    // Plain text upstream error
  }
  return raw || "Failed to generate AI insight.";
}

export interface ClassifiedGeminiError {
  status: number;
  code: ApiErrorCode;
  message: string;
  isClientConfigError: boolean;
}

export function classifyGeminiError(err: unknown): ClassifiedGeminiError {
  const raw = err instanceof Error ? err.message : String(err ?? "");
  const message = formatGeminiError(err);
  const combined = `${raw} ${message}`;

  if (
    /API_KEY_INVALID|API key not valid|PERMISSION_DENIED|UNAUTHENTICATED|invalid api key|\b401\b|\b403\b/i.test(
      combined,
    )
  ) {
    return {
      status: 400,
      code: "AI_KEY_INVALID",
      message:
        "Gemini API key is not valid. Please check or select a valid API key in the Settings > Secrets panel.",
      isClientConfigError: true,
    };
  }

  if (/RESOURCE_EXHAUSTED|quota exceeded|\b429\b/i.test(combined)) {
    return {
      status: 429,
      code: "AI_RATE_LIMITED",
      message:
        "Gemini API quota exceeded. Please retry shortly or select a billing-enabled API key in Settings > Secrets.",
      isClientConfigError: true,
    };
  }

  if (/503|UNAVAILABLE|high demand|overloaded/i.test(combined)) {
    return {
      status: 503,
      code: "AI_UPSTREAM_ERROR",
      message: "FIN is experiencing temporary high demand. Please retry in a moment.",
      isClientConfigError: false,
    };
  }

  return {
    status: 502,
    code: "AI_UPSTREAM_ERROR",
    message,
    isClientConfigError: false,
  };
}

function isTransientDemandError(err: unknown): boolean {
  const msg = formatGeminiError(err);
  return /503|UNAVAILABLE|high demand|overloaded|429|RESOURCE_EXHAUSTED/i.test(msg);
}

function sendApiError(res: Response, status: number, code: ApiErrorCode, error: string): void {
  const payload: ApiErrorResponse = { code, error };
  res.status(status).json(payload);
}

async function generateJsonWithFallback(
  ai: GoogleGenAI,
  params: {
    input: string;
    systemInstruction: string;
    schema: Record<string, unknown>;
  },
): Promise<string> {
  const buildRequest = (model: string) => ({
    model,
    input: params.input,
    system_instruction: params.systemInstruction,
    store: false,
    response_format: {
      type: "text" as const,
      mime_type: "application/json",
      schema: params.schema,
    },
  });

  try {
    const interaction = await ai.interactions.create(buildRequest(PRIMARY_MODEL));
    return (interaction.output_text ?? "{}").trim();
  } catch (err) {
    if (!isTransientDemandError(err)) throw err;
    await new Promise((resolve) => setTimeout(resolve, 350));
    const fallbackInteraction = await ai.interactions.create(buildRequest(FALLBACK_MODEL));
    return (fallbackInteraction.output_text ?? "{}").trim();
  }
}

const COACH_INSTRUCTIONS: Record<AiCoachMode, string> = {
  dashboard:
    "Generate 1 sharp headline and 2 concise, practical money coaching insights based on the user's real rupee numbers, category headroom, and savings ratio.",
  analytics:
    "Analyze the selected spending window and category breakdown. Point out the highest-leverage spending pattern and 1 clear adjustment for this window.",
  iq: "Give 3 concrete, actionable steps to raise the user's Financial IQ score based on their 5 pillar scores (discipline, savings consistency, budget health, stability, goal momentum).",
  report:
    "Write a concise monthly money story headline plus exactly 3 personalised recommendations for the coming month based on total expense, savings, and top category.",
  goals:
    "Give 2 realistic pace tips and rupee contribution suggestions to help the user reach their active savings goals faster.",
};

/**
 * Builds the Express Router mounted at `/api`:
 * - `GET  /api/health`     Service liveness & Gemini configuration state
 * - `POST /api/ai/coach`   Structured FIN coaching brief (`dashboard | analytics | iq | report | goals`)
 * - `POST /api/ai/chat`    Conversational FIN ledger Q&A with optional suggested action
 * - `POST /api/ai/nudge`   Real-time hover/page/action ambient suggestion
 */
export function createApiRouter(): Router {
  const router = Router();

  router.use((_req, res, next) => {
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("X-Frame-Options", "DENY");
    res.setHeader("Referrer-Policy", "same-origin");
    res.setHeader("Cache-Control", "no-store");
    next();
  });

  router.use(express.json({ limit: "256kb" }));

  // Handle malformed JSON request bodies cleanly
  router.use((err: unknown, _req: Request, res: Response, next: NextFunction) => {
    if (
      err &&
      typeof err === "object" &&
      "type" in err &&
      (err as { type?: string }).type === "entity.parse.failed"
    ) {
      sendApiError(res, 400, "VALIDATION_ERROR", "Malformed JSON request body.");
      return;
    }
    next(err);
  });

  router.get("/health", (_req, res) => {
    const payload: HealthResponse = {
      ok: true,
      aiConfigured: Boolean(resolveGeminiApiKey(process.env.GEMINI_API_KEY)),
      service: "fintellec-api",
      timestamp: new Date().toISOString(),
    };
    res.json(payload);
  });

  router.post("/ai/coach", async (req, res) => {
    const parsedReq = parseCoachRequest(req.body);
    if (!parsedReq.ok) {
      sendApiError(res, 400, parsedReq.error.code, parsedReq.error.error);
      return;
    }

    const ai = getGeminiClient();
    if (!ai) {
      sendApiError(
        res,
        503,
        "AI_NOT_CONFIGURED",
        "Gemini API key is not configured. Please select an API key in the Settings > Secrets panel.",
      );
      return;
    }

    const { mode, context } = parsedReq.data;
    const contextText = summarizeContext(context);

    try {
      const raw = await generateJsonWithFallback(ai, {
        input: `Mode: ${mode}\nTask: ${COACH_INSTRUCTIONS[mode]}\nUser Financial Snapshot (INR ₹):\n${contextText}`,
        systemInstruction:
          "You are Fin, Fintellec's calm, razor-sharp Indian personal finance coach for students and young earners. Always format currency in Indian Rupees (₹). Keep every insight concrete, calm, non-judgmental, and under 28 words per bullet.",
        schema: {
          type: "object",
          properties: {
            tag: { type: "string", description: "Short uppercase status tag, 2-4 words." },
            headline: { type: "string", description: "Single crisp summary sentence." },
            tips: {
              type: "array",
              items: { type: "string" },
              description: "1 to 3 actionable rupee-grounded recommendations.",
            },
          },
          required: ["tag", "headline", "tips"],
        },
      });

      const parsed = JSON.parse(raw) as Partial<AiCoachResponse>;
      const payload: AiCoachResponse = {
        tag:
          typeof parsed.tag === "string" && parsed.tag.trim() ? parsed.tag.trim() : "FIN INSIGHT",
        headline:
          typeof parsed.headline === "string" && parsed.headline.trim()
            ? parsed.headline.trim()
            : "Your finances are tracked.",
        tips: Array.isArray(parsed.tips) ? parsed.tips.slice(0, 4).map(String) : [],
      };
      res.json(payload);
    } catch (err) {
      const classified = classifyGeminiError(err);
      if (!classified.isClientConfigError) {
        console.warn("[/api/ai/coach] Gemini request failed:", classified.message);
      }
      sendApiError(res, classified.status, classified.code, classified.message);
    }
  });

  router.post("/ai/chat", async (req, res) => {
    const parsedReq = parseChatRequest(req.body);
    if (!parsedReq.ok) {
      sendApiError(res, 400, parsedReq.error.code, parsedReq.error.error);
      return;
    }

    const ai = getGeminiClient();
    if (!ai) {
      sendApiError(
        res,
        503,
        "AI_NOT_CONFIGURED",
        "Gemini API key is not configured. Please select an API key in the Settings > Secrets panel.",
      );
      return;
    }

    const { message, history = [], context } = parsedReq.data;
    const historyText = history
      .map((m) => `${m.role === "user" ? "User" : "Fin"}: ${m.text}`)
      .join("\n");
    const contextText = summarizeContext(context);

    try {
      const raw = await generateJsonWithFallback(ai, {
        input: `Live Account Context (INR ₹):\n${contextText}\n\nRecent conversation:\n${historyText || "None"}\n\nUser asks: ${message}`,
        systemInstruction:
          "You are Fin, a crisp, friendly Indian personal finance AI embedded inside the user's Fintellec dashboard. Reference their real rupee balances, category budgets, goals, wallet buckets, and Financial IQ score directly. Be concise (2-4 short sentences or tight bullets), warm, and practical. If the user asks to perform an action like creating a goal or moving funds, tell them the exact impact and include a matching suggestedAction if appropriate.",
        schema: {
          type: "object",
          properties: {
            reply: { type: "string", description: "Concise, helpful answer in plain text." },
            suggestedAction: {
              type: "object",
              properties: {
                type: {
                  type: "string",
                  description: "One of: none, move_to_savings, create_goal, add_expense",
                },
                label: {
                  type: "string",
                  description: "Short action button label if applicable.",
                },
                amount: { type: "number", description: "Optional rupee amount." },
                title: { type: "string", description: "Optional goal or expense title." },
              },
              required: ["type", "label"],
            },
          },
          required: ["reply"],
        },
      });

      const parsed = JSON.parse(raw) as Partial<AiChatResponse>;
      const payload: AiChatResponse = {
        reply:
          typeof parsed.reply === "string" && parsed.reply.trim()
            ? parsed.reply.trim()
            : "I couldn't formulate a reply right now.",
        suggestedAction:
          parsed.suggestedAction &&
          typeof parsed.suggestedAction === "object" &&
          parsed.suggestedAction.type &&
          parsed.suggestedAction.type !== "none"
            ? parsed.suggestedAction
            : null,
      };
      res.json(payload);
    } catch (err) {
      const classified = classifyGeminiError(err);
      if (!classified.isClientConfigError) {
        console.warn("[/api/ai/chat] Gemini request failed:", classified.message);
      }
      sendApiError(res, classified.status, classified.code, classified.message);
    }
  });

  router.post("/ai/nudge", async (req, res) => {
    const parsedReq = parseNudgeRequest(req.body);
    if (!parsedReq.ok) {
      sendApiError(res, 400, parsedReq.error.code, parsedReq.error.error);
      return;
    }

    const ai = getGeminiClient();
    if (!ai) {
      sendApiError(
        res,
        503,
        "AI_NOT_CONFIGURED",
        "Gemini API key is not configured. Please select an API key in the Settings > Secrets panel.",
      );
      return;
    }

    const { triggerType, targetTitle, actionSummary = "", context } = parsedReq.data;
    const contextText = summarizeContext(context);

    try {
      const raw = await generateJsonWithFallback(ai, {
        input: `Trigger: ${triggerType}\nFocus: ${targetTitle}\nEvent: ${actionSummary || "Inspecting view"}\nAccount Snapshot (INR ₹):\n${contextText}`,
        systemInstruction:
          "You are FIN, an observant, friendly Indian personal finance copilot built into Fintellec. Give a single razor-sharp observation + 1 crisp rupee-grounded suggestion (max 22 words each) tailored specifically to what the user is hovering, opening, or just did. Always format INR with ₹.",
        schema: {
          type: "object",
          properties: {
            headline: { type: "string", description: "1 short observation (<= 16 words)." },
            suggestion: {
              type: "string",
              description: "1 practical next move (<= 22 words).",
            },
            askPrompt: {
              type: "string",
              description: "Short follow-up prompt user can send to FIN.",
            },
          },
          required: ["headline", "suggestion", "askPrompt"],
        },
      });

      const parsed = JSON.parse(raw) as Partial<AiNudgeResponse>;
      const payload: AiNudgeResponse = {
        headline: typeof parsed.headline === "string" ? parsed.headline : "",
        suggestion: typeof parsed.suggestion === "string" ? parsed.suggestion : "",
        askPrompt: typeof parsed.askPrompt === "string" ? parsed.askPrompt : "",
      };
      res.json(payload);
    } catch (err) {
      const classified = classifyGeminiError(err);
      if (!classified.isClientConfigError) {
        console.warn("[/api/ai/nudge] Gemini request failed:", classified.message);
      }
      sendApiError(res, classified.status, classified.code, classified.message);
    }
  });

  // Unknown /api/* routes return structured JSON 404 rather than SPA HTML
  router.use((_req, res) => {
    sendApiError(res, 404, "NOT_FOUND", "API endpoint not found.");
  });

  // Catch-all structured JSON error handler for unexpected exceptions inside /api/*
  router.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    const message = formatGeminiError(err);
    console.error("[/api] Unhandled API error:", message);
    if (!res.headersSent) {
      sendApiError(res, 500, "INTERNAL_ERROR", "Internal server error.");
    }
  });

  return router;
}

/**
 * Creates the Express application with `/api` routes mounted.
 * Exported separately from `startServer` so backend tests can mount it cleanly.
 */
export function createApp(): Express {
  const app = express();
  app.disable("x-powered-by");
  app.use("/api", createApiRouter());
  return app;
}

async function startServer() {
  const app = createApp();
  const port = resolvePort();

  if (IS_PROD) {
    const distDir = path.resolve(__dirname, "dist");
    app.use(express.static(distDir));
    app.get("*splat", (_req, res) => {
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

  const server = app.listen(port, "0.0.0.0", () => {
    console.log(`Fintellec server listening on http://0.0.0.0:${port}`);
  });

  const shutdown = (signal: string) => {
    console.log(`Received ${signal}, shutting down Fintellec server...`);
    server.close(() => process.exit(0));
    setTimeout(() => process.exit(1), 5000).unref();
  };

  process.on("SIGTERM", () => shutdown("SIGTERM"));
  process.on("SIGINT", () => shutdown("SIGINT"));
}

const isDirectExecution =
  typeof process.argv[1] === "string" && path.resolve(process.argv[1]) === __filename;

if (isDirectExecution) {
  startServer().catch((err) => {
    console.error("Failed to start server:", err);
    process.exit(1);
  });
}
