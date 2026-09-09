# EVOLVE Frontend V3 — Part A

Hoàn tất trên working tree đang có, không restart, commit, push hoặc merge.

## 1. Đã có trước lần tiếp tục

- Phase 7.1: local Vocabulary V2 lookup, Netlify dictionary proxy, chuẩn hóa dữ liệu/lỗi dictionary, TTS dùng chung, chọn giọng EN/VI, tải voices bất đồng bộ và Speech Settings.
- Nền V3: token màu, typography, khoảng cách, các component trình bày dùng chung và stylesheet riêng.
- App Shell mới, Home, Learn, Me và responsive mobile / tablet rail / desktop.
- Loại bỏ CSS trình bày cũ của shell và ba trang đã được thay thế. Giữ các selector dùng cho màn học bên trong.
- 7 test Part A đã được viết. Trước lần tiếp tục, chưa hoàn tất kiểm tra responsive thực tế và toàn bộ validation cuối.

## 2. Hoàn tất trong lần tiếp tục

- Rà diff để phân biệt thay đổi Part A với các thay đổi Phase 7/7.1 chưa commit.
- Sửa vùng bấm logo trên mobile, tiện ích và tài khoản trên tablet thành tối thiểu 44px.
- Sửa bố cục hồ sơ mobile: tên dài có cột đọc đủ rộng; badge trình độ xuống dòng riêng.
- Chỉnh màu nút chính và hover; thêm test tỷ lệ tương phản chữ thường tối thiểu 4.5:1 cho các cặp token chính ở dark/light.
- Sửa tên biến trong test mới để tuân thủ ESLint của Next.js.
- Kiểm tra export trong Chromium headless với hồ sơ tạm riêng, không sử dụng tài khoản hay dữ liệu trình duyệt thật của người dùng.
- Kiểm tra bài đang học dở, tên/từ dài, launcher Quick Translate, focus, Escape, logout mobile và tính bất biến của dữ liệu đã lưu khi đi qua Home/Learn/Me.

## 3. File thêm trong Part A

- `app/ui-v3.css`: token, primitive CSS, shell, ba trang và các breakpoint V3.
- `components/ui/Primitives.tsx`: Badge, ActionLink, IconButton, SectionHeading, Progress, InlineState.
- `components/ui/DailyLessonPreview.tsx`: phần giới thiệu bài trên Home/Learn; không phải màn Today's Lesson.
- `components/ui/WeeklyActivity.tsx`: hiển thị 7 ngày gần nhất, có nhãn không phụ thuộc màu.
- `components/ui/activity.ts`: ánh xạ chỉ đọc từ timestamp/ngày đã có sang 7 ngày theo lịch local. Không thay cách tính streak hoặc Mastery.
- `tests/ui-v3.test.mjs`: 8 test trình bày, trạng thái, dữ liệu chỉ đọc, responsive contract và contrast token.
- `FRONTEND_V3_PART_A.md`: báo cáo này.

## 4. File sửa trong Part A

- `app/globals.css`: dọn phần trình bày bị thay thế; giữ CSS màn học và Phase 7.1.
- `app/layout.tsx`: import stylesheet V3, màu trình duyệt và `viewport-fit=cover`.
- `components/AppShell.tsx`: navigation, sidebar/rail/topbar/bottom nav, skip link, vị trí launcher; tiếp tục dùng API Quick Translate và logout sẵn có.
- `components/Dashboard.tsx`: Home tập trung vào bài hôm nay, Review thứ cấp, hoạt động tuần và Explore.
- `components/LearnHub.tsx`: giữ nhóm Recommended / Build your English / Practice a skill / Pronunciation / Explore cùng các đường dẫn hiện có.
- `components/MeHub.tsx`: hồ sơ, tiến bộ, hoạt động tuần, lịch sử, bản xem trước My Words và liên kết cài đặt.

Các file khác xuất hiện trong `git status` thuộc working tree trước Part A; không đồng nghĩa đã sửa chúng trong Part A.

## 5. Thay đổi thị giác

