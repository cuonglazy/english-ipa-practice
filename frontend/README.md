# EVOLVE English Learning

EVOLVE là ứng dụng học tiếng Anh responsive được xây dựng bằng Next.js App Router, React, TypeScript và Tailwind CSS. Nội dung học dùng JSON, tài khoản/tiến độ demo dùng `localStorage`, còn phòng Quiz đa thiết bị dùng Firebase Anonymous Auth và Firestore. Backend Java sẽ được kết nối qua một API client ở giai đoạn sau.

## Yêu cầu

- Node.js 22 trở lên.
- npm đi kèm Node.js.

## Chạy local

Từ thư mục `EVOLVE/frontend`:

```bash
npm install
npm run dev
```

Mở `http://localhost:3000`.

Các lệnh hữu ích:

```bash
npm run typecheck  # Kiểm tra TypeScript
npm run lint       # Kiểm tra ESLint
npm run build      # Build production
npm run start      # Chạy bản production sau build
npm test           # Chạy toàn bộ kiểm tra
```

## Tài khoản demo

| Vai trò | Email | Mật khẩu |
| --- | --- | --- |
| Học viên | `student@evolve.local` | `demo123` |
| Giáo viên | `teacher@evolve.local` | `demo123` |

Tài khoản demo chỉ được lưu trong trình duyệt và không an toàn cho production.

## Cấu trúc chính

```text
frontend/
├── app/          # Routes, metadata, manifest và global CSS
├── components/   # Component UI và luồng tương tác
├── data/         # Dữ liệu học tập JSON
├── lib/          # Catalog, lưu trữ mock và kết nối Firebase Quiz
├── public/       # Logo và tài nguyên public
├── tests/        # Kiểm tra production artifact
├── package.json
├── next.config.ts
└── tsconfig.json
```

## Quy tắc kiến trúc

- Next.js là framework và runtime chính. Không chạy Vite trực tiếp.
- Không thêm lại Vinext, Wrangler hoặc Cloudflare Worker trừ khi dự án chủ động chuyển nền tảng khỏi Netlify.
- `lib/storage.ts` là ranh giới dữ liệu mock. Khi có backend, thay implementation này bằng API client thay vì viết lại component.
- Tài nguyên được sử dụng ở URL `/...` phải nằm trong `public/`.
- Không commit `node_modules`, `.next`, `.netlify` hoặc file môi trường.

## Triển khai

Xem [NETLIFY_DEPLOY.md](./NETLIFY_DEPLOY.md) để triển khai bằng GitHub và Netlify.

## Tài liệu dành cho người mới

- [ARCHITECTURE_GUIDE.md](./ARCHITECTURE_GUIDE.md): cách Next hoạt động, luồng dữ liệu và kế hoạch nối Java backend.
- [LOCAL_PILOT_CHECKLIST.md](./LOCAL_PILOT_CHECKLIST.md): mức sẵn sàng hiện tại và checklist trước khi cho học viên thử.
- [QUIZ_ROOM_GUIDE.md](./QUIZ_ROOM_GUIDE.md): cách kiểm thử host/player và ánh xạ phòng live sang Java backend.
- [FIREBASE_QUIZ_SETUP.md](./FIREBASE_QUIZ_SETUP.md): bật Firestore Rules và kiểm thử phòng quiz trên nhiều thiết bị.
