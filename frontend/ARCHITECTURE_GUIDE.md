# Ghi chú kiến trúc và luồng code EVOLVE

Tài liệu này mô tả đúng phiên bản frontend hiện tại. Dự án đang dùng **Next.js App Router**, không chạy đồng thời Next.js và Vite. Lệnh `next dev` tự lo dev server, bundling và hot reload; vì vậy không cần `vite.config.ts` hay `index.html` ở gốc frontend.

## 1. Bức tranh tổng thể

```text
Người dùng mở URL
        ↓
app/**/page.tsx                 định nghĩa route
        ↓
components/*.tsx               hiển thị UI và xử lý tương tác
        ↓
lib/catalog.ts                 chọn và tải nội dung học từ data/*.json
lib/storage.ts                 giả lập tài khoản và dữ liệu học cá nhân
lib/firebaseQuizRooms.ts       đồng bộ phòng quiz đa thiết bị qua Firestore
        ↓
data/*.json / localStorage     nguồn dữ liệu local hiện tại
```

Ví dụ khi mở `/practice?skill=listening`:

1. Next ánh xạ URL tới `app/practice/page.tsx`.
2. Page render `PracticeLab`.
3. `PracticeLab` đọc kỹ năng từ query string.
4. `topicsForSkill()` và `loadCatalog()` trong `lib/catalog.ts` tải đúng JSON.
5. Người học trả lời; component so sánh bằng `normalizeAnswer()`.
6. Nếu đã đăng nhập local, `addPracticeResult()` lưu kết quả vào `localStorage`.
7. Dashboard, Ôn tập và Tiến độ đọc lại cùng dữ liệu đó.

## 2. Các thư mục cần hiểu

| Nơi | Trách nhiệm | Khi nào nên sửa |
| --- | --- | --- |
| `app/` | Route, layout toàn app, metadata, manifest, CSS toàn cục | Thêm URL mới hoặc cấu hình khung trang |
| `components/` | UI và hành vi của từng tính năng | Đổi giao diện hoặc logic tương tác |
| `data/` | Kho nội dung học JSON giả | Thêm từ vựng, câu, chủ đề |
| `lib/catalog.ts` | Kiểu dữ liệu và cách tải catalog | Đổi cấu trúc bài học/chủ đề |
| `lib/storage.ts` | Toàn bộ lớp dữ liệu giả phía trình duyệt | Sau này thay bằng lời gọi Java API |
| `public/` | Logo và file truy cập trực tiếp từ URL | Ảnh, font local, robots, tài nguyên tĩnh |
| `tests/` | Kiểm tra artifact sau production build | Thêm smoke test hoặc test luồng quan trọng |

Alias `@/` trong import nghĩa là thư mục `frontend/`. Ví dụ `@/lib/storage` chính là `frontend/lib/storage.ts`; cấu hình nằm trong `tsconfig.json`.

## 3. Server Component và Client Component

File trong `app/` mặc định là Server Component. Component nào cần `window`, `localStorage`, state, event click hoặc microphone phải có `"use client"` ở dòng đầu.

Hiện tại phần lớn tính năng tương tác là Client Component vì dữ liệu giả nằm trong trình duyệt. Khi có backend, không nên biến mọi thứ thành Client Component. Page có thể lấy nội dung công khai ở server, còn phần làm bài mới chạy client.

## 4. Những file cấu hình đang làm gì

- `package.json`: phiên bản thư viện và các lệnh chạy dự án.
- `next.config.ts`: cấu hình Next; hiện để tối giản vì chưa cần tùy chỉnh.
- `tsconfig.json`: bật TypeScript strict, hỗ trợ JSX và alias `@/*`.
- `postcss.config.mjs`: nối Tailwind CSS 4 vào quá trình build CSS.
- `eslint.config.mjs`: luật kiểm tra lỗi và quy ước code Next/React.
- `netlify.toml`: bảo Netlify chạy từ `frontend`, dùng `npm run build` và publish static export trong `out`.
- `app/layout.tsx`: layout gốc, font Plus Jakarta Sans self-hosted, metadata và favicon/logo.
- `app/globals.css`: token màu, typography, layout desktop/mobile và style component.

## 5. Luồng tài khoản local và Quiz Firebase

`lib/storage.ts` là một mock repository:

