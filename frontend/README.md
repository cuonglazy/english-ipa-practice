# EVOLVE English Learning · Frontend V3

EVOLVE hướng người học vào một bài ngắn mỗi ngày: mở Home → bắt đầu hoặc học tiếp Guided Daily Lesson → luyện theo Learn → Use → Remember → nhận phản hồi và ôn lại phần chưa chắc. Điều hướng chính gồm Home, Learn, Review, Me. Các thư viện Vocabulary, Sentence, Grammar, IPA và kỹ năng vẫn nằm trong Learn / Practice.

Frontend V3 dùng một design system gọn, App Shell nhất quán và bố cục thích ứng theo từng nhóm thiết bị: bottom navigation trên điện thoại, rail thu gọn trên tablet, sidebar trên laptop/desktop và giới hạn chiều rộng nội dung trên màn hình lớn. Các màn hình học, Quick Translate drawer/sheet và Conversation composer hỗ trợ safe-area, visual viewport khi bàn phím mở, text dài và reduced motion mà không thay đổi learning logic.

## EVOLVE Center Portal foundation

Phase 8.6A thêm một vùng quản trị tách biệt tại `/portal/`. Các route `/portal/login`, `/portal`, `/portal/select-organization`, `/portal/teacher`, `/portal/admin` và `/portal/access-denied` đều được sinh thành HTML tĩnh; dữ liệu phiên chỉ được tải trong trình duyệt sau khi hydrate. Portal không dùng learner bottom navigation, không gọi `lib/storage.ts` và không thay đổi tài khoản/tiến độ local-first.

Đặt `NEXT_PUBLIC_API_BASE_URL` thành URL public của Spring Boot API (ví dụ `http://localhost:8080` khi chạy local). Đây là biến public chỉ chứa base URL, không được chứa secret. API client luôn gửi `credentials: "include"`, giữ access token trong memory và dùng cookie refresh HttpOnly để bootstrap lại sau khi reload. Backend phải cho phép chính xác origin của frontend qua `CORS_ALLOWED_ORIGINS`; deployment cross-site cần cookie `Secure` và cấu hình `SameSite` phù hợp như mô tả trong backend README.

## Chạy local và kiểm tra

Yêu cầu Node.js **22.13.0 trở lên** và npm. Tại `EVOLVE/frontend`:

```bash
npm ci
npm run dev
```

Mở `http://localhost:3000`. Dự án dùng **Next.js App Router + React + TypeScript**, không chạy Vite. Frontend xuất tĩnh với `output: "export"`; `npm run build` tạo `out/`. `next start` không phục vụ kiểu export này: hãy dùng một static server cho `out/` hoặc Netlify preview.

```bash
npm run typecheck
npm run lint
npm test                 # typecheck + lint + build/export + toàn bộ tests
npm run data:check:v2
node --check netlify/functions/ai.mjs
git diff --check
```

`next dev` chỉ chạy frontend, không chạy Netlify Functions `/api/ai` và `/api/dictionary`. Vì vậy AI và tra từ ngoài V2 sẽ báo chưa khả dụng khi chỉ mở cổng 3000. Để thử các proxy, dùng Netlify Deploy Preview hoặc Netlify CLI (`netlify dev` từ thư mục repository, khi CLI đã được cài/cấu hình). Tra V2 và TTS vẫn dùng được trong frontend local.

## Luồng học hiện có

- **Guided Daily Lesson:** bài 5–10 phút, hỗ trợ học tiếp, gợi ý, sửa lỗi và kết quả hoàn thành.
- **Lesson Planner:** chọn nội dung theo trình độ, chủ đề, nội dung mới và nhu cầu ôn tập; giữ snapshot để resume ổn định.
- **Mastery / ContentProgress:** chỉ cập nhật qua hoạt động luyện tập thật; chấm đáp án theo quy tắc xác định trong ứng dụng.
- **Smart Review:** phiên ôn riêng với phục hồi lỗi có giới hạn, tránh ghi kết quả trùng lặp.
- **Error Intelligence:** tổng hợp lỗi từ kết quả cục bộ để đưa ra gợi ý có căn cứ. Learning History lưu tóm tắt những phiên đã hoàn thành.
- **Local-first:** tài khoản demo, tiến độ và lịch sử học lưu trong trình duyệt. Chưa có backend Spring Boot hoặc đồng bộ tiến độ giữa thiết bị. Firebase Anonymous Auth + Firestore phục vụ phòng Quiz đa thiết bị riêng.

Nội dung runtime đã curate và published: **2240 Vocabulary V2 + 821 Sentence V2 = 3061 items**. Dữ liệu nằm trong `data/v2/`; các file legacy không phải nguồn runtime chính.

## AI và fallback

Frontend gọi provider chung → `/api/ai` → Netlify Function → Gemini Developer API. Cấu hình server-side:

```env
GEMINI_API_KEY=your_server_side_key
GEMINI_MODEL=gemini-3.8-flash
```

Đặt key trong environment của **Netlify Functions**, không prefix `NEXT_PUBLIC_`, không commit key. `GET /api/ai` chỉ báo khả năng `explanation`, `coach`, `conversation`, `translation`; không gọi model. Các request tạo nội dung chỉ chạy khi người học chủ động yêu cầu giải thích, hỏi Coach, gửi một lượt hội thoại hoặc bấm Dịch.

Explanation và Coach giữ gợi ý local khi Gemini lỗi. Conversation có trạng thái chưa khả dụng, retry và kết quả riêng; không tự cập nhật Mastery. Hội thoại theo tình huống do server quy định, tối đa 8 lượt, 500 ký tự/lượt. Gateway giữ timeout 12 giây, body 12 KiB, giới hạn output, structured response validation và rate limit khoảng **10 request/phút/IP** trên Netlify. Lượt dịch/giải thích dùng chung giới hạn này; khi hết lượt, chờ rồi thử lại.

