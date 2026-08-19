# EVOLVE — Change Request

## Mục tiêu

EVOLVE là website học tiếng Anh đủ Listening, Speaking, Reading và Writing, đồng thời cho phép giáo viên tạo và chia sẻ quiz. Frontend cần hoạt động tốt trên laptop, điện thoại và có thể triển khai ổn định trên Netlify.

## Kiến trúc đã thống nhất

- Frontend: Next.js App Router, React, TypeScript, Tailwind CSS.
- Local runtime: `next dev`.
- Production build: `next build`.
- Hosting: Netlify Next.js runtime/OpenNext.
- Mock data: JSON, `localStorage`, `sessionStorage`.
- Backend tương lai: Java Spring Boot.

Không tiếp tục phát triển phiên bản HTML/CSS/JS cũ. Không trộn thêm Vinext, Cloudflare Worker, OpenAI Sites hoặc Vite thuần vào luồng Next.js/Netlify hiện tại.

## Cấu trúc thư mục

```text
EVOLVE/
├── backend/
├── frontend/
│   ├── app/
│   ├── components/
│   ├── data/
│   ├── lib/
│   ├── public/
│   ├── tests/
│   ├── README.md
│   ├── NETLIFY_DEPLOY.md
│   ├── package.json
│   ├── next.config.ts
│   └── tsconfig.json
├── .gitignore
├── CHANGE_REQUEST.md
└── netlify.toml
```

## Luồng người dùng

### Khách

1. Mở Dashboard và xem chương trình học.
2. Học thử các kỹ năng mà không cần tài khoản.
3. Tạo biệt danh để tham gia quiz.
4. Đăng ký khi muốn lưu tiến độ.

### Học viên

1. Đăng nhập.
2. Chọn kỹ năng hoặc tiếp tục bài đang học.
3. Hoàn thành hoạt động, nhận XP và lưu câu sai.
4. Ôn tập và xem Analytics.
5. Tham gia quiz và xem bảng xếp hạng.

### Giáo viên

1. Đăng nhập.
2. Mở Quiz Studio.
3. Tạo, xem trước và xuất bản quiz.
4. Chia sẻ liên kết cho học sinh.
5. Xem kết quả khi backend được triển khai.

## Phần cần giữ nguyên

- Nhận diện dark/indigo của EVOLVE.
- `public/Evolve-logo.png` là logo và favicon chính.
- Các route và component UI hiện có.
- Dữ liệu học tập JSON.
- Ranh giới mock data trong `lib/storage.ts`.
- Login, logout, quiz và tiến độ demo bằng browser storage.

## Trạng thái hiện tại

- [x] Dashboard.
- [x] Practice Lab bốn kỹ năng.
- [x] Grammar Hub.
- [x] IPA Lab.
- [x] Login, register và logout demo.
- [x] Quiz Studio và Quiz Player demo.
- [x] Review, Analytics, Settings và Leaderboard.
- [x] Responsive desktop/mobile.
- [x] TypeScript, ESLint, build và artifact test.
- [x] Cấu hình Netlify.
- [ ] Backend authentication thật.
- [ ] Database và đồng bộ nhiều thiết bị.
- [ ] Chấm Speaking/Writing phía server.
- [ ] Analytics và kết quả lớp học phía server.

## Ưu tiên tiếp theo

### P0

- Kiểm tra toàn bộ UI bằng trình duyệt trên mobile và desktop.
- Deploy Netlify và kiểm tra tất cả route trực tiếp.
- Không commit secret, `node_modules`, `.next` hoặc `.netlify`.

### P1

- Thiết kế API contract với Spring Boot.
- Thay `lib/storage.ts` bằng repository/API client nhưng giữ interface hiện tại.
- Tạo authentication, refresh token và phân quyền learner/teacher.
- Lưu quiz, attempt và progress vào PostgreSQL.

### P2

- Thêm audio/media qua object storage và CDN.
- Thêm Redis cho cache, leaderboard và rate limiting khi tải thực tế yêu cầu.
- Thêm end-to-end tests và accessibility tests.

## Tiêu chí an toàn khi chỉnh sửa

- Chạy `npm run check` sau khi sửa TypeScript hoặc UI.
- Chạy `npm test` trước khi push.
- Không chạy `vite` trực tiếp; luôn dùng scripts trong `package.json`.
- Không tạo lại Worker/D1 nếu mục tiêu deploy vẫn là Netlify.
- Không để hai AI cùng sửa một file trong cùng thời điểm.
