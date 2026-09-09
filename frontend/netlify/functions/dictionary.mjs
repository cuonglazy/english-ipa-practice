import { normalizeDictionaryWord, parseDictionaryResponse } from "../../lib/lookup/dictionaryPayload.mjs";

const reply = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": status === 200 ? "public, max-age=3600" : "no-store", "X-Content-Type-Options": "nosniff" } });

export default async function handler(request) {
  if (request.method !== "GET") return reply({ error: "METHOD_NOT_ALLOWED" }, 405);
  const params = new URL(request.url).searchParams;
  const word = normalizeDictionaryWord(params.get("word"));
  if (!word || params.getAll("word").length !== 1) return reply({ error: "INVALID_WORD" }, 400);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    const response = await fetch(`https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(word)}`, { signal: controller.signal, redirect: "error", headers: { Accept: "application/json" } });
    if (response.status === 404) return reply({ error: "WORD_NOT_FOUND" }, 404);
    if (!response.ok) return reply({ error: "DICTIONARY_UNAVAILABLE" }, 502);
    // Cap the upstream body before parsing, including when Content-Length is absent.
    const reader = response.body?.getReader();
    if (!reader) return reply({ error: "DICTIONARY_UNAVAILABLE" }, 502);
    const chunks = []; let size = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > 128_000) { await reader.cancel(); return reply({ error: "DICTIONARY_UNAVAILABLE" }, 502); }
      chunks.push(value);
    }
    const bytes = new Uint8Array(size); let offset = 0;
    for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
    const entry = parseDictionaryResponse(JSON.parse(new TextDecoder().decode(bytes)), word);
    return entry ? reply(entry) : reply({ error: "DICTIONARY_UNAVAILABLE" }, 502);
  } catch { return reply({ error: "DICTIONARY_UNAVAILABLE" }, 502); }
  finally { clearTimeout(timer); }
}

export const config = { path: "/api/dictionary", rateLimit: { windowLimit: 30, windowSize: 60, aggregateBy: ["ip", "domain"] } };
