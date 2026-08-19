# EVOLVE — Change Request

## 1. Mục tiêu dự án

EVOLVE là nền tảng học tiếng Anh có thể sử dụng trên trình duyệt máy tính và điện thoại. Sản phẩm hướng tới hai nhóm người dùng:

- Học viên học đầy đủ bốn kỹ năng Listening, Speaking, Reading và Writing.
- Giáo viên tạo quiz, chia sẻ cho học sinh và theo dõi kết quả.

Giai đoạn hiện tại ưu tiên hoàn thiện frontend, trải nghiệm người dùng và kiến trúc giao diện. Dữ liệu có thể tiếp tục sử dụng JSON, `localStorage` và Firebase demo. Backend Java/Spring Boot sẽ được thiết kế sau khi luồng frontend ổn định.

## 2. Những thay đổi đã thực hiện

### Cấu trúc dự án

- Chuyển các trang giao diện từ `frontend/Evolve/` sang `frontend/pages/`.
- Chuyển sidebar dùng chung sang `frontend/components/sidebar.html`.
- Giữ CSS, JavaScript, dữ liệu và hình ảnh trong các thư mục riêng ở cấp `frontend`.
- Giữ `frontend/index.html` làm entry point khi triển khai Netlify và chuyển hướng tới `pages/home.html`.
- Đổi tên trang `teacher.html` thành `teacher-studio.html` để thể hiện đúng chức năng.
- Xóa thư mục `frontend/Evolve/` sau khi toàn bộ file đã được di chuyển và thư mục không còn dữ liệu.

### Giao diện và chức năng

- Thiết kế lại trang Home theo phong cách tối, sử dụng màu indigo/cyan gần với giao diện EVOLVE ban đầu.
- Tạo Skill Lab và lộ trình cho bốn kỹ năng.
- Tạo trang riêng cho Listening, Speaking, Reading và Writing.
- Listening có phát giọng đọc và câu hỏi trắc nghiệm demo.
- Speaking có nghe câu mẫu và thử nghiệm ghi âm bằng microphone.
- Reading có đoạn đọc và câu hỏi đọc hiểu demo.
- Writing có đề bài, vùng nhập nội dung và phản hồi cơ bản.
- Tạo Teacher Studio lưu quiz demo bằng `localStorage`.
- Thêm sidebar desktop và thanh điều hướng mobile dùng chung.
- Sửa đường dẫn CSS, JavaScript, Firebase, hình ảnh và JSON của IPA Practice.
- Xóa hai file rỗng, không được sử dụng là `speech.js` và `storage.js`.

## 3. Cấu trúc thư mục mong muốn

```text
EVOLVE/
├── CHANGE_REQUEST.md
├── netlify.toml
├── frontend/
│   ├── index.html
│   ├── pages/
│   │   ├── home.html
│   │   ├── login.html                 # Chưa tạo
│   │   ├── register.html              # Chưa tạo
│   │   ├── profile.html               # Chưa tạo
│   │   ├── skills.html
│   │   ├── listening.html
│   │   ├── speaking.html
│   │   ├── reading.html
│   │   ├── writing.html
│   │   ├── ipa-practice.html
│   │   ├── teacher-studio.html
│   │   ├── quiz-player.html           # Chưa tạo
│   │   ├── review.html                # Chưa tạo
│   │   ├── analytics.html             # Chưa tạo
│   │   └── settings.html              # Chưa tạo
│   ├── components/
│   │   ├── sidebar.html
│   │   ├── header.html                # Có thể bổ sung
│   │   ├── mobile-nav.html            # Có thể tách từ sidebar
│   │   └── modal.html                 # Chỉ tạo nếu có modal dùng chung
│   ├── css/
│   │   ├── style.css                  # Giao diện IPA hiện tại
│   │   ├── evolve-ui.css              # Giao diện Teacher Studio
│   │   ├── lesson.css                 # Giao diện bốn kỹ năng
│   │   └── shared.css                 # Nên bổ sung cho token/component chung
│   ├── js/
│   │   ├── app.js                     # Logic IPA cũ, cần tách dần
│   │   ├── layout.js
│   │   ├── firebase-config.js
│   │   ├── evolve-ui.js
│   │   ├── skill-page.js
│   │   ├── teacher-studio.js
│   │   ├── auth.js                    # Chưa tạo
│   │   └── api-client.js              # Tạo khi có backend
│   ├── data/
│   │   ├── vocabulary/
│   │   └── sentences/
│   └── images/
│       └── Evolve-logo.png
└── backend-ipa/
    └── ...
```

Không tạo thêm thư mục lồng nhau nếu chưa có nhu cầu thực tế. Với frontend HTML/CSS/JS thuần, cấu trúc phẳng ở trên giúp đường dẫn dễ hiểu và giảm lỗi khi chạy bằng Live Server hoặc Netlify.

## 4. Luồng người dùng mong muốn

### Luồng khách chưa đăng nhập

1. Người dùng mở website.
2. Website hiển thị Home hoặc landing page giới thiệu ngắn.
3. Người dùng có thể xem chương trình học nhưng phải đăng nhập để lưu tiến độ.
4. Người dùng chọn đăng nhập hoặc đăng ký.

