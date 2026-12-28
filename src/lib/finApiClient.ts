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

  constructor(message: string, status: number, code: ApiErrorCode = "INTERNAL_ERROR") {
    super(message);
    this.name = "FinApiError";
    this.status = status;
    this.code = code;
  }
}

async function requestJson<TResponse>(url: string, init?: RequestInit): Promise<TResponse> {
  const response = await fetch(url, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...init?.headers,
    },
  });

  const data = (await response.json().catch(() => null)) as
    | (TResponse & Partial<ApiErrorResponse>)
    | ApiErrorResponse
    | null;

  if (!response.ok) {
    const message =
      data && typeof data === "object" && "error" in data && typeof data.error === "string"
        ? data.error
        : `Request failed with status ${response.status}`;
    const code =
      data && typeof data === "object" && "code" in data && typeof data.code === "string"
        ? (data.code as ApiErrorCode)
        : "INTERNAL_ERROR";
    throw new FinApiError(message, response.status, code);
  }

  return data as TResponse;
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

