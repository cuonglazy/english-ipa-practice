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

const unavailable: AiCapabilitiesResponse = { available: false, capabilities: { explanation: false, coach: false, conversation: false } };
let capabilityRequest: Promise<AiCapabilitiesResponse> | null = null;

async function fetchWithTimeout(input: RequestInfo | URL, init: RequestInit, timeoutMs = 12_000) {
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), timeoutMs);
  try { return await fetch(input, { ...init, signal: controller.signal }); }
  finally { window.clearTimeout(timeout); }
}

export function getAiCapabilities() {
  capabilityRequest ??= fetch("/api/ai", { headers: { Accept: "application/json" } })
    .then(async (response) => response.ok ? await response.json() as AiCapabilitiesResponse : unavailable)
    .catch(() => unavailable);
  return capabilityRequest;
}

async function postAi<T>(request: AiGatewayRequest): Promise<T> {
  const response = await fetchWithTimeout("/api/ai", {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify(request),
  });
  if (!response.ok) throw new Error("AI_UNAVAILABLE");
  return await response.json() as T;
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