Chỉ gửi ngữ cảnh cần cho thao tác hiện tại, không gửi toàn bộ localStorage, learning history hay dataset. Gemini Free Tier có thể dùng nội dung gửi lên để cải thiện sản phẩm ([Google pricing](https://ai.google.dev/gemini-api/docs/pricing)). `store: false` không thay thế điều khoản sử dụng dữ liệu của nhà cung cấp.

## Quick Translate / My Words

Nút **Tra từ & dịch** nằm trên header của trang học. Desktop mở drawer bên phải, mobile mở sheet phía dưới. Đóng sheet để tiếp tục bài cũ; không chuyển trang hoặc reset phiên.

- Từ đơn tiếng Anh: ưu tiên Vocabulary V2 canonical (kể cả alternative forms), sau đó gọi `GET /api/dictionary?word=hello`. Netlify Function mới gọi [Free Dictionary API](https://dictionaryapi.dev/), kiểm tra/chuẩn hóa payload và audio HTTPS trước khi trả dữ liệu. Giới hạn 80 ký tự cho từ đơn, timeout upstream 8 giây, không trả raw payload. Chỉ hiển thị trường thực sự có: nghĩa, IPA, từ loại, định nghĩa, ví dụ, từ đồng/trái nghĩa và audio. Từ điển ngoài chủ yếu cung cấp nghĩa tiếng Anh; không tự tạo nghĩa tiếng Việt thiếu.
- Cụm từ/câu hoặc từ tiếng Việt: chọn chiều Anh → Việt / Việt → Anh rồi bấm **Dịch**. Tối đa 240 ký tự. Không gọi AI lúc gõ, khi mở sheet hoặc khi chọn lại lịch sử.
- Bôi đen văn bản học phù hợp để hiện **Tra** và điền sẵn vào sheet. Không áp dụng trên Quiz, input, form, nút trả lời, vùng kéo thẻ; selection gốc vẫn giữ nguyên.
- **My Words:** tối đa 200 từ, có ID ổn định và metadata nguồn; mở lại nghĩa đã lưu không cần mạng. Lưu từ không làm tăng Mastery. **Tra gần đây:** giữ 20 mục thành công mới nhất, gộp trùng theo từ/câu và chiều dịch. Có thể xóa từng từ hoặc lịch sử.
- Dữ liệu lookup tách theo tài khoản demo hoặc khách trong `evolve.lookup.v1:*`, độc lập với tiến độ học. Khi trình duyệt chặn/hết dung lượng lưu trữ, sheet vẫn tra cứu được và thông báo việc lưu thất bại.

## Các ranh giới code

Phase 7.1 dùng một TTS service tại `lib/speech/tts.ts`, với `SpeechButton` dùng chung cho mọi nút giọng đọc. Callers cung cấp rõ `en-US` hoặc `vi-VN`; service xử lý `getVoices`/`voiceschanged`, ưu tiên giọng đã chọn đúng ngôn ngữ, khớp BCP-47 rồi mới khớp ngôn ngữ gốc. Nếu thiết bị thiếu giọng tương thích, giao diện báo chưa khả dụng thay vì đọc sai ngôn ngữ. Nút hiển thị đang chuẩn bị/đang đọc và cho phép dừng.

Trong **Cài đặt → Giọng đọc · Speech**, cả khách và tài khoản đều chọn được giọng Anh/Việt riêng, tốc độ 0.8–1.2× và hai nút thử. Preference chỉ lưu ở `evolve.speech.v1`, không ghi vào learning progress/Mastery; storage/provider có thể được thay bằng API trong tương lai. Audio thật của từ điển được giữ nguyên và không phát chồng với TTS. Phiên bản này không thêm nhận diện giọng nói.

```text
app/                         # Routes và CSS, xuất tĩnh
components/                  # UI và tương tác học
lib/catalog.ts               # Loader V2 dùng chung
lib/learning/                # Planner, Mastery, Review, providers và AI contracts
lib/lookup/                  # LookupProvider, DictionaryProvider, TranslationProvider
                             # validation, selection, local My Words / recent lookups
lib/storage.ts               # Lưu tiến độ local và tài khoản demo
netlify/functions/ai.mjs     # Gateway AI, key chỉ trên server
netlify/functions/dictionary.mjs # Proxy DictionaryAPI.dev, GET-only
data/v2/                    # 3061 nội dung đã published
tests/                       # Learning contracts, API, lookup và export regressions
```

Backend Spring Boot trong tương lai có thể thay/proxy các provider mà không viết lại UI. Hiện chưa triển khai backend, cloud sync hay voice recognition mới trong Phase 7.

## Pilot và triển khai

Tài khoản demo: `student@evolve.local` / `teacher@evolve.local`, mật khẩu `demo123`. Đây là nhận diện demo cục bộ, chưa phải hệ thống xác thực production.

Netlify: base `frontend`, command `npm run build`, publish `out`, functions `netlify/functions` theo `../netlify.toml`. Sau khi thêm biến Gemini/Firebase, deploy lại. Không commit `node_modules`, `.next`, `out`, `.netlify` hoặc file môi trường thật. Không đưa API key Gemini vào frontend bundle.

Các tài liệu bổ sung: [Netlify](./NETLIFY_DEPLOY.md), [Firebase Quiz](./FIREBASE_QUIZ_SETUP.md), [kiểm thử pilot](./LOCAL_PILOT_CHECKLIST.md). Tài liệu kiến trúc cũ có thể chứa kế hoạch tương lai; trạng thái thực tế Phase 7 được mô tả ở README này.
