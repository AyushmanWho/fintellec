/**
 * Shared REST API Contracts & Request Validators
 *
 * Consumed by both `server.ts` (Express `/api/*` handlers) and
 * `src/lib/finApiClient.ts` (frontend typed fetch client).
 */

export const API_ROUTES = {
  health: "/api/health",
  aiCoach: "/api/ai/coach",
  aiChat: "/api/ai/chat",
  aiNudge: "/api/ai/nudge",
} as const;

export type ApiErrorCode =
  | "VALIDATION_ERROR"
  | "AI_NOT_CONFIGURED"
  | "AI_KEY_INVALID"
  | "AI_RATE_LIMITED"
  | "AI_UPSTREAM_ERROR"
  | "NOT_FOUND"
  | "INTERNAL_ERROR";

export interface ApiErrorResponse {
  error: string;
  code: ApiErrorCode;
}

export interface HealthResponse {
  ok: boolean;
  aiConfigured: boolean;
  service: "fintellec-api";
  timestamp: string;
}

export type AiCoachMode = "dashboard" | "analytics" | "iq" | "report" | "goals";

export interface FinContextCategory {
  name: string;
  spent: number;
  limit: number;
  status?: string;
}

export interface FinContextGoal {
  title: string;
  saved: number;
  target: number;
}

export interface FinContextExpense {
  title: string;
  amount: number;
  paymentMode: string;
  date: string;
}

export interface FinContextPayload {
  profession?: string;
  monthlyPool?: number;
  extraIncome?: number;
  totalIncome?: number;
  monthlyExpense?: number;
  totalBalance?: number;
  savings?: number;
  savingsRatePct?: number;
  dailySafeSpend?: number;
  daysLeft?: number;
  iqScore?: number;
  financialIQ?: Record<string, unknown>;
  wallet?: {
    available: number;
    savings: number;
    investment: number;
    goalsReserve: number;
  };
  categories?: FinContextCategory[];
  topCategories?: FinContextCategory[];
  goals?: FinContextGoal[];
  recentExpenses?: FinContextExpense[];
  windowType?: string;
  categoryId?: string;
}

export interface AiCoachRequest {
  mode: AiCoachMode;
  context: FinContextPayload;
}

export interface AiCoachResponse {
  tag: string;
  headline: string;
  tips: string[];
}

export type AiChatRole = "user" | "assistant";

export interface AiChatHistoryTurn {
  role: AiChatRole;
  text: string;
}

export type AiSuggestedActionType = "none" | "move_to_savings" | "create_goal" | "add_expense";

export interface AiChatSuggestedAction {
  type: AiSuggestedActionType;
  label: string;
  amount?: number;
  title?: string;
}

export interface AiChatRequest {
  message: string;
  history?: AiChatHistoryTurn[];
  context: FinContextPayload;
}

export interface AiChatResponse {
  reply: string;
  suggestedAction: AiChatSuggestedAction | null;
}

export type AiNudgeTrigger = "hover" | "page" | "action";

export interface AiNudgeRequest {
  triggerType: AiNudgeTrigger;
  targetTitle: string;
  actionSummary?: string;
  context: FinContextPayload;
}

export interface AiNudgeResponse {
  headline: string;
  suggestion: string;
  askPrompt: string;
  fallback?: boolean;
}

const ALLOWED_COACH_MODES = new Set<AiCoachMode>([
  "dashboard",
  "analytics",
  "iq",
  "report",
  "goals",
]);
const ALLOWED_NUDGE_TRIGGERS = new Set<AiNudgeTrigger>(["hover", "page", "action"]);
const DISALLOWED_KEYS = new Set(["__proto__", "constructor", "prototype"]);

function sanitizeContextObject(raw: unknown): FinContextPayload {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return {};
  }
  const clean: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(raw as Record<string, unknown>)) {
    if (!DISALLOWED_KEYS.has(key)) {
      clean[key] = value;
    }
  }
  return clean as FinContextPayload;
}

export function parseCoachRequest(
  body: unknown,
): { ok: true; data: AiCoachRequest } | { ok: false; error: ApiErrorResponse } {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return {
      ok: false,
      error: { code: "VALIDATION_ERROR", error: "Request body must be a JSON object." },
    };
  }
  const obj = body as Record<string, unknown>;
  const modeRaw = typeof obj.mode === "string" ? obj.mode : "dashboard";
  if (!ALLOWED_COACH_MODES.has(modeRaw as AiCoachMode)) {
    return {
      ok: false,
      error: {
        code: "VALIDATION_ERROR",
        error: "Invalid mode. Expected dashboard, analytics, iq, report, or goals.",
      },
    };
  }
  return {
    ok: true,
    data: {
      mode: modeRaw as AiCoachMode,
      context: sanitizeContextObject(obj.context),
    },
  };
}

export function parseChatRequest(
  body: unknown,
): { ok: true; data: AiChatRequest } | { ok: false; error: ApiErrorResponse } {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return {
      ok: false,
      error: { code: "VALIDATION_ERROR", error: "Request body must be a JSON object." },
    };
  }
  const obj = body as Record<string, unknown>;
  const message = typeof obj.message === "string" ? obj.message.trim() : "";
  if (!message || message.length > 800) {
    return {
      ok: false,
      error: {
        code: "VALIDATION_ERROR",
        error: "Please enter a question between 1 and 800 characters.",
      },
    };
  }

  const history: AiChatHistoryTurn[] = Array.isArray(obj.history)
    ? obj.history
        .slice(-8)
        .filter(
          (m: unknown): m is { role: unknown; text: unknown } =>
            Boolean(m) &&
            typeof m === "object" &&
            typeof (m as { role?: unknown }).role === "string" &&
            typeof (m as { text?: unknown }).text === "string",
        )
        .map((m) => ({
          role: m.role === "user" ? ("user" as const) : ("assistant" as const),
          text: String(m.text).slice(0, 400),
        }))
    : [];

  return {
    ok: true,
    data: {
      message,
      history,
      context: sanitizeContextObject(obj.context),
    },
  };
}

export function parseNudgeRequest(
  body: unknown,
): { ok: true; data: AiNudgeRequest } | { ok: false; error: ApiErrorResponse } {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return {
      ok: false,
      error: { code: "VALIDATION_ERROR", error: "Request body must be a JSON object." },
    };
  }
  const obj = body as Record<string, unknown>;
  const triggerRaw = typeof obj.triggerType === "string" ? obj.triggerType : "hover";
  const triggerType: AiNudgeTrigger = ALLOWED_NUDGE_TRIGGERS.has(triggerRaw as AiNudgeTrigger)
    ? (triggerRaw as AiNudgeTrigger)
    : "hover";
  const targetTitle =
    typeof obj.targetTitle === "string" && obj.targetTitle.trim()
      ? obj.targetTitle.trim().slice(0, 120)
      : "Dashboard";
  const actionSummary =
    typeof obj.actionSummary === "string" ? obj.actionSummary.trim().slice(0, 220) : "";

  return {
    ok: true,
    data: {
      triggerType,
      targetTitle,
      actionSummary,
      context: sanitizeContextObject(obj.context),
    },
  };
}