- Tài khoản và mật khẩu demo nằm trong `localStorage`.
- Session là một user ID trong `localStorage`.
- Biệt danh khách dùng `sessionStorage`, nên mất khi đóng phiên trình duyệt.
- Bản nháp quiz của người tạo vẫn được giữ trong `localStorage`.
- Khi mở phòng, đề và trạng thái được ghi tại `quizRooms/{ROOM_CODE}`; mỗi người tham gia nằm trong `participants/{FIREBASE_UID}` riêng.
- Firebase Anonymous Auth cấp UID ổn định cho từng trình duyệt mà không bắt học viên tạo tài khoản EVOLVE.
- Host và player trên các thiết bị khác nhau nhận cập nhật bằng `onSnapshot`.
- Link chia sẻ chỉ mang mã phòng; thiết bị nhận tìm document `quizRooms/{ROOM_CODE}`.
- Firestore Rules chỉ cho UID chủ phòng điều khiển phòng và mỗi người chơi cập nhật lượt chơi của mình.
- Mật khẩu và đáp án vẫn phải xử lý phía client nên chưa phải cơ chế chống gian lận production.

Đây là cấu trúc phù hợp cho pilot đa thiết bị. Không dùng nó cho kỳ thi chính thức hoặc dữ liệu nhạy cảm trước khi có lớp chấm điểm đáng tin cậy ở backend/Cloud Functions.

## 6. Cách nối Java backend sau này

Giữ component càng ít biết về HTTP càng tốt. Tạo lớp API mới, ví dụ:

```text
lib/api/http.ts            cấu hình base URL, token, xử lý lỗi
lib/api/auth.ts            login/register/logout/me
lib/api/catalog.ts         chủ đề và bài học
lib/api/practice.ts        gửi kết quả, lấy tiến độ và ôn tập
lib/api/quizzes.ts         CRUD quiz, publish, submit
```

Các endpoint Spring Boot nên bắt đầu từ:

| Method | Endpoint | Dùng cho |
| --- | --- | --- |
| `POST` | `/api/auth/register` | Tạo tài khoản |
| `POST` | `/api/auth/login` | Đăng nhập và nhận session/token |
| `GET` | `/api/me` | Lấy người dùng hiện tại |
| `GET` | `/api/catalog/topics?skill=...` | Danh sách chủ đề |
| `GET` | `/api/catalog/items?skill=...&topic=...` | Nội dung học |
| `POST` | `/api/practice-results` | Lưu một lần trả lời |
| `GET` | `/api/progress/me` | Dashboard và analytics |
| `GET` | `/api/reviews/me` | Danh sách cần ôn |
| `POST/GET` | `/api/quizzes` | Tạo và liệt kê quiz |
| `POST` | `/api/quizzes/{id}/publish` | Công bố quiz |
| `GET` | `/api/quizzes/{code}` | Học viên mở quiz |
| `POST` | `/api/quizzes/{id}/attempts` | Nộp bài |
| `GET` | `/api/quizzes/{id}/leaderboard` | Bảng xếp hạng |

Phòng thi live cần thêm WebSocket, ví dụ `/ws/quiz-rooms/{code}`. Các event tối thiểu là `PLAYER_JOINED`, `ROOM_STARTED`, `ANSWER_CHANGED`, `ANSWER_SUBMITTED`, `PLAYER_FINISHED` và `ROOM_FINISHED`. REST giữ dữ liệu bền vững; WebSocket chỉ phát thay đổi tức thời.

Thứ tự chuyển đổi an toàn:

1. Giữ nguyên các TypeScript interface đang dùng.
2. Tạo API client trả về cùng hình dạng dữ liệu.
3. Chuyển auth trước, rồi practice results, quiz, cuối cùng catalog.
4. Xóa mật khẩu và dữ liệu nhạy cảm khỏi browser storage.
5. Chỉ sau khi từng luồng API chạy ổn mới bỏ fallback JSON local.

## 7. Quy trình làm việc hằng ngày

```bash
npm run dev        # code và xem thay đổi tại localhost:3000
npm run check      # TypeScript + ESLint trước khi commit
npm test           # kiểm tra đầy đủ, gồm production build
npm run start      # chạy lại bản production sau npm run build
```

Khi gặp lỗi 404, kiểm tra URL có tương ứng một `app/.../page.tsx` hay không. Khi lỗi chỉ xảy ra sau refresh trên hosting, kiểm tra Netlify có nhận diện Next/OpenNext và base directory là `EVOLVE/frontend` hay chưa.

## 8. Nguyên tắc giúp dự án không lan man

- Component lo UI; `lib` lo dữ liệu và luật dùng chung.
- Không gọi `localStorage` rải rác ở component mới; đi qua một repository/API client.
- Không thêm Vite vào frontend Next hiện tại.
- Không đưa secret hoặc database password vào biến bắt đầu bằng `NEXT_PUBLIC_`.
- Một tính năng chỉ được coi là xong khi có trạng thái loading, empty, error và mobile.
- Trước mỗi commit chạy `npm run check`; trước deploy chạy `npm test`.
