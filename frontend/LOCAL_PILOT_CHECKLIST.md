# Đánh giá bản local dành cho học viên

## Kết luận ngắn

Frontend hiện tại **đủ để demo có hướng dẫn và thử nghiệm nhóm nhỏ trên nhiều thiết bị**. Quiz đã có Firebase dùng chung; tài khoản và tiến độ học vẫn là dữ liệu local nên chưa dùng cho dữ liệu quan trọng hoặc kỳ thi chính thức.

## Những gì đã có

- Các route học tập chính hoạt động: Dashboard, 4 kỹ năng trong Skill Lab, Grammar, IPA, Quiz Studio/Quiz Player, Review, Analytics, Leaderboard, Settings và Auth.
- 3.061 mục nội dung JSON local: 2.240 mục từ vựng và 821 câu đọc.
- Phiên luyện 10 câu, 3 lượt thử, chấm điểm và lưu lỗi sai cho tài khoản local.
- Listening dùng Web Speech Synthesis; Speaking thử dùng Web Speech Recognition và có phương án nhập transcript.
- Quiz có mã phòng, mật khẩu tùy chọn, phòng chờ, host start/finish, ABCD hoặc tự nhập, random topic, live monitor, review và bảng xếp hạng.
- Bảng IPA đủ 44 âm, có từ/câu mẫu, hướng dẫn khẩu hình và bài luyện nhận diện riêng.
- Light/dark theme lưu theo trình duyệt và dùng được cả khi chưa đăng nhập.
- Responsive desktop/mobile, manifest cài như web app và production build test.

## Giới hạn cần nói rõ với người thử

- Tài khoản/mật khẩu chỉ là dữ liệu demo trong trình duyệt, không an toàn.
- Xóa dữ liệu trình duyệt hoặc đổi thiết bị sẽ mất tiến độ.
- Live room đã dùng Firebase để đồng bộ nhiều thiết bị, nhưng chỉ hoạt động sau khi áp dụng `firestore.rules`; project hiện trả 403 cho tới khi rules được publish.
- Quiz dùng Firebase Anonymous Auth và rules theo UID; cần bật provider Anonymous và publish `firestore.rules` trước khi thử đa thiết bị.
- Đây vẫn là frontend pilot: đáp án và mật khẩu phòng được xử lý ở client, chưa phù hợp cho kỳ thi chính thức hoặc dữ liệu nhạy cảm.
- Chất lượng giọng đọc phụ thuộc giọng TTS của hệ điều hành; nhận diện nói không đồng đều giữa trình duyệt.
- Speaking hiện so transcript, chưa chấm âm vị, trọng âm, độ trôi chảy hay phát âm thực.
- Writing chủ yếu so đáp án chuẩn hóa, chưa chấm nhiều cách diễn đạt đúng.
- Nội dung nhiều về số lượng nhưng chưa được gắn CEFR, prerequisite và mục tiêu bài học thành một giáo trình tuần tự.

## Checklist trước buổi pilot local

- [ ] Chạy `npm test` thành công.
- [ ] Bật Firebase Anonymous Authentication và publish `firestore.rules`.
- [ ] Thử các route trên Chrome desktop và một điện thoại thật.
- [ ] Cho phép microphone và thử Speaking; xác nhận fallback nhập tay hoạt động.
- [ ] Đăng nhập cả tài khoản học viên và giáo viên demo.
- [ ] Hoàn thành mỗi kỹ năng ít nhất một phiên 10 câu.
- [ ] Xác nhận lỗi sai xuất hiện ở Ôn tập và số liệu xuất hiện ở Tiến độ.
- [ ] Tạo quiz, mở phòng, dùng tab thứ hai nhập mã, vào lobby rồi bấm Bắt đầu từ tab host.
- [ ] Thử phòng có/sai mật khẩu, ABCD, tự nhập, random topic, host monitor, review và leaderboard.
- [ ] Chuyển light/dark theme ở desktop và mobile.
- [ ] Kiểm tra cỡ chữ ở 320px, 768px và màn hình laptop.
- [ ] Chỉ dùng dữ liệu giả; thông báo cho người thử rằng tiến độ chưa đồng bộ.

## Ưu tiên nâng cấp

### P0 — trước khi cho nhiều học viên dùng

1. Auth thật và phân quyền learner/teacher bằng Java backend.
2. Database chung cho user, kết quả, quiz và attempts.
3. Quiz bằng code/ID ngắn từ server; không nhét toàn bộ nội dung vào URL.
4. Giáo viên xem được bài nộp và tiến độ đúng lớp của mình.
5. Validation, rate limiting, logging, backup và chính sách dữ liệu.

### P1 — để sản phẩm học tập có chất lượng

1. Xây curriculum theo CEFR A1–C1, unit, lesson và prerequisite.
2. Placement test và lộ trình cá nhân hóa.
3. Audio do người thật/nguồn chuẩn thu, kèm transcript và tốc độ.
4. Speaking rubric; Writing rubric và chấp nhận nhiều đáp án hợp lệ.
5. Spaced repetition có `nextReviewAt`, mức độ ghi nhớ và lịch ôn thật.
6. Teacher classroom: lớp, học viên, giao bài, deadline, báo cáo.

### P2 — sau khi lõi ổn định

1. E2E test bằng Playwright và kiểm tra accessibility tự động.
2. Offline/PWA nâng cao và đồng bộ khi có mạng lại.
3. Observability, CDN/cache cho catalog và kiểm thử tải.
4. Native app chỉ khi web responsive/PWA đã được người dùng xác nhận.

## Về mục tiêu 10 triệu request

Không thể bảo đảm bằng UI hoặc Netlify deploy đơn lẻ. Khả năng chịu tải phải được thiết kế và đo ở backend: API stateless, cache/CDN, database index/replica, queue cho tác vụ nặng, rate limit, monitoring và load test. Với giai đoạn hiện tại, mục tiêu đúng là làm pilot ổn định, đo hành vi người dùng, rồi mới chốt kiến trúc tải lớn dựa trên request thực tế.