### Luồng học viên

1. Đăng nhập.
2. Vào Home và xem mục tiêu hôm nay, streak, XP, độ chính xác và bài đang học.
3. Chọn một kỹ năng hoặc tiếp tục bài gần nhất.
4. Chọn unit và lesson.
5. Làm nhiều hoạt động trong lesson.
6. Xem kết quả, lỗi sai và gợi ý cải thiện.
7. Hoàn thành lesson và cập nhật tiến độ.
8. Ôn tập lại nội dung yếu bằng spaced repetition.
9. Xem analytics theo ngày, tuần, kỹ năng và trình độ CEFR.
10. Đăng xuất từ khu vực tài khoản.

### Luồng giáo viên

1. Đăng nhập bằng tài khoản có vai trò giáo viên.
2. Mở Teacher Studio.
3. Tạo quiz mới hoặc chỉnh sửa quiz đã lưu.
4. Thêm nhiều dạng câu hỏi: trắc nghiệm, điền từ, nghe, đọc, nói và viết.
5. Xem trước quiz trước khi xuất bản.
6. Tạo mã hoặc đường dẫn chia sẻ cho học sinh.
7. Học sinh mở Quiz Player và làm bài.
8. Giáo viên xem số người tham gia, điểm, câu sai phổ biến và kết quả từng học sinh.

### Luồng dữ liệu tạm thời

- Hồ sơ demo, quiz và tiến độ có thể lưu trong `localStorage`.
- Nội dung từ vựng và câu mẫu tiếp tục đọc từ JSON.
- Firebase hiện chỉ nên được xem là giải pháp demo.
- UI không được phụ thuộc trực tiếp vào cấu trúc Firestore để sau này dễ thay bằng Spring Boot API.

## 5. Phần cần giữ nguyên

- Bảng màu tối và phong cách nhận diện hiện có của EVOLVE.
- Logo `Evolve-logo.png`.
- Dữ liệu JSON từ vựng và câu hiện tại.
- Chức năng luyện IPA đang chạy trong `pages/ipa-practice.html`.
- Các key `localStorage` hiện có của IPA nếu chưa có kế hoạch migration.
- Firebase config và các chức năng Firebase đang hoạt động, cho đến khi backend thay thế hoàn chỉnh.
- Các trang bốn kỹ năng và cấu trúc dữ liệu dùng chung trong `skill-page.js`.
- Cách dùng component sidebar thông qua `layout.js`.
- `frontend/index.html` làm entry point triển khai.

Không viết lại toàn bộ IPA Practice chỉ để đồng bộ UI. Nếu cần cải tổ, phải tách từng module và kiểm tra sau mỗi bước.

## 6. Phần đang lỗi hoặc chưa hài lòng

### Lỗi hoặc rủi ro hiện tại

- Teacher Studio có lỗi hoặc chưa đồng bộ UI với Home và Skill Lab.
- Chưa có Login, Register, Logout và quản lý phiên đăng nhập.
- `app.js` quá lớn, đang chứa nhiều trách nhiệm như luyện tập, quiz, leaderboard, phòng thi, presence và thống kê.
- IPA Practice vẫn có một số nội dung tiếng Việt có khả năng bị lỗi encoding.
- Một số trang sử dụng Tailwind CDN, trong khi Teacher Studio và lesson page dùng CSS riêng; hệ thống UI chưa hoàn toàn thống nhất.
- Sidebar hiện chứa cả desktop sidebar và mobile navigation trong cùng một file.
- Bốn trang kỹ năng mới chỉ có một hoạt động demo, chưa phải lesson hoàn chỉnh.
- Speaking chỉ ghi âm demo, chưa phát lại hoặc chấm phát âm.
- Writing mới phản hồi theo số từ, chưa có rubric hoặc AI feedback.
- Teacher Studio mới tạo được một câu hỏi mẫu, chưa hỗ trợ nhiều câu hỏi và chỉnh sửa.
- Chưa có Quiz Player cho học sinh.
- Chưa có trạng thái loading, empty, error thống nhất.
- Chưa có kiểm thử UI tự động.

### Điểm chưa hài lòng về giao diện

- Teacher Studio cần được thiết kế lại để đẹp và đồng bộ với giao diện cũ.
- Các form cần hierarchy, spacing, validation và trạng thái lỗi rõ ràng hơn.
- Cần giảm sự khác biệt giữa UI IPA và UI của các trang mới.
- Cần kiểm tra kỹ trên màn hình nhỏ và thiết bị cảm ứng.
- Hình ảnh minh họa còn ít nên giao diện có thể cảm giác khô.

## 7. Danh sách công việc theo mức ưu tiên

### P0 — Bắt buộc trước khi mở rộng tính năng

- [ ] Sửa và thiết kế lại UI Teacher Studio.
- [ ] Tạo Login, Register và Logout demo bằng `localStorage`.
- [ ] Tạo `auth.js` và route guard cho trang giáo viên/trang cá nhân.
- [ ] Chuẩn hóa UTF-8 cho toàn bộ HTML, CSS, JavaScript và JSON.
- [ ] Kiểm tra toàn bộ đường dẫn sau mỗi lần GPT web thay đổi file.
- [ ] Thống nhất token màu, typography, spacing, button, input và card.
- [ ] Đảm bảo Home, Skills, Teacher Studio và bốn trang kỹ năng responsive.

