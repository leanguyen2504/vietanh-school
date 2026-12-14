# Thiết kế: Tên miền mới, khung Facebook và Hệ thống luyện thi nội bộ

Ngày soạn: 14/12/2026 · Trạng thái: **bản thiết kế để Khánh Linh duyệt, chưa viết mã**

## 0. Tóm tắt

| # | Hạng mục | Cách làm đề xuất | Công sức |
|---|---|---|---|
| 1 | Đổi tên miền | Tên miền chính → web công khai (`site/`); `quantri.` → cổng quản trị; `luyenthi.` → hệ thống luyện thi (cùng ứng dụng quản trị) | Nửa ngày sau khi có tên miền |
| 2 | Khung Facebook kiểu màn hình điện thoại | Nhúng Facebook Page Plugin vào khung chữ nhật bo góc ở trang chủ, tự cập nhật bài mới | 0,5–1 ngày |
| 3 | Hệ thống luyện thi + đánh giá học sinh + đánh giá giáo viên | Mô-đun mới trong cổng quản trị, dùng chung Supabase `vietanh-admin` | 4 giai đoạn, MVP khoảng 2–3 tuần |

---

## 1. Đổi tên miền (làm ngay khi có tên miền)

Hiện có hai project Vercel: `vietanh-school` (quản trị) và `truong-vietanh` (công khai, thư mục `site/`). Giữ nguyên hai project, chỉ gắn tên miền:

| Địa chỉ (ví dụ, thay bằng tên miền thật) | Project | Ghi chú |
|---|---|---|
| `tenmien.edu.vn` và `www.` | `truong-vietanh` | Web chính cho phụ huynh, tuyển sinh, tuyển dụng |
| `quantri.tenmien.edu.vn` | `vietanh-school` | Cổng quản trị nội bộ, đăng nhập |
| `luyenthi.tenmien.edu.vn` | `vietanh-school` | Cùng ứng dụng quản trị, chỉ mở nhóm trang `/luyen-thi` (xem mục 3.9) |

Việc cần làm sau khi trỏ DNS:
1. Vercel: thêm domain cho từng project (công cụ Vercel có sẵn `add_project_domain`, `verify_project_domain`); chờ chứng chỉ HTTPS tự cấp.
2. Biến môi trường: `NEXT_PUBLIC_SITE_URL` (cổng quản trị), `NEXT_PUBLIC_PUBLIC_SITE_URL` (đã có sẵn trong `src/lib/admissions.ts`) và `NEXT_PUBLIC_SITE_URL` của `site/`.
3. Supabase Auth: cập nhật **Site URL** và **Redirect URLs** sang địa chỉ mới, **giữ cả địa chỉ `.vercel.app` cũ** trong thời gian chuyển để không ai bị văng khỏi đăng nhập.
4. Chuyển hướng 301 từ `truong-vietanh.vercel.app` sang tên miền mới (giữ thứ hạng tìm kiếm); kiểm tra lại `sitemap.ts`, `robots.ts` của `site/`.
5. Email gửi từ hệ thống (nếu có) dùng địa chỉ mới.

> Việc đổi cấu hình Vercel/Supabase thật cần Khánh Linh đồng ý lúc thực hiện.

---

## 2. Khung Facebook "kiểu màn hình điện thoại" trên web chính

### 2.1 Mục tiêu
Phụ huynh vào web chính là thấy ngay các bài mới nhất của fanpage `facebook.com/vietanhschoolhaiphong`, lướt được ngay trong trang, không phải đăng lại nội dung và không phải nhập hai lần.

### 2.2 Chọn cách làm

| Cách | Ưu | Nhược | Quyết định |
|---|---|---|---|
| **A. Facebook Page Plugin** (khung nhúng chính thức) | Không cần khoá, không cần duyệt ứng dụng Meta; bài mới tự hiện; lướt được; làm trong 1 ngày | Giao diện bên trong do Facebook quyết định; trình chặn quảng cáo hoặc Safari có thể làm khung trống; tải chậm hơn | **Làm trước** |
| B. Graph API: lấy bài về lưu trong Supabase rồi tự vẽ giao diện | Đẹp, nhanh, đồng bộ với web, tìm kiếm tốt cho SEO | Cần ứng dụng Meta, mã truy cập Page, hay hết hạn; một số quyền cần Meta duyệt | Làm sau nếu muốn (giai đoạn 2) |

Quyết định: **làm A ngay**; thiết kế sẵn thành phần để sau này thay ruột bằng B mà trang chủ không phải sửa.

