# Hướng dẫn kiểm thử phòng Quiz local

## Luồng giáo viên

1. Đăng nhập tại `/login` và mở `/quiz`.
2. Tự nhập tên quiz và lớp; chọn kỹ năng, chủ đề hoặc Random, kiểu A/B/C/D hoặc tự nhập, số câu và thời gian.
3. Có thể đặt mật khẩu phòng.
4. Bấm **Tạo bản nháp**, xem đáp án rồi bấm **Mở phòng chờ**.
5. Chia sẻ mã `EV-xxxxx` hoặc link phòng.
6. Khi danh sách học viên đã sẵn sàng, bấm **Bắt đầu đồng thời**.
7. Theo dõi câu hiện tại, nội dung đang trả lời, trạng thái đúng/sai, tổng đúng/sai và điểm.
8. Bấm **Kết thúc phòng** khi cần; mở **Xếp hạng** để xem kết quả đã nộp.

## Luồng học viên/khách

1. Mở `/quiz`, nhập mã phòng.
2. Mã sai bị chặn ngay. Mã đúng mới chuyển sang bước mật khẩu nếu phòng có khóa.
3. Nhập biệt danh, vào phòng chờ và đợi host bắt đầu.
4. Làm ABCD hoặc tự nhập. Đồng hồ lấy từ thời điểm start chung của phòng.
5. Sau khi nộp, xem điểm, số đúng/sai, từng câu trả lời, đáp án đúng và bảng xếp hạng.

## Cách thử hai thiết bị

Áp dụng Firestore Rules theo `FIREBASE_QUIZ_SETUP.md`. Mở website trên laptop để tạo phòng, sau đó dùng điện thoại hoặc trình duyệt khác mở cùng website và nhập mã. Hai thiết bị không cần chung mạng Wi-Fi vì dữ liệu đi qua Firebase.

Nếu mã sai, người chơi dừng ở màn hình nhập mã. Nếu mã đúng, Firestore trả về đúng phòng và frontend mới cho nhập mật khẩu/biệt danh.

## Ánh xạ sang backend

- `QuizDraft` → bảng `quizzes` và `quiz_questions`.
- `QuizRoom` hiện → document `quizRooms/{ROOM_CODE}` trên Firestore; sau này có thể chuyển sang bảng/cache `quiz_rooms`.
- `QuizParticipant` → `quiz_room_participants`.
- `QuizAttempt` và `QuizAnswerReview` → `quiz_attempts` và `quiz_answers`.
- Các hàm room trong `lib/firebaseQuizRooms.ts` → REST command/query và WebSocket subscription.
