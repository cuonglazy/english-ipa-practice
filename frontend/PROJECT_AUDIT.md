# EVOLVE — Trạng thái kỹ thuật

## Kiến trúc hiện tại

- Framework: Next.js App Router.
- UI: React, TypeScript và Tailwind CSS.
- Runtime local: Next.js CLI.
- Hosting mục tiêu: Netlify Next.js runtime/OpenNext.
- Dữ liệu tạm: JSON, `localStorage` và `sessionStorage`.
- Backend dự kiến: Java Spring Boot.

Vinext, Vite runtime trực tiếp, Wrangler, Cloudflare Worker, D1 và OpenAI Sites đã được loại khỏi frontend vì không thuộc luồng triển khai Netlify.

## Trạng thái kiểm tra

- TypeScript: đạt.
- ESLint: đạt.
- Next.js production build: đạt.
- Artifact tests: đạt.
- Local `npm run dev`: khởi động thành công.

## Giới hạn có chủ đích

- Authentication hiện chỉ là demo trong trình duyệt.
- Dữ liệu không đồng bộ giữa thiết bị.
- Quiz chia sẻ mang dữ liệu trong URL.
- Speech API phụ thuộc trình duyệt.
- Chưa có authorization, rate limiting hoặc chống gian lận từ server.

## Bước backend tiếp theo

1. Xác định API contract và tạo `lib/api-client.ts`.
2. Spring Boot xử lý authentication, profile, quiz và submission.
3. PostgreSQL lưu dữ liệu bền vững.
4. Redis dùng cho cache, leaderboard và rate limiting khi cần.
5. Object storage/CDN lưu audio và media.