### 2.3 Thiết kế giao diện
- Thành phần mới `site/src/components/facebook-feed.tsx`: một **khung chữ nhật đứng, bo góc, viền dày như thân điện thoại** nhưng không có nút bấm, không giả máy cụ thể (đúng ý "không phải điện thoại"). Thanh tiêu đề phía trên ghi "Fanpage Trường Việt Anh" kèm nút "Mở trên Facebook".
- Bên trong là `iframe` tới `https://www.facebook.com/plugins/page.php` với: `href` = địa chỉ fanpage, `tabs=timeline`, `width=380`, `height=640`, `small_header=true`, `hide_cover=true`, `show_facepile=false`, `lazy`.
- Máy tính: đặt ở cột phải trang chủ, cạnh khối tin tức (khung 380 × 640, cuộn bên trong khung). Điện thoại: khung chiếm bề ngang, cao 560.
- Tải lười (`loading="lazy"`) để không làm chậm trang; có dòng dự phòng "Không xem được? Mở fanpage" nếu khung trống.
- Địa chỉ fanpage lấy từ `site_content.facebook` (đã có, sửa được trong mục **Website trường**), thêm hai khoá điều khiển:
  - `facebook_feed_enabled` (bật/tắt khung, mặc định bật)
  - `facebook_feed_title` (tiêu đề khung)
- Không cần thay đổi cơ sở dữ liệu cho cách A. Không cần chính sách bảo mật mới, nhưng nên thêm một dòng trong trang Liên hệ: khung Facebook có thể đặt cookie của Facebook.

### 2.4 Điều kiện bên ngoài
- Fanpage phải ở chế độ **công khai** và không giới hạn độ tuổi/quốc gia (nếu không khung sẽ trống).
- Kiểm tra trên Chrome, Safari iPhone, Zalo in-app browser (nhiều phụ huynh mở link trong Zalo).

### 2.5 Giai đoạn sau (cách B, nếu cần)
Bảng `fb_posts(id, fb_post_id unique, message, permalink, media_url, posted_at, synced_at)` + một Supabase Edge Function chạy theo lịch 30 phút lấy bài từ Graph API (`/{page-id}/posts`). Mã truy cập Page lưu ở Edge Function secret, **không** lưu vào mã hay Drive. Trang chủ đọc bảng này và vẽ khung giống hệt, có hộp "Xem thêm trên Facebook".

---

## 3. Hệ thống luyện thi nội bộ + đánh giá học sinh và giáo viên

### 3.1 Mục tiêu
1. Giáo viên soạn đề và giao cho lớp; học sinh làm bài trên máy/điện thoại; hệ thống chấm tự động.
2. Cho nhà trường thấy **học sinh yếu ở chuyên đề nào**, lớp nào, từ đó có biện pháp.
3. Cho nhà trường thấy **chuyên môn giáo viên** (qua bài khảo sát năng lực) và **hiệu quả dạy** (qua tiến bộ của học sinh), để có giải pháp bồi dưỡng phù hợp, không dùng để xử phạt.
4. Dùng chung dữ liệu có sẵn: `students`, `classes`, `teaching_assignments`, `staff`, `academic_years`, `grades`, vai trò và phân quyền hiện tại.

### 3.2 Ba nhóm người dùng và bốn nhóm bài thi

| Người làm bài | Loại bài | Dùng để làm gì |
|---|---|---|
| Học sinh | Luyện tập theo chuyên đề | Tự ôn, không tính điểm chính thức |
| Học sinh | Khảo sát đầu năm, kiểm tra giữa kỳ, cuối kỳ | Đo năng lực, so sánh tiến bộ |
| Học sinh | Thi thử (tuyển sinh vào lớp 6, lớp 10 khi mở THPT) | Dự báo kết quả |
| **Giáo viên** | **Khảo sát năng lực chuyên môn** (đề cùng cấp với môn mình dạy, mức khó hơn) | Đánh giá chuyên môn giáo viên |

### 3.3 Luồng chính

```
Giáo viên/Tổ chuyên môn soạn câu hỏi ─► Ngân hàng câu hỏi (có duyệt)
         │
         ▼
Ghép đề (thủ công hoặc theo ma trận đề) ─► Giao cho lớp/học sinh/giáo viên (có thời gian mở–đóng)
         │
         ▼
Làm bài (đếm giờ, tự lưu) ─► Nộp ─► Chấm tự động (+ giáo viên chấm tự luận)
         │
         ▼
Kết quả ─► Phân tích theo chuyên đề ─► Gợi ý giải pháp ─► Kế hoạch can thiệp (có người phụ trách, hạn, theo dõi)
```

