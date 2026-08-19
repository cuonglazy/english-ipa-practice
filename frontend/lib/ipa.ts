export type PhonemeGroup = "Nguyên âm đơn" | "Nguyên âm đôi" | "Phụ âm";

export interface Phoneme {
  sound: string;
  word: string;
  example: string;
  group: PhonemeGroup;
  guide: string;
}

export const phonemes: Phoneme[] = [
  { sound: "iː", word: "sheep", example: "She sees three green trees.", group: "Nguyên âm đơn", guide: "Kéo dài âm i, môi hơi căng và lưỡi nâng cao." },
  { sound: "ɪ", word: "ship", example: "This little ship is quick.", group: "Nguyên âm đơn", guide: "Âm i ngắn, thả lỏng môi và lưỡi." },
  { sound: "e", word: "bed", example: "Ben left the red pen on the desk.", group: "Nguyên âm đơn", guide: "Mở miệng vừa phải, lưỡi ở phía trước." },
  { sound: "æ", word: "cat", example: "The black cat sat on a mat.", group: "Nguyên âm đơn", guide: "Miệng mở rộng, hàm hạ thấp và lưỡi đưa trước." },
  { sound: "ɑː", word: "car", example: "The car is parked far away.", group: "Nguyên âm đơn", guide: "Mở miệng, lưỡi thấp và kéo dài âm a." },
  { sound: "ɒ", word: "hot", example: "The coffee in the pot is hot.", group: "Nguyên âm đơn", guide: "Âm o ngắn, môi tròn nhẹ; thường gặp trong Anh-Anh." },
  { sound: "ɔː", word: "door", example: "Paul saw four small doors.", group: "Nguyên âm đơn", guide: "Môi tròn, lưỡi lùi và kéo dài âm." },
  { sound: "ʊ", word: "book", example: "Look at the good cookbook.", group: "Nguyên âm đơn", guide: "Âm u ngắn, môi tròn nhưng thả lỏng." },
  { sound: "uː", word: "food", example: "The blue moon looks beautiful.", group: "Nguyên âm đơn", guide: "Môi tròn và kéo dài âm u." },
  { sound: "ʌ", word: "cup", example: "Come and have some lunch.", group: "Nguyên âm đơn", guide: "Âm ngắn ở giữa miệng, môi không tròn." },
  { sound: "ɜː", word: "bird", example: "The first bird heard the word.", group: "Nguyên âm đơn", guide: "Giữ lưỡi giữa miệng và kéo dài; không tròn môi." },
  { sound: "ə", word: "about", example: "A teacher arrived about an hour ago.", group: "Nguyên âm đơn", guide: "Schwa rất nhẹ và ngắn, chỉ xuất hiện ở âm tiết không nhấn." },
  { sound: "eɪ", word: "day", example: "They made a cake on Monday.", group: "Nguyên âm đôi", guide: "Trượt từ e sang ɪ trong cùng một âm tiết." },
  { sound: "aɪ", word: "time", example: "I like riding my bike at night.", group: "Nguyên âm đôi", guide: "Bắt đầu bằng a mở rồi trượt lên ɪ." },
  { sound: "ɔɪ", word: "boy", example: "The boy enjoys his new toy.", group: "Nguyên âm đôi", guide: "Bắt đầu môi tròn ở ɔ rồi trượt sang ɪ." },
  { sound: "əʊ", word: "home", example: "Joe drove home alone.", group: "Nguyên âm đôi", guide: "Từ schwa trượt sang ʊ và môi tròn dần." },
  { sound: "aʊ", word: "house", example: "A brown cow is outside the house.", group: "Nguyên âm đôi", guide: "Từ a mở trượt sang ʊ, môi tròn dần." },
  { sound: "ɪə", word: "near", example: "We can hear the deer nearby.", group: "Nguyên âm đôi", guide: "Từ ɪ trượt về âm giữa ə." },
  { sound: "eə", word: "hair", example: "Claire left her chair over there.", group: "Nguyên âm đôi", guide: "Từ e trượt về ə; hàm thả lỏng dần." },
  { sound: "ʊə", word: "tour", example: "The tourist was sure about the tour.", group: "Nguyên âm đôi", guide: "Từ ʊ trượt về ə; cách đọc thay đổi theo giọng địa phương." },
  { sound: "p", word: "pen", example: "Please put the purple pen here.", group: "Phụ âm", guide: "Khép hai môi rồi bật hơi, dây thanh không rung." },
  { sound: "b", word: "book", example: "Bob bought a big blue book.", group: "Phụ âm", guide: "Khép hai môi rồi bật ra, dây thanh rung." },
  { sound: "t", word: "tea", example: "Tom takes two cups of tea.", group: "Phụ âm", guide: "Đầu lưỡi chạm lợi trên rồi bật hơi." },
  { sound: "d", word: "dog", example: "David did the difficult task.", group: "Phụ âm", guide: "Vị trí như t nhưng dây thanh rung." },
  { sound: "k", word: "key", example: "Kate keeps the kitchen clean.", group: "Phụ âm", guide: "Lưng lưỡi chạm ngạc mềm rồi bật hơi." },
  { sound: "g", word: "go", example: "Gary gave the girl a gift.", group: "Phụ âm", guide: "Vị trí như k nhưng dây thanh rung." },
  { sound: "f", word: "fish", example: "Fred found five fresh fish.", group: "Phụ âm", guide: "Răng trên chạm môi dưới, thổi hơi không rung." },
  { sound: "v", word: "voice", example: "Victor has a very vivid voice.", group: "Phụ âm", guide: "Vị trí như f nhưng dây thanh rung." },
  { sound: "θ", word: "think", example: "Think about three things.", group: "Phụ âm", guide: "Đặt đầu lưỡi nhẹ giữa hai răng và thổi hơi." },
  { sound: "ð", word: "this", example: "This is their brother.", group: "Phụ âm", guide: "Vị trí như θ nhưng dây thanh rung." },
  { sound: "s", word: "sun", example: "Sam sees six small stars.", group: "Phụ âm", guide: "Đầu lưỡi gần lợi, luồng hơi đi qua khe hẹp." },
  { sound: "z", word: "zoo", example: "Zoe sees zebras at the zoo.", group: "Phụ âm", guide: "Vị trí như s nhưng dây thanh rung." },
  { sound: "ʃ", word: "shoe", example: "She should wash her shoes.", group: "Phụ âm", guide: "Môi tròn nhẹ, lưỡi gần ngạc và thổi hơi." },
  { sound: "ʒ", word: "vision", example: "Television usually shows visual stories.", group: "Phụ âm", guide: "Vị trí như ʃ nhưng dây thanh rung." },
  { sound: "h", word: "hat", example: "Helen has a happy home.", group: "Phụ âm", guide: "Đẩy hơi nhẹ qua thanh môn, không chặn trong miệng." },
  { sound: "tʃ", word: "chair", example: "Choose the chair by the window.", group: "Phụ âm", guide: "Bắt đầu như t rồi giải phóng thành ʃ." },
  { sound: "dʒ", word: "job", example: "Jane enjoys her new job.", group: "Phụ âm", guide: "Bắt đầu như d rồi giải phóng thành ʒ." },
  { sound: "m", word: "man", example: "My mother makes morning meals.", group: "Phụ âm", guide: "Khép môi, dây thanh rung và hơi đi qua mũi." },
  { sound: "n", word: "name", example: "Nina knows nine new names.", group: "Phụ âm", guide: "Đầu lưỡi chạm lợi, hơi đi qua mũi." },
  { sound: "ŋ", word: "sing", example: "The young singer sang a long song.", group: "Phụ âm", guide: "Lưng lưỡi chạm ngạc mềm, hơi qua mũi; không thêm g." },
  { sound: "l", word: "light", example: "Lily likes the little blue light.", group: "Phụ âm", guide: "Đầu lưỡi chạm lợi, hơi thoát qua hai bên lưỡi." },
  { sound: "r", word: "red", example: "Robert ran around the red room.", group: "Phụ âm", guide: "Lưỡi cong nhẹ nhưng không chạm vòm miệng." },
  { sound: "j", word: "yes", example: "Yesterday you used a yellow yo-yo.", group: "Phụ âm", guide: "Lưỡi nâng cao như i rồi trượt nhanh vào nguyên âm." },
  { sound: "w", word: "water", example: "We will walk by the water.", group: "Phụ âm", guide: "Môi tròn như u rồi mở nhanh vào nguyên âm sau." },
];
