// Shared wire contract. The Netlify Function is the only caller of the upstream parser.
const record = (value) => value !== null && typeof value === "object" && !Array.isArray(value) ? value : null;
const shortText = (value, max = 500) => typeof value === "string" ? value.trim().slice(0, max) || undefined : undefined;
const textList = (value) => Array.isArray(value) ? value.flatMap((item) => shortText(item, 80) ?? []).slice(0, 8) : [];
export const MAX_DICTIONARY_WORD_LENGTH = 80;

export function normalizeDictionaryWord(value) {
  if (typeof value !== "string") return "";
  const word = value.normalize("NFC").trim().toLowerCase().replace(/’/g, "'");
  return word.length <= MAX_DICTIONARY_WORD_LENGTH && /^[a-z]+(?:['\-][a-z]+)*$/.test(word) ? word : "";
}

export function safeHttpsUrl(value) {
  if (typeof value !== "string" || value.length > 1500) return undefined;
  try {
    const url = new URL(value.startsWith("//") ? `https:${value}` : value);
    return url.protocol === "https:" && !url.username && !url.password ? url.href : undefined;
  } catch { return undefined; }
}

/** @returns {import("./types").DictionaryEntry | null} */
export function parseDictionaryResponse(payload, query) {
  const word = normalizeDictionaryWord(query);
  if (!word || !Array.isArray(payload)) return null;
  const entry = payload.slice(0, 10).map(record).find((item) => normalizeDictionaryWord(item?.word) === word);
  if (!entry || !Array.isArray(entry.meanings)) return null;
  const senses = [], synonyms = [], antonyms = [];
  for (const meaning of entry.meanings.slice(0, 5).map(record)) {
    if (!meaning || !Array.isArray(meaning.definitions)) continue;
    synonyms.push(...textList(meaning.synonyms)); antonyms.push(...textList(meaning.antonyms));
    for (const definition of meaning.definitions.slice(0, 3).map(record)) {
      const text = shortText(definition?.definition);
      if (!text) continue;
      senses.push({ definition: text, partOfSpeech: shortText(meaning.partOfSpeech, 50), example: shortText(definition?.example) });
      synonyms.push(...textList(definition?.synonyms)); antonyms.push(...textList(definition?.antonyms));
    }
  }
  if (!senses.length) return null;
  const phonetics = Array.isArray(entry.phonetics) ? entry.phonetics.slice(0, 10).map(record) : [];
  const license = record(entry.license);
  const urls = Array.isArray(entry.sourceUrls) ? entry.sourceUrls.slice(0, 10) : [];
  return {
    id: `dictionary:en:${word}`, word: shortText(entry.word, 240),
    phonetic: shortText(entry.phonetic, 160) ?? phonetics.map((item) => shortText(item?.text, 160)).find(Boolean),
    audioUrl: phonetics.map((item) => safeHttpsUrl(item?.audio)).find(Boolean),
    senses: senses.slice(0, 5), synonyms: [...new Set(synonyms)].slice(0, 8), antonyms: [...new Set(antonyms)].slice(0, 8),
    source: { provider: "free-dictionary", reference: word, url: urls.map(safeHttpsUrl).find(Boolean), license: shortText(license?.name, 100), licenseUrl: safeHttpsUrl(license?.url) },
  };
}
