import type { VocabularyItem } from "./catalog";
import type { GrammarLesson } from "./grammar";

export const topicVocabularyBoosters: Record<string, VocabularyItem[]> = {
  travel: [
    { word: "layover", ipa: "/ˈleɪəʊvə/", meaning: "thời gian chờ nối chuyến", examples: ["We have a two-hour layover in Singapore."] },
    { word: "boarding pass", ipa: "/ˈbɔːdɪŋ pɑːs/", meaning: "thẻ lên máy bay", examples: ["Keep your boarding pass ready at the gate."] },
  ],
  food: [
    { word: "seasoning", ipa: "/ˈsiːzənɪŋ/", meaning: "gia vị", examples: ["This soup needs a little more seasoning."] },
    { word: "reservation", ipa: "/ˌrezəˈveɪʃn/", meaning: "việc đặt bàn trước", examples: ["I made a dinner reservation for four people."] },
  ],
  jobs: [
    { word: "workload", ipa: "/ˈwɜːkləʊd/", meaning: "khối lượng công việc", examples: ["The team shared the workload fairly."] },
    { word: "promotion", ipa: "/prəˈməʊʃn/", meaning: "sự thăng chức", examples: ["She earned a promotion after leading the project."] },
  ],
  "daily-life": [
    { word: "errand", ipa: "/ˈerənd/", meaning: "việc vặt cần đi làm", examples: ["I need to run a few errands after work."] },
    { word: "routine", ipa: "/ruːˈtiːn/", meaning: "thói quen hằng ngày", examples: ["Reading is part of my evening routine."] },
  ],
  family: [
    { word: "supportive", ipa: "/səˈpɔːtɪv/", meaning: "luôn hỗ trợ, động viên", examples: ["My family is supportive of my study plan."] },
    { word: "generation", ipa: "/ˌdʒenəˈreɪʃn/", meaning: "thế hệ", examples: ["Three generations live in this house."] },
  ],
  hobbies: [
    { word: "craftsmanship", ipa: "/ˈkrɑːftsmənʃɪp/", meaning: "tay nghề thủ công", examples: ["The model shows impressive craftsmanship."] },
    { word: "pastime", ipa: "/ˈpɑːstaɪm/", meaning: "thú tiêu khiển", examples: ["Photography became her favorite pastime."] },
  ],
  technology: [
    { word: "encryption", ipa: "/ɪnˈkrɪpʃn/", meaning: "sự mã hóa", examples: ["Encryption protects your private messages."] },
    { word: "compatibility", ipa: "/kəmˌpætəˈbɪləti/", meaning: "tính tương thích", examples: ["Check the app's compatibility with your phone."] },
  ],
  education: [
    { word: "curriculum", ipa: "/kəˈrɪkjələm/", meaning: "chương trình học", examples: ["The curriculum balances theory and practice."] },
    { word: "assessment", ipa: "/əˈsesmənt/", meaning: "sự đánh giá", examples: ["The final assessment includes a presentation."] },
  ],
  health: [
    { word: "well-being", ipa: "/ˌwel ˈbiːɪŋ/", meaning: "trạng thái khỏe mạnh", examples: ["Regular breaks improve your well-being."] },
    { word: "hydration", ipa: "/haɪˈdreɪʃn/", meaning: "việc cung cấp đủ nước", examples: ["Good hydration helps you concentrate."] },
  ],
  nature: [
    { word: "biodiversity", ipa: "/ˌbaɪəʊdaɪˈvɜːsəti/", meaning: "đa dạng sinh học", examples: ["The forest has remarkable biodiversity."] },
    { word: "conservation", ipa: "/ˌkɒnsəˈveɪʃn/", meaning: "sự bảo tồn", examples: ["Wildlife conservation requires local support."] },
  ],
  dreams: [
    { word: "aspiration", ipa: "/ˌæspəˈreɪʃn/", meaning: "khát vọng", examples: ["Her aspiration is to become an engineer."] },
    { word: "milestone", ipa: "/ˈmaɪlstəʊn/", meaning: "cột mốc quan trọng", examples: ["Passing B2 is an important milestone."] },
  ],
};

const q = (id: string, prompt: string, choices: string[], answer: string, explanation: string) => ({ id, prompt, choices, answer, explanation });

