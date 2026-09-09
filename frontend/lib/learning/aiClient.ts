import type {
  AiCapabilitiesResponse,
  AiGatewayRequest,
  AIExplanationRequest,
  AIExplanationResponse,
  CoachAssistRequest,
  CoachAssistResponse,
  ConversationTurnRequest,
  ConversationTurnResponse,
} from "./aiContracts";
import type { TranslationProvider } from "../lookup/types";

const unavailable: AiCapabilitiesResponse = { available: false, capabilities: { explanation: false, coach: false, conversation: false, translation: false } };
let capabilityRequest: Promise<AiCapabilitiesResponse> | null = null;
let capabilityExpiresAt = 0;

export type AiFailureCode = "AI_RATE_LIMITED" | "AI_TIMEOUT" | "INVALID_REQUEST" | "AI_INVALID_RESPONSE" | "AI_UNAVAILABLE";

export class AiGatewayError extends Error {
  constructor(public readonly code: AiFailureCode, public readonly status: number) {
    super(code);
    this.name = "AiGatewayError";
  }
}

async function fetchWithTimeout(input: RequestInfo | URL, init: RequestInit, timeoutMs = 12_000) {
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), timeoutMs);
  try { return await fetch(input, { ...init, signal: controller.signal }); }
  finally { window.clearTimeout(timeout); }
}

export function getAiCapabilities(refresh = false) {
  if (refresh || Date.now() > capabilityExpiresAt) capabilityRequest = null;
  capabilityExpiresAt = Date.now() + 60_000;
  capabilityRequest ??= fetchWithTimeout("/api/ai", { headers: { Accept: "application/json" } })
    .then(async (response) => {
      if (!response.ok) return unavailable;
      const result = await response.json();
      const capabilities = { explanation: result?.capabilities?.explanation === true, coach: result?.capabilities?.coach === true, conversation: result?.capabilities?.conversation === true, translation: result?.capabilities?.translation === true };
      return { available: Object.values(capabilities).some(Boolean), capabilities };
    })
    .catch(() => unavailable);
  return capabilityRequest;
}

async function postAi<T>(request: AiGatewayRequest): Promise<T> {
  let response: Response;
  try {
    response = await fetchWithTimeout("/api/ai", {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify(request),
    });
  } catch (error) {
    throw new AiGatewayError(error instanceof DOMException && error.name === "AbortError" ? "AI_TIMEOUT" : "AI_UNAVAILABLE", 0);
  }
  let payload: unknown = null;
  try { payload = await response.json(); } catch { /* Never expose an upstream HTML or text error. */ }
  if (!response.ok) {
    const code = payload && typeof payload === "object" && "error" in payload
      ? (payload as { error?: unknown }).error : undefined;
    const safeCode: AiFailureCode = code === "AI_RATE_LIMITED" || code === "AI_TIMEOUT" || code === "INVALID_REQUEST" || code === "AI_INVALID_RESPONSE"
      ? code : "AI_UNAVAILABLE";
    throw new AiGatewayError(safeCode, response.status);
  }
  return payload as T;
}

export const remoteAIExplanationProvider = {
  explain: (request: AIExplanationRequest) => postAi<AIExplanationResponse>(request),
};

export const remoteAICoachProvider = {
  assist: (request: CoachAssistRequest) => postAi<CoachAssistResponse>(request),
};

export const remoteAIConversationProvider = {
  turn: (request: ConversationTurnRequest) => postAi<ConversationTurnResponse>(request),
};

export const remoteTranslationProvider: TranslationProvider = {
  async translate(request) {
    const result = await postAi<{ translation?: unknown }>(request);
    if (!result || typeof result.translation !== "string" || !result.translation.trim() || result.translation.length > 1200) throw new AiGatewayError("AI_INVALID_RESPONSE", 200);
    return { translation: result.translation.trim() };
  },
};
