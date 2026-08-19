export const cefrLevels = ["A1", "A2", "B1", "B2", "C1", "C2"] as const;
export type CefrLevel = (typeof cefrLevels)[number];

export const learningGoals = [
  { id: "foundation", label: "Giao tiếp từ đầu", description: "Xây nền phát âm, từ vựng và phản xạ hằng ngày." },
  { id: "conversation", label: "Giao tiếp tự tin", description: "Nghe nói tự nhiên trong học tập, công việc và du lịch." },
  { id: "academic", label: "Tiếng Anh học thuật", description: "Đọc, viết và trình bày ý tưởng có cấu trúc." },
  { id: "ielts", label: "IELTS", description: "Phát triển đồng đều bốn kỹ năng theo định dạng IELTS." },
  { id: "career", label: "Tiếng Anh công việc", description: "Email, họp, thuyết trình và trao đổi chuyên nghiệp." },
] as const;
export type LearningGoalId = (typeof learningGoals)[number]["id"];

export interface RoadmapLevel {
  level: CefrLevel;
  title: string;
  description: string;
  durationWeeks: number;
  vocabularyTarget: string;
  outcome: string;
  skills: { listening: string; speaking: string; reading: string; writing: string };
  grammar: string[];
  themes: string[];
  checkpoint: string;
}