### 3.4 Chức năng theo giai đoạn

**Giai đoạn 1 – MVP (học sinh làm bài, giáo viên thấy kết quả)**
- Ngân hàng câu hỏi: môn, khối, chuyên đề, mức độ (Nhận biết / Thông hiểu / Vận dụng / Vận dụng cao), loại câu (một đáp án, nhiều đáp án, đúng/sai, điền ngắn), giải thích đáp án, ảnh minh hoạ.
- Soạn đề: chọn tay từ ngân hàng, đặt thời gian, số lần làm, xáo trộn câu và đáp án.
- Giao đề cho lớp, đặt giờ mở–đóng. Học sinh đăng nhập, thấy bài được giao, làm bài, tự lưu mỗi 20 giây, nộp, xem điểm và đáp án (giáo viên chọn xem ngay hay sau khi đóng đề).
- Báo cáo lớp: điểm trung bình, phân bố điểm, câu nào sai nhiều nhất.

**Giai đoạn 2 – Phân tích chuyên đề và học sinh**
- Bản đồ năng lực của từng học sinh và từng lớp theo chuyên đề (tỷ lệ đúng).
- Phân tích chất lượng câu hỏi: độ khó thực tế, độ phân biệt; gắn cờ câu hỏi quá dễ, quá khó hoặc có thể sai đáp án để giáo viên xem lại.
- Tự động giao **bộ luyện tập bổ trợ** cho học sinh yếu chuyên đề nào đó.
- Tiến bộ theo thời gian: khảo sát đầu năm → giữa kỳ → cuối kỳ.

**Giai đoạn 3 – Đánh giá giáo viên**
- Đề khảo sát năng lực chuyên môn cho giáo viên (cùng bộ máy làm bài, đối tượng là giáo viên).
- **Hồ sơ năng lực giáo viên** gồm ba nguồn, hiển thị tách bạch, không cộng thành một con số duy nhất:
  1. *Chuyên môn*: điểm theo chuyên đề trong bài khảo sát năng lực.
  2. *Kết quả lớp phụ trách*: mức tiến bộ của học sinh (điểm cuối kỳ so với đầu năm) và các chuyên đề lớp còn yếu, lấy qua `teaching_assignments`.
  3. *Nhận xét của người đánh giá* (tổ trưởng, BGH, dự giờ): nhập thủ công, có mẫu phiếu.
- Ngưỡng cảnh báo do BGH đặt (ví dụ chuyên môn dưới 70% ở một chuyên đề, hoặc lớp có tiến bộ thấp nhiều kỳ liên tiếp). Chỉ cảnh báo khi đủ số liệu (ví dụ ≥ 15 học sinh, ≥ 2 đợt đo) để tránh kết luận oan.

**Giai đoạn 4 – Giải pháp và mở rộng**
- Gợi ý giải pháp theo luật có sẵn (không cần AI), ví dụ:
  - Lớp yếu chuyên đề X, giáo viên cũng yếu X → bồi dưỡng chuyên đề X cho giáo viên, có người kèm.
  - Lớp yếu chuyên đề X, giáo viên mạnh X → xem lại phương pháp, dự giờ, tăng luyện tập.
  - Một số học sinh yếu ở mọi chuyên đề → phụ đạo, trao đổi phụ huynh.
- Bảng **Kế hoạch can thiệp** (người phụ trách, hạn, trạng thái, kết quả đo lại).
- Ghép đề tự động theo ma trận (chuyên đề × mức độ × số câu), tự luận chấm tay, nghe (file âm thanh cho Tiếng Anh), phụ huynh xem kết quả của con (vai trò `parent` đã có sẵn).

### 3.5 Mô hình dữ liệu (migration dự kiến `0022_exam_system.sql`)

Dùng lại các bảng hiện có, thêm các bảng sau (tiền tố `ex_`):

