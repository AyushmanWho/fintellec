import {
  API_ROUTES,
  type AiChatRequest,
  type AiChatResponse,
  type AiCoachRequest,
  type AiCoachResponse,
  type AiNudgeRequest,
  type AiNudgeResponse,
  type ApiErrorCode,
  type ApiErrorResponse,
  type HealthResponse,
} from "../shared/apiContracts";

export class FinApiError extends Error {
  readonly status: number;
  readonly code: ApiErrorCode;

  constructor(message: string, status: number, code: ApiErrorCode) {
    super(message);
    this.name = "FinApiError";
    this.status = status;
    this.code = code;
  }
}

async function requestJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
  });

  const text = await res.text();
  let parsed: unknown = null;
  if (text) {
    try {
      parsed = JSON.parse(text);
    } catch {
      parsed = null;
    }
  }

  if (!res.ok) {
    const errPayload =
      parsed && typeof parsed === "object" ? (parsed as Partial<ApiErrorResponse>) : null;
    const code: ApiErrorCode = errPayload?.code ?? "INTERNAL_ERROR";
    const message =
      typeof errPayload?.error === "string" && errPayload.error.trim()
        ? errPayload.error.trim()
        : `Request failed with status ${res.status}.`;
    throw new FinApiError(message, res.status, code);
  }

  return parsed as T;
}

export function fetchApiHealth(): Promise<HealthResponse> {
  return requestJson<HealthResponse>(API_ROUTES.health, { method: "GET" });
}

export function requestAiCoach(payload: AiCoachRequest): Promise<AiCoachResponse> {
  return requestJson<AiCoachResponse>(API_ROUTES.aiCoach, {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function requestAiChat(payload: AiChatRequest): Promise<AiChatResponse> {
  return requestJson<AiChatResponse>(API_ROUTES.aiChat, {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function requestAiNudge(payload: AiNudgeRequest): Promise<AiNudgeResponse> {
  return requestJson<AiNudgeResponse>(API_ROUTES.aiNudge, {
    method: "POST",
    body: JSON.stringify(payload),
  });
}
