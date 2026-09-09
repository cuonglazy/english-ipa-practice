import type { CefrLevel } from "./roadmap";
import type { SentenceDatasetV2, SentenceItemV2, VocabularyDatasetV2, VocabularyItemV2 } from "./learning/types";

export type SkillId = "vocabulary" | "listening" | "speaking" | "reading" | "writing";
export type LearningContentType = "vocabulary" | "sentence";

export interface VocabularyItem {
  id?: string;
  word: string;
  ipa: string;
  meaning: string;
  partOfSpeech?: string;
  definitionEn?: string;
  alternativeForms?: string[];
  collocations?: string[];
  examples: string[];
  level?: CefrLevel;
}

export interface SentenceItem {
  id?: string;
  sentence: string;
  ipa: string;
  meaning: string;
  structure?: string;
  examples: string[];
  level?: CefrLevel;
}

export type LearningItem = VocabularyItem | SentenceItem;

export const skillDefinitions: Array<{ id: SkillId; label: string; shortLabel: string; icon: string; description: string; action: string; color: string }> = [
  { id: "vocabulary", label: "Vocabulary", shortLabel: "Từ vựng", icon: "V", description: "Học từ, nghĩa, IPA và ví dụ trong cùng một chủ đề.", action: "Xây vốn từ", color: "#b39cff" },
  { id: "listening", label: "Listening", shortLabel: "Nghe", icon: "L", description: "Nghe từ và câu trong tình huống hằng ngày.", action: "Nghe và chép chính tả", color: "#5ee5c3" },
  { id: "speaking", label: "Speaking", shortLabel: "Nói", icon: "S", description: "Nói lại, đọc thành tiếng và kiểm tra transcript.", action: "Luyện phát âm", color: "#9aaeff" },
  { id: "reading", label: "Reading", shortLabel: "Đọc", icon: "R", description: "Đọc câu thực tế và xác định đúng ý nghĩa.", action: "Đọc hiểu nhanh", color: "#ffd27d" },
  { id: "writing", label: "Writing", shortLabel: "Viết", icon: "W", description: "Viết từ và câu từ gợi ý tiếng Việt.", action: "Viết chính xác", color: "#ff9db6" },
];

export const vocabularyTopics = [
  { value: "travel", label: "Travel", description: "Sân bay, khách sạn và hành trình", image: "panorama-left" },
  { value: "food", label: "Food & Drink", description: "Nhà hàng, món ăn và khẩu vị", image: "panorama-center" },
  { value: "jobs", label: "Business English", description: "Công việc, họp và nghề nghiệp", image: "panorama-right" },
  { value: "daily-life", label: "Daily Life", description: "Sinh hoạt và giao tiếp hằng ngày", image: "sprite-0" },
  { value: "family", label: "Family", description: "Gia đình và các mối quan hệ", image: "sprite-1" },
  { value: "hobbies", label: "Hobbies", description: "Sở thích và thời gian rảnh", image: "sprite-2" },
  { value: "technology", label: "Technology", description: "Thiết bị và thế giới số", image: "sprite-3" },
  { value: "education", label: "Education", description: "Trường học và học tập", image: "sprite-4" },
  { value: "health", label: "Health", description: "Sức khỏe và lối sống", image: "sprite-5" },
  { value: "nature", label: "Nature", description: "Thiên nhiên và môi trường", image: "sprite-6" },
  { value: "dreams", label: "Dreams", description: "Ước mơ và kế hoạch tương lai", image: "sprite-7" },
];

export const sentenceTopics = [
  { value: "daily", label: "Daily Conversations", description: "Đọc hiểu hội thoại thực tế", image: "sprite-0" },
  { value: "wh-question", label: "WH Questions", description: "Câu hỏi và tìm thông tin", image: "sprite-4" },
  { value: "conditional", label: "Conditional", description: "Tình huống và hệ quả", image: "sprite-6" },
  { value: "wish", label: "I Wish", description: "Mong ước và giả định", image: "sprite-7" },
];

