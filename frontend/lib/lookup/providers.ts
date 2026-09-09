import { loadPublishedVocabularyV2, vocabularyTopics } from "../catalog";
import { remoteTranslationProvider } from "../learning/aiClient";
import { createLookupProvider } from "./core";
import { createDictionaryProvider } from "./dictionary";
import type { VocabularyItemV2 } from "../learning/types";
import type { TranslationProvider } from "./types";

let localVocabulary: Promise<VocabularyItemV2[]> | null = null;
function loadLocalVocabulary() {
  localVocabulary ??= Promise.all(vocabularyTopics.map((topic) => loadPublishedVocabularyV2(topic.value)))
    .then((topics) => topics.flat()).catch((error) => { localVocabulary = null; throw error; });
  return localVocabulary;
}

// No requests or data imports run until a learner submits a lookup.
export const lookupProvider = createLookupProvider(loadLocalVocabulary, createDictionaryProvider());
export const translationProvider: TranslationProvider = remoteTranslationProvider;