export const roadmapLevels: RoadmapLevel[] = [
  {
    level: "A1", title: "Khởi động", durationWeeks: 10, vocabularyTarget: "500–800 từ",
    description: "Làm quen âm tiếng Anh và giao tiếp trong các tình huống rất quen thuộc.",
    outcome: "Giới thiệu bản thân, hỏi đáp thông tin cơ bản và hiểu chỉ dẫn ngắn.",
    skills: { listening: "Nhận biết từ khóa trong hội thoại chậm.", speaking: "Nói câu ngắn về bản thân và thói quen.", reading: "Đọc biển báo, tin nhắn và đoạn 50–80 từ.", writing: "Viết câu đơn và biểu mẫu cá nhân." },
    grammar: ["To be và đại từ", "Hiện tại đơn", "There is / are", "Can / can't", "Danh từ số nhiều"],
    themes: ["Bản thân", "Gia đình", "Đồ ăn", "Thời gian", "Sinh hoạt hằng ngày"], checkpoint: "Bài kiểm tra 4 kỹ năng A1 và hội thoại 2 phút.",
  },
  {
    level: "A2", title: "Nền tảng", durationWeeks: 12, vocabularyTarget: "1.000–1.500 từ",
    description: "Mở rộng phản xạ cho cuộc sống, du lịch và nhu cầu thường ngày.",
    outcome: "Trao đổi thông tin quen thuộc, kể trải nghiệm ngắn và xử lý tình huống du lịch.",
    skills: { listening: "Hiểu ý chính của đoạn hội thoại rõ ràng.", speaking: "Mô tả người, nơi chốn và trải nghiệm.", reading: "Đọc email, thực đơn và bài 120–180 từ.", writing: "Viết tin nhắn và đoạn văn liên kết ngắn." },
    grammar: ["Quá khứ đơn", "Tương lai gần", "So sánh", "Trạng từ tần suất", "Countable / uncountable"],
    themes: ["Du lịch", "Mua sắm", "Sức khỏe", "Nhà cửa", "Sở thích"], checkpoint: "Thuyết trình 3 phút và bài viết 100 từ.",
  },
  {
    level: "B1", title: "Độc lập", durationWeeks: 14, vocabularyTarget: "2.000–3.000 từ",
    description: "Sử dụng tiếng Anh độc lập trong phần lớn tình huống học tập và đời sống.",
    outcome: "Nắm ý chính, trình bày quan điểm và viết nội dung có mở–thân–kết.",
    skills: { listening: "Theo dõi podcast rõ giọng về chủ đề quen thuộc.", speaking: "Duy trì hội thoại và giải thích ý kiến.", reading: "Đọc bài báo phổ thông 300–500 từ.", writing: "Viết email và bài luận 150–180 từ." },
    grammar: ["Present perfect", "Câu điều kiện 0–2", "Mệnh đề quan hệ", "Bị động cơ bản", "Reported speech"],
    themes: ["Giáo dục", "Công nghệ", "Môi trường", "Công việc", "Văn hóa"], checkpoint: "Mock test B1, phỏng vấn 5 phút và essay 180 từ.",
  },
  {
    level: "B2", title: "Tự tin", durationWeeks: 16, vocabularyTarget: "4.000–5.000 từ",
    description: "Giao tiếp trôi chảy và xử lý nội dung tương đối phức tạp.",
    outcome: "Tranh luận có dẫn chứng, hiểu văn bản chuyên sâu vừa phải và viết học thuật rõ ràng.",
    skills: { listening: "Hiểu bài nói tự nhiên và nhiều giọng phổ biến.", speaking: "Tranh luận, thuyết trình và phản biện.", reading: "Phân tích lập luận trong bài 600–900 từ.", writing: "Viết report, essay và thư trang trọng 220–280 từ." },
    grammar: ["Mixed conditionals", "Modal deduction", "Participle clauses", "Inversion cơ bản", "Cohesive devices"],
    themes: ["Xã hội", "Khoa học", "Kinh doanh", "Truyền thông", "Toàn cầu hóa"], checkpoint: "Mock test B2 hoặc IELTS 5.5–6.5 theo mục tiêu.",
  },
  {
    level: "C1", title: "Nâng cao", durationWeeks: 18, vocabularyTarget: "7.000–9.000 từ",
    description: "Dùng tiếng Anh linh hoạt cho học thuật và môi trường chuyên nghiệp.",
    outcome: "Hiểu hàm ý, tổng hợp nhiều nguồn và diễn đạt chính xác theo ngữ cảnh.",
    skills: { listening: "Theo dõi bài giảng và tranh luận tốc độ tự nhiên.", speaking: "Điều chỉnh sắc thái, nhịp điệu và chiến lược diễn đạt.", reading: "Đánh giá quan điểm và bằng chứng trong văn bản dài.", writing: "Viết phân tích, proposal và essay 300–350 từ." },
    grammar: ["Inversion nâng cao", "Cleft sentences", "Nominalisation", "Hedging", "Advanced discourse markers"],
    themes: ["Nghiên cứu", "Kinh tế", "Đạo đức", "Chính sách", "Đổi mới"], checkpoint: "Portfolio học thuật và mock C1 hoặc IELTS 7.0–8.0.",
  },
  {
    level: "C2", title: "Thành thạo", durationWeeks: 20, vocabularyTarget: "10.000+ từ",
    description: "Tinh chỉnh độ chính xác, phong cách và khả năng xử lý nội dung chuyên sâu.",
    outcome: "Giao tiếp gần mức thành thạo, tổng hợp nhanh và viết theo nhiều phong cách.",
    skills: { listening: "Hiểu sắc thái, ẩn ý và tốc độ nói cao.", speaking: "Ứng biến, đàm phán và trình bày chuyên gia.", reading: "Diễn giải văn bản chuyên ngành và văn chương.", writing: "Viết lập luận tinh tế, biên tập và tổng hợp đa nguồn." },
    grammar: ["Register và style", "Rhetorical devices", "Ellipsis", "Idiomatic precision", "Editing for nuance"],
    themes: ["Chuyên ngành cá nhân", "Văn chương", "Lãnh đạo", "Đàm phán", "Phê bình"], checkpoint: "Capstone đa kỹ năng và hồ sơ năng lực C2.",
  },
];

export function getRoadmapLevel(level: CefrLevel) {
  return roadmapLevels.find((item) => item.level === level) ?? roadmapLevels[0];
}

export function weeklyPlan(hours: number) {
  if (hours <= 3) return { pace: "Nhẹ", sessions: "5 buổi × 25 phút", multiplier: 1.35 };
  if (hours <= 6) return { pace: "Cân bằng", sessions: "5 buổi × 45–60 phút", multiplier: 1 };
  return { pace: "Tăng tốc", sessions: "6 buổi × 75 phút", multiplier: 0.75 };
}