export const topicGrammarLessons: GrammarLesson[] = [
  { id: "topic-daily-routines", topic: "Daily Life", level: "A1", title: "Present simple in daily routines", description: "Diễn tả lịch sinh hoạt và thói quen hằng ngày.", formula: "S + V(s/es) + time expression", example: "Mina catches the bus at seven every morning.", accent: "cyan", exercises: [q("td-1", "My brother ___ breakfast at 7 a.m.", ["have", "has", "having", "had"], "has", "Chủ ngữ ngôi ba số ít dùng has."), q("td-2", "We ___ the kitchen every evening.", ["clean", "cleans", "cleaned", "are clean"], "clean", "We đi với động từ nguyên mẫu."), q("td-3", "___ she walk to work?", ["Do", "Does", "Is", "Has"], "Does", "Câu hỏi hiện tại đơn với she dùng Does.")] },
  { id: "topic-food-quantifiers", topic: "Food & Drink", level: "A1", title: "Food quantities", description: "Dùng some, any, much và many khi gọi món hoặc mua thực phẩm.", formula: "some/any + noun · much/many + noun", example: "Could I have some water, please?", accent: "amber", exercises: [q("tf-1", "There isn't ___ milk left.", ["some", "any", "many", "a"], "any", "Any thường dùng trong câu phủ định."), q("tf-2", "How ___ apples do we need?", ["much", "many", "some", "little"], "many", "Apples là danh từ đếm được số nhiều."), q("tf-3", "I'd like ___ bowl of soup.", ["a", "an", "some", "many"], "a", "Bowl là danh từ đếm được số ít bắt đầu bằng phụ âm.")] },
  { id: "topic-travel-plans", topic: "Travel", level: "A2", title: "Travel plans", description: "Nói về lịch trình và kế hoạch du lịch đã sắp xếp.", formula: "be going to + V · be V-ing + future time", example: "We're flying to Bangkok on Friday.", accent: "teal", exercises: [q("tt-1", "We ___ at the airport at six tomorrow.", ["meet", "met", "are meeting", "have met"], "are meeting", "Hiện tại tiếp diễn diễn tả lịch hẹn đã sắp xếp."), q("tt-2", "I am going to ___ a hotel tonight.", ["book", "books", "booking", "booked"], "book", "Sau going to dùng động từ nguyên mẫu."), q("tt-3", "Look at the traffic! We ___ miss the flight.", ["are going to", "were", "have", "do"], "are going to", "Dự đoán có bằng chứng hiện tại dùng be going to.")] },
  { id: "topic-family-relationships", topic: "Family", level: "A2", title: "Family relationships", description: "Mô tả người thân bằng sở hữu và mệnh đề quan hệ cơ bản.", formula: "whose + noun · who + verb", example: "My aunt, who lives nearby, visits every week.", accent: "rose", exercises: [q("tfa-1", "The boy ___ mother is a doctor is my cousin.", ["who", "whose", "which", "where"], "whose", "Whose diễn tả quan hệ sở hữu."), q("tfa-2", "My uncle is the person ___ taught me to cook.", ["who", "which", "where", "whose"], "who", "Who thay cho người và làm chủ ngữ."), q("tfa-3", "This is ___ family photo.", ["our", "ours", "us", "we"], "our", "Trước danh từ family photo cần tính từ sở hữu our.")] },
  { id: "topic-hobby-patterns", topic: "Hobbies", level: "A2", title: "Verbs for hobbies", description: "Chọn gerund hoặc infinitive khi nói về sở thích.", formula: "enjoy + V-ing · want + to V", example: "I enjoy painting and want to join an art club.", accent: "purple", exercises: [q("th-1", "Linh enjoys ___ landscape photos.", ["take", "taking", "to took", "takes"], "taking", "Enjoy đi với V-ing."), q("th-2", "He wants ___ the guitar this year.", ["learn", "learning", "to learn", "learned"], "to learn", "Want đi với to-infinitive."), q("th-3", "They are interested in ___ pottery.", ["make", "making", "to make", "made"], "making", "Sau giới từ in dùng V-ing.")] },
  { id: "topic-health-advice", topic: "Health", level: "B1", title: "Health advice", description: "Đưa lời khuyên và diễn tả nghĩa vụ trong chăm sóc sức khỏe.", formula: "should/shouldn't + V · have to + V", example: "You should rest and drink more water.", accent: "teal", exercises: [q("the-1", "You ___ skip meals before training.", ["shouldn't", "don't have", "must to", "aren't"], "shouldn't", "Shouldn't dùng để khuyên không nên làm gì."), q("the-2", "Patients ___ follow the dosage instructions.", ["have to", "has to", "having", "should to"], "have to", "Chủ ngữ số nhiều dùng have to."), q("the-3", "You ___ see a doctor if the pain continues.", ["should", "would", "might have", "are"], "should", "Should đưa ra lời khuyên phù hợp.")] },
  { id: "topic-workplace-modals", topic: "Business English", level: "B1", title: "Workplace modals", description: "Trao đổi yêu cầu, khả năng và thời hạn trong công việc.", formula: "could/can + V · must/have to + V", example: "Could you send the report before noon?", accent: "indigo", exercises: [q("tj-1", "___ you review this document today?", ["Could", "Must to", "Are", "Have"], "Could", "Could tạo lời yêu cầu lịch sự."), q("tj-2", "All employees ___ wear their ID badges.", ["must", "must to", "are must", "could to"], "must", "Sau must dùng động từ nguyên mẫu không to."), q("tj-3", "We ___ finish today; the deadline is Friday.", ["don't have to", "mustn't", "can't", "shouldn't to"], "don't have to", "Don't have to nghĩa là không bắt buộc.")] },
  { id: "topic-tech-experience", topic: "Technology", level: "B1", title: "Technology experience", description: "Dùng hiện tại hoàn thành để nói về trải nghiệm công nghệ.", formula: "have/has + V3 · since/for", example: "I have used this app for three months.", accent: "cyan", exercises: [q("tte-1", "She ___ the latest update already.", ["installed", "has installed", "install", "is install"], "has installed", "Already và kết quả hiện tại phù hợp với present perfect."), q("tte-2", "We have used cloud storage ___ 2022.", ["for", "since", "during", "from"], "since", "Since đi với mốc thời gian."), q("tte-3", "Have you ever ___ a password manager?", ["use", "used", "using", "uses"], "used", "Present perfect cần past participle used.")] },
  { id: "topic-education-reporting", topic: "Education", level: "B2", title: "Reporting in education", description: "Tường thuật lời giáo viên và thông tin nghiên cứu.", formula: "said (that) + shifted tense · told + object", example: "The tutor said that the test would begin at nine.", accent: "purple", exercises: [q("ted-1", "The teacher said the exam ___ the following week.", ["starts", "would start", "will start", "has started"], "would start", "Will thường lùi thành would trong lời nói gián tiếp."), q("ted-2", "She told us ___ the first chapter.", ["read", "to read", "reading", "we read"], "to read", "Tell + object + to-infinitive."), q("ted-3", "The report ___ that attendance had improved.", ["stated", "told", "spoke", "asked"], "stated", "State that phù hợp khi tường thuật nội dung báo cáo.")] },
  { id: "topic-nature-conditionals", topic: "Nature", level: "B2", title: "Environmental conditionals", description: "Trình bày nguyên nhân, hệ quả và giải pháp môi trường.", formula: "If + present, will + V · If + past, would + V", example: "If cities plant more trees, air quality will improve.", accent: "amber", exercises: [q("tn-1", "If pollution falls, the river ___ recover.", ["will", "would", "had", "has"], "will", "Điều kiện loại 1 dùng will ở mệnh đề kết quả."), q("tn-2", "If everyone recycled, we ___ less waste.", ["produce", "will produce", "would produce", "produced"], "would produce", "Giả định hiện tại dùng conditional type 2."), q("tn-3", "More habitats ___ if the law is enforced.", ["protect", "will be protected", "protected", "are protecting"], "will be protected", "Tương lai bị động: will be + V3.")] },
  { id: "topic-dreams-wishes", topic: "Dreams", level: "B2", title: "Wishes and aspirations", description: "Diễn tả mong ước hiện tại, quá khứ và mục tiêu tương lai.", formula: "wish + past · wish + had V3", example: "I wish I had more time to study abroad.", accent: "rose", exercises: [q("tdr-1", "I wish I ___ more confident when speaking.", ["am", "were", "will be", "have been"], "were", "Wish về hiện tại dùng quá khứ đơn; were dùng cho mọi ngôi trong văn phong chuẩn."), q("tdr-2", "She wishes she ___ that opportunity last year.", ["takes", "took", "had taken", "would take"], "had taken", "Tiếc nuối quá khứ dùng wish + past perfect."), q("tdr-3", "If he reached C1, he ___ apply for the program.", ["can", "could", "will", "has"], "could", "Điều kiện giả định hiện tại dùng could/would + V.")] },
];