### P1 — Hoàn thiện luồng sản phẩm cốt lõi

- [ ] Cho phép Teacher Studio thêm, sửa, xóa và sắp xếp nhiều câu hỏi.
- [ ] Hỗ trợ nhiều dạng câu hỏi.
- [ ] Tạo Quiz Preview và Quiz Player.
- [ ] Thêm trang kết quả quiz.
- [ ] Biến mỗi lesson thành chuỗi nhiều hoạt động.
- [ ] Lưu tiến độ học tập theo skill, unit và lesson.
- [ ] Tạo Review và spaced repetition.
- [ ] Tạo Profile và Analytics.

### P2 — Tối ưu kiến trúc frontend

- [ ] Tách `app.js` thành các module nhỏ theo chức năng.
- [ ] Tạo lớp repository/service để UI không gọi trực tiếp Firebase.
- [ ] Tách dữ liệu mock khỏi DOM logic.
- [ ] Tạo component header, dialog, toast, empty state và loading state dùng chung.
- [ ] Thiết lập formatter, linter và script kiểm tra đường dẫn.
- [ ] Thay Tailwind CDN bằng quy trình build nếu tiếp tục sử dụng Tailwind lâu dài.

### P3 — Chuẩn bị backend và khả năng mở rộng

- [ ] Xác định API contract giữa frontend và Spring Boot.
- [ ] Thiết kế User, Role, Course, Unit, Lesson, Quiz, Question, Attempt và Progress.
- [ ] Chọn PostgreSQL làm cơ sở dữ liệu chính.
- [ ] Dùng Redis cho cache, session, rate limit và leaderboard phù hợp.
- [ ] Dùng object storage/CDN cho audio, hình ảnh và nội dung media.
- [ ] Thêm hàng đợi cho chấm speaking/writing và tác vụ nền.
- [ ] Thiết kế stateless API để horizontal scaling.

### P4 — Trải nghiệm ứng dụng và nội dung

- [ ] Bổ sung hình minh họa có giấy phép rõ ràng.
- [ ] Tối ưu ảnh WebP/AVIF và lazy loading.
- [ ] Thêm manifest và service worker để phát triển thành PWA.
- [ ] Thêm accessibility cho keyboard, screen reader và reduced motion.
- [ ] Thêm dark/light theme nếu thực sự cần.

## 8. Quy tắc khi tiếp tục chỉnh sửa

- Trang chủ hiện tại là `frontend/pages/home.html`, không còn là `frontend/Evolve/index.html`.
- Không tạo lại thư mục `frontend/Evolve/`.
- Không đổi đường dẫn hoặc di chuyển file mà không cập nhật toàn bộ `href`, `src`, `fetch` và Netlify entry.
- Không sửa đồng thời cùng một file bằng nhiều AI hoặc nhiều editor session.
- Trước khi giao cho công cụ khác sửa UI, cần gửi kèm file này.
- Sau khi công cụ khác hoàn thành, cần rà lại diff trước khi tối ưu hoặc refactor.
- Không lưu secret hoặc API key thật trong frontend.
- Không thêm chức năng mới vào `app.js`; ưu tiên tách module trước.
- Không xóa dữ liệu JSON hoặc key `localStorage` đang được sử dụng nếu chưa có migration.

## 9. Trạng thái hiện tại

- [x] Trang Home.
- [x] Skill Lab.
- [x] Trang Listening demo.
- [x] Trang Speaking demo.
- [x] Trang Reading demo.
- [x] Trang Writing demo.
- [x] IPA Practice.
- [x] Teacher Studio demo.
- [x] Sidebar desktop và mobile.
- [x] Cấu trúc `pages/components/css/js/data/images`.
- [ ] Login/Register/Logout.
- [ ] Teacher Studio hoàn chỉnh.
- [ ] Quiz Player.
- [ ] Review.
- [ ] Analytics.
- [ ] Profile/Settings.
- [ ] Backend API hoàn chỉnh.

## 10. Tiêu chí hoàn thành đợt frontend tiếp theo

Đợt frontend tiếp theo được xem là hoàn thành khi:

1. Người dùng đăng ký, đăng nhập và đăng xuất được bằng dữ liệu demo.
2. Teacher Studio tạo được quiz nhiều câu hỏi và lưu lại được.
3. Học sinh mở và làm được quiz qua Quiz Player.
4. Bốn kỹ năng có ít nhất một lesson nhiều bước hoạt động.
5. Tất cả trang có cùng hệ thống màu, typography, spacing và component.
6. Không có đường dẫn local bị hỏng hoặc lỗi JavaScript khi tải trang.
7. Giao diện sử dụng tốt trên mobile 360 px và desktop 1440 px.
8. Dữ liệu UI được tách đủ rõ để thay `localStorage`/Firebase bằng Spring Boot API sau này.