export function isSentenceItem(item: LearningItem): item is SentenceItem { return "sentence" in item; }
export function learningContentType(item: LearningItem): LearningContentType { return isSentenceItem(item) ? "sentence" : "vocabulary"; }
export function topicsForSkill(skill: SkillId) { return skill === "vocabulary" ? vocabularyTopics : sentenceTopics; }

const vocabularyLoaders: Record<string, () => Promise<{ default: unknown }>> = {
  "daily-life": () => import("@/data/v2/vocabulary/daily-life.json"), family: () => import("@/data/v2/vocabulary/family.json"),
  jobs: () => import("@/data/v2/vocabulary/jobs.json"), travel: () => import("@/data/v2/vocabulary/travel.json"),
  food: () => import("@/data/v2/vocabulary/food.json"), hobbies: () => import("@/data/v2/vocabulary/hobbies.json"),
  technology: () => import("@/data/v2/vocabulary/technology.json"), education: () => import("@/data/v2/vocabulary/education.json"),
  health: () => import("@/data/v2/vocabulary/health.json"), nature: () => import("@/data/v2/vocabulary/nature.json"),
  dreams: () => import("@/data/v2/vocabulary/dreams.json"),
};

const sentenceLoaders: Record<string, () => Promise<{ default: unknown }>> = {
  daily: () => import("@/data/v2/sentences/daily.json"),
  "wh-question": () => import("@/data/v2/sentences/wh-question.json"),
  conditional: () => import("@/data/v2/sentences/conditional.json"),
  wish: () => import("@/data/v2/sentences/wish.json"),
};

function vocabularyV2ToCatalogItem(item: VocabularyItemV2): VocabularyItem {
  return { id: item.id, word: item.term, ipa: item.pronunciations.default?.ipa ?? "", meaning: item.meaningVi, partOfSpeech: item.partOfSpeech ?? undefined, definitionEn: item.definitionEn, alternativeForms: item.alternativeForms ?? [], collocations: item.collocations ?? [], examples: item.examples.map((example) => example.text), level: item.cefr ?? undefined };
}

function sentenceV2ToCatalogItem(item: SentenceItemV2): SentenceItem {
  return { id: item.id, sentence: item.text, ipa: item.pronunciations.default?.ipa ?? "", meaning: item.meaningVi, structure: item.structure, examples: item.examples.map((example) => example.text), level: item.cefr ?? undefined };
}

export async function loadPublishedVocabularyV2(topic: string): Promise<VocabularyItemV2[]> {
    const loader = vocabularyLoaders[topic];
    if (!loader) throw new Error("Chủ đề không phù hợp với kỹ năng Vocabulary.");
    const dataset = (await loader()).default as VocabularyDatasetV2;
    if (dataset.schemaVersion !== 2 || dataset.contentType !== "vocabulary") throw new Error("Vocabulary dataset V2 không hợp lệ.");
    return dataset.items.filter((item) => item.status === "published");
}

export async function loadCatalog(skill: SkillId, topic: string, level?: CefrLevel): Promise<LearningItem[]> {
  if (skill === "vocabulary") {
    const items = (await loadPublishedVocabularyV2(topic)).map(vocabularyV2ToCatalogItem);
    return level ? items.filter((item) => item.level === level) : items;
  }
  const loader = sentenceLoaders[topic];
  if (!loader) throw new Error("Chủ đề này chưa có dữ liệu.");
  const dataset = (await loader()).default as SentenceDatasetV2;
  if (dataset.schemaVersion !== 2 || dataset.contentType !== "sentence") throw new Error("Sentence dataset V2 không hợp lệ.");
  const items = dataset.items.filter((item) => item.status === "published").map(sentenceV2ToCatalogItem);
  return level ? items.filter((item) => item.level === level) : items;
}

export function shuffle<T>(items: T[]) {
  const copy = [...items];
  for (let index = copy.length - 1; index > 0; index -= 1) {
    const randomIndex = Math.floor(Math.random() * (index + 1));
    [copy[index], copy[randomIndex]] = [copy[randomIndex], copy[index]];
  }
  return copy;
}

export function normalizeAnswer(value: string) { return value.toLocaleLowerCase("en").replace(/[.,!?;:'“”\-]/g, "").replace(/\s+/g, " ").trim(); }
