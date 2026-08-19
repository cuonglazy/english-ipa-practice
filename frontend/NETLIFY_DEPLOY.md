# Triển khai EVOLVE lên Netlify

## 1. Kiểm tra local

Mở PowerShell tại thư mục `EVOLVE/frontend` và chạy:

```powershell
npm install
npm test
npm run dev
```

Mở `http://localhost:3000`. Chỉ tiếp tục deploy khi `npm test` hoàn tất không có lỗi.

## 2. Đưa source lên GitHub

Từ thư mục repository `EVOLVE`:

```powershell
git status
git add -A
git diff --cached --stat
git commit -m "Migrate frontend to Next.js and prepare Netlify deployment"
git push -u origin HEAD
```

`git push -u origin HEAD` giữ nguyên nhánh hiện tại (`master` hoặc `main`), vì vậy không làm lệch nhánh Netlify đang theo dõi. Trước khi commit, kiểm tra danh sách xóa của frontend cũ và `backend-ipa` là đúng chủ ý.

Trước khi commit, xác nhận `node_modules`, `.next` và `.netlify` không xuất hiện trong `git status`.

## 3. Kết nối Netlify

1. Đăng nhập Netlify.
2. Chọn **Add new project** → **Import an existing project**.
3. Chọn GitHub và repository EVOLVE.
4. Chọn đúng branch vừa push và đang được Netlify theo dõi (`master` hoặc `main`).
5. Netlify có thể tự nhận diện Next.js. Nếu cần nhập thủ công, dùng:

| Thiết lập | Giá trị |
| --- | --- |
| Base directory | `frontend` |
| Build command | `npm run build` |
| Publish directory | `out` |
| Node version | `22` |

6. Chọn **Deploy**.

Repository đã có `netlify.toml`, nên các giá trị trên thông thường được đọc tự động. Frontend hiện xuất static site vào `frontend/out`; không đặt Publish directory thành `.next` trong Netlify UI.

## 4. Cấu hình Firebase trước khi kiểm tra Quiz

1. Bật **Authentication → Anonymous** trong Firebase Console.
2. Publish file `firestore.rules` theo hướng dẫn trong `FIREBASE_QUIZ_SETUP.md`.
3. Thêm toàn bộ biến `NEXT_PUBLIC_FIREBASE_*` từ `.env.example` vào Netlify Environment variables.
4. Trigger deploy mới sau khi thay đổi biến môi trường.

## 5. Kiểm tra sau deploy

Mở lần lượt:

- `/`
- `/practice`
- `/ipa`
- `/login`
- `/register`
- `/quiz`
- `/quiz/play`
- `/analytics`
- `/settings`

Kiểm tra thêm:

- Logo EVOLVE xuất hiện trên tab trình duyệt.
- Refresh trực tiếp tại một route con không trả 404.
- Login và logout demo hoạt động.
- Tạo quiz và mở Quiz Player hoạt động.
- Tạo phòng trên laptop, nhập mã từ điện thoại và xác nhận hai thiết bị nhìn thấy cùng trạng thái.
- Giao diện mobile không tràn ngang.

## 6. Các lưu ý hiện tại

- Tài khoản, cài đặt và tiến độ học vẫn dùng `localStorage`; phòng Quiz dùng Firebase để đồng bộ giữa thiết bị.
- Không đưa API key hoặc mật khẩu thật vào biến `NEXT_PUBLIC_*`.
- Khi thêm backend Java, cấu hình URL API bằng environment variable trên Netlify.
- Không cài thủ công phiên bản cũ của `@netlify/plugin-nextjs`; Netlify tự áp dụng OpenNext adapter phù hợp cho Next.js hiện đại.

## 7. Khi deploy thất bại

Kiểm tra build log trên Netlify theo thứ tự:

1. Base directory có đúng là `frontend` không.
2. Netlify có dùng Node 22 không.
3. `npm install` có đọc đúng `package-lock.json` không.
4. Build command có đúng là `npm run build` không.
5. Chạy lại `npm test` trên máy và xử lý lỗi trước khi redeploy.
