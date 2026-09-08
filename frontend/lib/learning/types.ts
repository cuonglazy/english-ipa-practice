import type { CefrLevel } from "@/lib/roadmap";

export const topicIds = [
  "daily-life",
  "family",
  "jobs",
  "travel",
  "food",
  "hobbies",
  "technology",
  "education",
  "health",
  "nature",
  "dreams",
] as const;

export type TopicId = (typeof topicIds)[number];

export type Dialect = "en-US" | "en-GB";

export type PronunciationVariant =
  | "default"
  | Dialect;

export type ContentStatus =
  | "draft"
  | "reviewed"
  | "published";

export type ContentSourceKind =
  | "legacy-import"
  | "curated"
  | "ai-assisted";

export type PartOfSpeech =
  | "noun"
  | "verb"
  | "adjective"
  | "adverb"
  | "pronoun"
  | "preposition"
  | "conjunction"
  | "determiner"
  | "interjection"
  | "phrasal-verb"
  | "idiom"
  | "phrase"
  | "other";

export interface ContentSourceV2 {
  kind: ContentSourceKind;
  reference?: string;
}

export interface LearningContentBaseV2 {
  id: string;

  cefr: CefrLevel | null;

  topicIds: TopicId[];

  tags: string[];

  status: ContentStatus;

  source: ContentSourceV2;
}

export interface PronunciationV2 {
  ipa: string;

  audioUrl?: string;
}

export interface ExampleSentenceV2 {
  id: string;

  text: string;

  meaningVi?: string;
}

export interface VocabularyItemV2
  extends LearningContentBaseV2 {

  type: "vocabulary";

  term: string;

  partOfSpeech: PartOfSpeech | null;

  meaningVi: string;

  definitionEn?: string;

  alternativeForms?: string[];

  pronunciations:
    Partial<Record<PronunciationVariant, PronunciationV2>>;

  examples: ExampleSentenceV2[];

  collocations: string[];
}

export interface SentenceItemV2
  extends LearningContentBaseV2 {

  type: "sentence";

  text: string;

  meaningVi: string;

  structure?: string;

  pronunciations:
    Partial<Record<PronunciationVariant, PronunciationV2>>;

  examples: ExampleSentenceV2[];
}

export type LearningContentV2 =
  | VocabularyItemV2
  | SentenceItemV2;

export interface VocabularyDatasetV2 {
  schemaVersion: 2;

  contentType: "vocabulary";

  topicId: TopicId;

  items: VocabularyItemV2[];
}

export interface SentenceDatasetV2 {
  schemaVersion: 2;

  contentType: "sentence";

  topicId: string;

  items: SentenceItemV2[];
}