| Bảng | Cột chính |
|---|---|
| `ex_topics` | id, môn, `grade_id`, tên chuyên đề, `parent_id` (chuyên đề con) |
| `ex_questions` | id, `topic_id`, môn, `grade_id`, `kind` (single/multi/truefalse/short/essay), `level` (1–4), nội dung, ảnh/âm thanh, `audience` (student/teacher), trạng thái (draft/approved/retired), người soạn, người duyệt, điểm mặc định |
| `ex_choices` | id, `question_id`, nhãn A/B/C/D, nội dung (**không chứa đáp án đúng**) |
| `ex_answer_keys` | `question_id`, đáp án đúng, lời giải (**học sinh không có quyền đọc**) |
| `ex_exams` | id, tên, `kind` (practice/entry/midterm/final/mock/teacher_competency), `audience`, môn, `grade_id`, thời lượng, điểm đạt, số lần làm, xáo trộn, thời điểm cho xem đáp án, trạng thái |
| `ex_exam_questions` | `exam_id`, `question_id`, thứ tự, điểm |
| `ex_assignments` | id, `exam_id`, đối tượng (lớp / học sinh / giáo viên / tổ), `class_id`/`student_id`/`staff_id`, giờ mở, giờ đóng |
| `ex_attempts` | id, `exam_id`, người làm (`student_id` hoặc `staff_id`), giờ bắt đầu, giờ nộp, trạng thái, điểm, điểm tối đa, số lần rời tab |
| `ex_attempt_answers` | `attempt_id`, `question_id`, câu trả lời, đúng/sai, điểm, người chấm, nhận xét |
| `ex_topic_stats` (view) | học sinh/giáo viên × chuyên đề: số câu, số đúng, tỷ lệ đúng, theo năm học |
| `ex_teacher_reviews` | `staff_id`, năm học, kỳ, người đánh giá, nội dung nhận xét theo mẫu (nhập tay) |
| `ex_interventions` | đối tượng (học sinh/lớp/giáo viên), vấn đề, giải pháp, người phụ trách, hạn, trạng thái, kết quả |

Nguyên tắc bảo mật dữ liệu (rất quan trọng với hệ thống thi):
- Đáp án nằm ở bảng riêng `ex_answer_keys`. Học sinh **không bao giờ** nhận được đáp án trước khi nộp; việc chấm làm trong hàm database (`security definer`) hoặc server action, không chấm ở trình duyệt.
- RLS cho mọi bảng, theo đúng thói quen hiện tại (`app.is_role`, `app.is_staff`). Học sinh chỉ đọc đề được giao và bài của chính mình.
- Giờ nộp và thời hạn tính theo đồng hồ máy chủ, không tin đồng hồ trình duyệt.

### 3.6 Tài khoản học sinh

Hiện hệ thống chỉ có tài khoản cán bộ. Đề xuất:
- Thêm vai trò `student` vào `app_role` (cần migration riêng, một lần).
- Văn phòng tạo tài khoản hàng loạt cho học sinh từ danh sách có sẵn (77 học sinh, mã `HS2627L1001`): đăng nhập bằng **mã học sinh + mật khẩu do trường cấp**, bên dưới ánh xạ thành email giả `mã@hs.<tenmien>` (không cần học sinh có email thật). In phiếu tài khoản phát cho học sinh/phụ huynh. Bắt đổi mật khẩu lần đầu.
- Học sinh chỉ thấy khu `/luyen-thi`, không thấy gì của cổng quản trị.
- Phương án nhẹ hơn nếu chưa cấp được tài khoản: mỗi bài có **mã tham gia + mã học sinh + ngày sinh**; kém an toàn hơn nên chỉ dùng tạm cho luyện tập.

### 3.7 Phân quyền

| Vai trò | Quyền trong hệ thống luyện thi |
|---|---|
| Quản trị hệ thống | Cấu hình, tạo tài khoản học sinh; **xem** mọi kết quả (giống nguyên tắc admin chỉ xem ở các mục khác) |
| Chủ đầu tư, Ban Giám hiệu | Xem toàn bộ, kể cả hồ sơ năng lực giáo viên; duyệt đề chính thức; đặt ngưỡng cảnh báo |
| Tổ trưởng | Quản lý ngân hàng câu hỏi của tổ; xem kết quả khảo sát và hồ sơ giáo viên trong tổ |
| Giáo viên | Soạn câu hỏi, soạn đề, giao đề cho lớp mình dạy (theo `teaching_assignments`); xem kết quả lớp mình; **xem hồ sơ của chính mình** |
| Văn phòng | Cấp tài khoản học sinh, in phiếu; không xem hồ sơ năng lực giáo viên |
| Học sinh | Làm bài được giao, xem điểm của mình |
| Phụ huynh | (Giai đoạn 4) xem kết quả của con |

Dữ liệu đánh giá giáo viên là dữ liệu nhạy cảm: giáo viên phải được **thông báo trước** mục đích, ngưỡng và ai được xem; chỉ dùng để bồi dưỡng. Cần BGH/Chủ đầu tư chốt điểm này trước khi bật giai đoạn 3.

### 3.8 Màn hình chính (trong cổng quản trị)

