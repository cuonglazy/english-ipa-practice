import { cefrLevels, type CefrLevel } from "./roadmap";
import { topicVocabularyBoosters } from "./topicEnrichment";

export type SkillId = "vocabulary" | "listening" | "speaking" | "reading" | "writing";

export interface VocabularyItem {
  word: string;
  ipa: string;
  meaning: string;
  partOfSpeech?: string;
  examples: string[];
  level?: CefrLevel;
}

export interface SentenceItem {
  sentence: string;
  ipa: string;
  meaning: string;
  structure?: string;
  examples: string[];
  level?: CefrLevel;
}

export type LearningItem = VocabularyItem | SentenceItem;

export const skillDefinitions: Array<{
  id: SkillId;
  label: string;
  shortLabel: string;
  icon: string;
  description: string;
  action: string;
  color: string;
}> = [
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
  { value: "daily", label: "Daily Conversations", description: "Đọc hiểu hội thoại thực tế" },
  { value: "wh-question", label: "WH Questions", description: "Câu hỏi và tìm thông tin" },
  { value: "conditional", label: "Conditional", description: "Tình huống và hệ quả" },
  { value: "wish", label: "I Wish", description: "Mong ước và giả định" },
];

export function isSentenceItem(item: LearningItem): item is SentenceItem {
  return "sentence" in item;
}

export function topicsForSkill(skill: SkillId) {
  void skill;
  return vocabularyTopics;
}

const vocabularyLoaders: Record<string, () => Promise<{ default: VocabularyItem[] }>> = {
  "daily-life": () => import("@/data/vocabulary/daily-life.json"),
  family: () => import("@/data/vocabulary/family.json"),
  jobs: () => import("@/data/vocabulary/jobs.json"),
  travel: () => import("@/data/vocabulary/travel.json"),
  food: () => import("@/data/vocabulary/food.json"),
  hobbies: () => import("@/data/vocabulary/hobbies.json"),
  technology: () => import("@/data/vocabulary/technology.json"),
  education: () => import("@/data/vocabulary/education.json"),
  health: () => import("@/data/vocabulary/health.json"),
  nature: () => import("@/data/vocabulary/nature.json"),
  dreams: () => import("@/data/vocabulary/dreams.json"),
};

const sentenceLoaders: Record<string, () => Promise<{ default: SentenceItem[] }>> = {
  daily: () => import("@/data/sentences/daily.json"),
  "wh-question": () => import("@/data/sentences/wh-question.json"),
  conditional: () => import("@/data/sentences/conditional.json"),
  wish: () => import("@/data/sentences/wish.json"),
};

function itemComplexity(item: LearningItem) {
  const source = isSentenceItem(item) ? item.sentence : item.word;
  const words = source.trim().split(/\s+/).length;
  const longWords = source.split(/\s+/).filter((word) => word.replace(/[^a-z]/gi, "").length >= 8).length;
  const structureWeight = isSentenceItem(item) && item.structure ? 3 : 0;
  return words * 2 + longWords * 3 + source.length / 12 + structureWeight;
}

function tagByRelativeCefr(items: LearningItem[]): LearningItem[] {
  const ranked = items.map((item, index) => ({ item, index, complexity: itemComplexity(item) })).sort((a, b) => a.complexity - b.complexity || a.index - b.index);
  const tagged = new Array<LearningItem>(items.length);
  ranked.forEach(({ item, index }, rank) => {
    const levelIndex = Math.min(cefrLevels.length - 1, Math.floor((rank / Math.max(ranked.length, 1)) * cefrLevels.length));
    tagged[index] = { ...item, level: item.level ?? cefrLevels[levelIndex] };
  });
  return tagged;
}

export async function loadCatalog(skill: SkillId, topic: string, level?: CefrLevel): Promise<LearningItem[]> {
  const loader = vocabularyLoaders[topic] ?? sentenceLoaders[topic];
  if (!loader) throw new Error("Chủ đề này chưa có dữ liệu.");
  const loadedData = await loader();
  const tagged = tagByRelativeCefr([...loadedData.default, ...(topicVocabularyBoosters[topic] ?? [])]);
  return level ? tagged.filter((item) => item.level === level) : tagged;
}

export function shuffle<T>(items: T[]): T[] {
  const copy = [...items];
  for (let index = copy.length - 1; index > 0; index -= 1) {
    const randomIndex = Math.floor(Math.random() * (index + 1));
    [copy[index], copy[randomIndex]] = [copy[randomIndex], copy[index]];
  }
  return copy;
}

export function normalizeAnswer(value: string) {
  return value.toLocaleLowerCase("en").replace(/[.,!?;:'“”\-]/g, "").replace(/\s+/g, " ").trim();
}
