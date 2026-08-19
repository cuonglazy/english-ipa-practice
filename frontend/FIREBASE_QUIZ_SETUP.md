# Thiết lập Quiz đa thiết bị bằng Firebase

Frontend dùng Firebase Authentication ẩn danh và Firestore của project `english-ipa-practice`.

## Bật Authentication ẩn danh

1. Mở Firebase Console và chọn project.
2. Vào **Build → Authentication → Sign-in method**.
3. Bật provider **Anonymous**.
4. Không cần học viên tạo tài khoản Firebase; mỗi trình duyệt tự nhận một UID riêng.

Nếu chưa bật Anonymous Auth, ứng dụng sẽ báo không kết nối được Firebase và không thể tạo hoặc tham gia phòng.

## Áp dụng Firestore Rules

1. Vào **Build → Firestore Database → Rules**.
2. Sao chép nội dung [firestore.rules](./firestore.rules) vào editor.
3. Bấm **Publish**.

Rules hiện tại yêu cầu mọi thiết bị đăng nhập ẩn danh, chỉ UID chủ phòng được bắt đầu/kết thúc/xóa phòng và mỗi người chơi chỉ được cập nhật document mang UID của chính mình. Rules không còn ngày tự hết hạn.

> Nếu project từng chạy cấu trúc pilot cũ, hãy xóa các document cũ trong collection `quizRooms` trước khi publish rules mới. Document cũ không có `hostUid` và có thể không quản lý được bằng cấu trúc mới.

## Cấu trúc dữ liệu

```text
quizRooms/{ROOM_CODE}
  room, quiz, hostUid, updatedAt
  participants/{FIREBASE_UID}
    nickname, status, currentQuestion, score, ...
```

- Trạng thái phòng chỉ do chủ phòng cập nhật.
- Người chơi nằm ở subcollection riêng, tránh ghi đè toàn bộ phòng khi nhiều thiết bị trả lời cùng lúc.
- UID của Firebase thay cho nickname khi xác định lượt chơi; nickname trùng sẽ bị từ chối.
- Danh sách phòng được giới hạn 30 phòng gần nhất và làm mới mỗi 30 giây. Trang khám phá không đọc subcollection người chơi; chỉ màn hình phòng và leaderboard mới tải danh sách này.

## Deploy rules bằng CLI

```bash
npm install -g firebase-tools
firebase login
firebase deploy --only firestore:rules
```

Hai file `firebase.json` và `.firebaserc` đã trỏ đến đúng rules/project.

## Biến môi trường Netlify

Khai báo các biến `NEXT_PUBLIC_FIREBASE_*` theo `.env.example` trong **Netlify → Site configuration → Environment variables**, sau đó trigger deploy mới.

Firebase Web API key là thông tin client, không thay thế cho Firestore Rules. Không đưa server secret hoặc service-account key vào biến có tiền tố `NEXT_PUBLIC_`.

## Giới hạn khi chưa có backend

Đây là mức bảo vệ phù hợp cho frontend pilot. Đáp án vẫn phải được tải xuống trình duyệt để chấm và review, vì vậy người thành thạo DevTools vẫn có thể xem dữ liệu đề. Quiz có thưởng, thi chính thức, chống gian lận và mật khẩu phòng thực sự an toàn vẫn cần backend hoặc Cloud Functions đáng tin cậy.