Mục mới **Luyện thi** ở thanh bên:
- **Tổng quan**: số đề đang mở, tỷ lệ nộp bài, điểm trung bình theo khối.
- **Ngân hàng câu hỏi**: lọc theo môn, khối, chuyên đề, mức độ; nhập hàng loạt từ file Excel/CSV mẫu.
- **Đề thi**: soạn, xem trước, giao, đóng đề.
- **Kết quả**: theo lớp, theo học sinh, theo câu hỏi.
- **Phân tích chuyên đề**: bản đồ nhiệt lớp × chuyên đề.
- **Đánh giá giáo viên** (chỉ BGH/Chủ đầu tư/Tổ trưởng/chính người đó): hồ sơ năng lực, cảnh báo.
- **Kế hoạch can thiệp**.

Màn hình học sinh (`/luyen-thi`): danh sách bài được giao → làm bài (đồng hồ, thanh tiến độ, đánh dấu câu xem lại, lưu tự động) → kết quả.

### 3.9 Cách đặt trong mã nguồn

- Thư mục mới `src/app/(app)/luyen-thi/…` cho cán bộ; nhóm trang riêng `src/app/(student)/luyen-thi/…` cho học sinh, có layout gọn, không có thanh bên quản trị.
- Thêm `exams` vào `MODULE_ACCESS` trong `src/lib/roles.ts`; thư viện nghiệp vụ `src/lib/exams.ts` (cùng kiểu với `timetable.ts`, `menus.ts`).
- Tên miền `luyenthi.` dùng `middleware.ts` để chuyển hướng gốc `/` sang `/luyen-thi` và chặn các đường dẫn quản trị khi vào bằng tên miền này.
- Không thêm thư viện nặng: giữ Next.js + Supabase + Tailwind hiện có.

### 3.10 Kiểm soát gian lận (mức vừa phải)
Xáo trộn câu và đáp án; đếm số lần rời tab và ghi vào bài làm (chỉ để giáo viên tham khảo, không tự huỷ bài); đồng hồ tính ở máy chủ; mỗi học sinh một phiên làm bài tại một thời điểm. Bài chính thức nên làm trong phòng máy hoặc có giáo viên giám sát.

### 3.11 Lộ trình

| Giai đoạn | Nội dung | Ước tính |
|---|---|---|
| 0 | Gắn tên miền, khung Facebook | 1–2 ngày (sau khi có tên miền) |
| 1 | MVP: ngân hàng câu hỏi, soạn đề, tài khoản học sinh, làm bài, chấm tự động, báo cáo lớp | 2–3 tuần |
| 2 | Phân tích chuyên đề, chất lượng câu hỏi, luyện tập bổ trợ | 1–2 tuần |
| 3 | Khảo sát năng lực giáo viên, hồ sơ năng lực, cảnh báo | 1–2 tuần |
| 4 | Gợi ý giải pháp, kế hoạch can thiệp, ghép đề theo ma trận, phụ huynh xem | 2 tuần |

Mỗi giai đoạn: một nhánh riêng, một migration, build + kiểm tra, mở PR; gộp vào `main` khi Khánh Linh đồng ý.

---

## 4. Câu hỏi cần Khánh Linh chốt trước khi viết mã

1. **Tên miền** đã chọn là gì, và có đồng ý ba địa chỉ (chính / `quantri.` / `luyenthi.`) không?
2. Fanpage `vietanhschoolhaiphong` đã công khai hoàn toàn chưa? Có đồng ý làm cách A (khung nhúng) trước không?
3. **Môn và khối làm trước** trong luyện thi (đề xuất: Toán + Tiếng Việt cho tiểu học, Toán + Văn + Tiếng Anh cho THCS) và ai là người soạn câu hỏi ban đầu.
4. Học sinh làm bài bằng **thiết bị nào** (phòng máy, máy tính bảng của trường, điện thoại gia đình)? Quyết định cách cấp tài khoản và có cần làm bài ngoại tuyến không.
5. **Đánh giá giáo viên**: ai được xem hồ sơ (BGH, Chủ đầu tư, Tổ trưởng?), kết quả dùng cho việc gì (bồi dưỡng, xếp loại, tuyển dụng?), đã thông báo cho giáo viên chưa?
6. Có cần **thi thử tuyển sinh** lớp 6 / lớp 10 (khi mở THPT 2027-2028) ngay từ đầu không?
7. Ngân sách Supabase: hệ thống thi tăng lượng truy cập cùng lúc; cân nhắc nâng gói Pro như đã dự định.