- Giữ nhận diện tối; canvas gần đen, surface trung tính, accent indigo/violet có chọn lọc.
- Chỉ phần gợi ý bài hôm nay có gradient nhẹ; bỏ orb lớn và màu cầu vồng trên Learn.
- Font hiện có tiếp tục được dùng, với phân cấp display/page/section/card/body/supporting/caption và cỡ chữ linh hoạt.
- Home có một CTA chính, chủ đề/thời lượng/số hoạt động thật; chỉ hiển thị progress khi đã bắt đầu.
- Home không nhấn mạnh phần trăm Mastery. Me dùng số liệu dễ hiểu và nhật ký ngắn thay bảng dày đặc.
- Loading/error/empty state không giả vờ rằng dữ liệu đã tải thành công.
- Tái sử dụng button/input hiện có và primitive nhỏ; không thêm UI framework hay dependency.

## 6. Responsive và accessibility

- Nội dung V3 giới hạn 1100px, gutter linh hoạt; không trải rộng vô hạn ở desktop lớn.
- Dưới 768px: topbar gọn, bốn mục bottom nav, vùng đệm safe-area trên/dưới.
- 768–1099px: rail 88px, giữ nhãn điều hướng; từ 1100px: sidebar 216px.
- Grid và profile chuyển bố cục theo không gian, không tạo breakpoint riêng cho từng thiết bị.
- Vùng bấm shell và link/action trên ba trang được đo trong browser; hỗ trợ focus-visible, skip link, aria-current, native progress và reduced motion.
- 84 ca: Home/Learn/Me × dark/light × các chiều rộng 320, 360, 375, 390, 412, 430, 768, 820, 1024, 1280, 1366, 1440, 1920, 2560.
- Laptop được kiểm tra ở 1280×720, 1366×768 và 1440×900.
- Thêm 12 ca đã đăng nhập: ba trang × 320/390/768/1280, gồm tên dài, từ dài và tiến độ 6/10.

## 7. Kết quả kiểm tra

- `npm run typecheck`: PASS.
- `npm run lint`: PASS.
- `npm test`: 89/89 PASS, bao gồm production build/static export.
- `node --test tests/ui-v3.test.mjs`: 8/8 PASS.
- `npm run build`: PASS sau chỉnh bố cục mobile cuối; tạo static pages 21/21.
- `git diff --check`: PASS.
- `npm run data:check:v2`: 2240 Vocabulary published + 821 Sentence published = 3061; không thay dataset.
- Chromium: 96/96 ca layout PASS, không tràn ngang, không lỗi runtime, không tự gọi `/api/ai` hoặc `/api/dictionary`.
- Launcher mở sheet hiện có; Escape đóng và trả focus; logout mobile hoạt động.
- Dữ liệu lesson/lookup đã gieo trong hồ sơ QA giữ nguyên khi chỉ mở ba trang. Không thêm migration/reset storage.
- Hash của `lib/`, `data/`, `netlify/` giữ nguyên trong lần tiếp tục này.

## 8. Giới hạn và ranh giới

- Kiểm tra responsive bằng Chromium trên Windows, chưa kiểm thử Safari/iPhone/Android thật, bàn phím ảo hoặc home indicator vật lý. Safe-area đã có CSS và viewport foundation, không phải chứng nhận trên mọi thiết bị.
- My Words ở Me là bản xem trước tối đa 4 từ, đọc khi vào trang. Quản lý đầy đủ vẫn trong sheet hiện có; quay lại Me hoặc reload để cập nhật bản xem trước sau khi thay đổi trong sheet.
- Không thực hiện full QA dictionary/TTS hay gọi API dịch trả phí trong Part A. Các regression test Phase 7.1 vẫn PASS.
- Today's Lesson, Smart Review, Practice, Conversation và Quick Translate internals chưa được redesign. Chúng nhận token/control nền chung nhưng giữ cấu trúc, API và logic hiện có.
- Không sửa Lesson Planner, Mastery, Smart Review selection, Error Intelligence, grading, learning history, content IDs hoặc persistence semantics.
- Không backend, cloud sync, voice feature mới, deploy, commit hoặc push. Dừng tại Part A.
