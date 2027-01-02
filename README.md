# Cổng quản trị nội bộ — Trường Tiểu học & THCS Việt-Anh (MVP)

Hệ thống quản trị nội bộ: năm học, lớp, học sinh, nhân sự, điểm danh, thông báo, lịch công tác, công việc, tài liệu, thực đơn và báo cáo — phân quyền theo vai trò và phạm vi dữ liệu, kiểm tra ở cả server và database (Supabase RLS).

> Mọi dữ liệu mẫu đều **hư cấu** và được đánh dấu DEMO. Mã màu cam là màu **đề xuất**, cần đối chiếu nhận diện chính thức của trường.

## Công nghệ

- Next.js 15 (App Router, Server Actions) + TypeScript + Tailwind CSS 4
- Supabase: Auth, Postgres (RLS), Storage (bucket riêng tư `documents`)
- Zod để kiểm tra dữ liệu phía server
- Font Be Vietnam Pro, giao diện tiếng Việt, giờ theo `Asia/Ho_Chi_Minh`

## Cấu trúc

```
src/app/(auth)        Đăng nhập, quên mật khẩu
src/app/(app)         Các module sau đăng nhập (mỗi thư mục có page.tsx + actions.ts)
src/app/api           Xuất CSV, tải tệp qua URL ký tạm thời
src/lib               auth (ngữ cảnh + kiểm tra quyền), roles, định dạng, truy vấn dùng chung
supabase/migrations   Lược đồ, hàm phân quyền, RLS, trigger nhật ký
supabase/seed         Dữ liệu demo + script xóa demo
```

## Cài đặt

1. Tạo dự án Supabase, mở **SQL Editor** và chạy lần lượt các file trong `supabase/migrations/` (hoặc một file gộp `supabase/setup_all.sql` rồi `0004`, `0005`, `0006`, `0007`, `0008`, `0009`, `0010`, `0011`, `0012`, `0013`). **`0005` phải chạy riêng, trước `0006`.** `0008_admissions.sql` thêm mục Tuyển sinh và Website trường; `0009_calendar.sql` nâng cấp mục Lịch; `0011_chat.sql` thêm mục Tin nhắn nội bộ; `0012_public_site.sql` thêm website truyền thông; `0013_doc_approvals.sql` thêm mục Trình duyệt văn bản.
2. (Tùy chọn) Dữ liệu demo: sửa mật khẩu ở dòng `demo_password` trong `supabase/seed/demo_seed.sql` rồi chạy. Tài khoản Chủ đầu tư, Kế toán và sổ thu/chi demo: `supabase/seed/demo_owner_finance.sql`. Xóa demo: `supabase/seed/reset_demo.sql`.
3. Sao chép `.env.example` thành `.env.local` và điền:

| Biến | Bắt buộc | Ghi chú |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Có | Project Settings → API |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Có | Publishable key (`sb_publishable_…`) hoặc anon key |
| `NEXT_PUBLIC_SITE_URL` | Nên có | URL website, dùng cho liên kết đặt lại mật khẩu / lời mời |
| `NEXT_PUBLIC_PORTAL_URL` | Không | Địa chỉ trong link giới thiệu, link đăng ký. Mặc định `https://quantri.vietanhhp.edu.vn` |
| `SUPABASE_SERVICE_ROLE_KEY` | Không | Chỉ để gửi lời mời tài khoản từ trang Cấu hình. Chỉ đặt ở server, không commit |

4. Trong Supabase → Authentication → URL Configuration: đặt **Site URL** và thêm `https://<domain>/auth/callback` vào Redirect URLs.
5. Chạy local:

```bash
npm install
npm run dev     # http://localhost:3000
```

## Website truyền thông của trường (thư mục `site/`)

Website công khai cho phụ huynh: Trang chủ, Giới thiệu, Tin tức, Tuyển sinh (kèm form đăng ký), Liên hệ. Dùng chung database Supabase với hệ thống quản trị.

- Cán bộ soạn bài trong mục **Truyền thông** của hệ thống quản trị. Bài ở trạng thái "Đã đăng" hiện trên website sau khoảng 1 phút. Chỉ Quản trị, BGH (và Chủ đầu tư), Văn phòng được đăng; người khác gửi "Chờ duyệt".
- Nội dung trang Giới thiệu, Tuyển sinh, Liên hệ, ảnh nền trang chủ sửa ở cùng mục, phần "Nội dung các trang trên website".
- Form đăng ký trên trang Tuyển sinh gửi hồ sơ vào mục Tuyển sinh với nguồn "Website".
- Cài đặt: chạy `supabase/migrations/0012_public_site.sql` (sau 0011). Triển khai `site/` thành một dự án Vercel riêng (Root Directory = `site`) với `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` (khóa publishable), và `NEXT_PUBLIC_SITE_URL` khi có tên miền riêng.
- Khi đổi tên miền: thêm tên miền vào dự án Vercel của website, đặt `NEXT_PUBLIC_SITE_URL` cho website và `NEXT_PUBLIC_PUBLIC_SITE_URL` cho hệ thống quản trị.
- Mục **Tuyển dụng** (Quản trị, BGH, Chủ đầu tư, Văn phòng): đăng tin tuyển dụng; tin "Đang tuyển" hiện ở trang `/tuyen-dung` của website, ứng viên nộp hồ sơ qua form (kèm link CV), hồ sơ về mục Tuyển dụng và BGH, Văn phòng nhận thông báo.
- Cổng thông tin của Sở GD&ĐT Hải Phòng vẫn dùng cho các nội dung công khai bắt buộc.

## Tài khoản demo

Sau khi chạy seed: `quantri@`, `bgh@`, `hdt@`, `totruong.thcs@`, `gv.6a1@`, `gv.1a@`, `vanphong@`, `yte@`, `chudautu@` (Chủ đầu tư), `ketoan@` (Kế toán) + `demo.vietanh.example`, mật khẩu là giá trị `demo_password` bạn đặt. **Xóa toàn bộ tài khoản demo trước khi nhập dữ liệu thật.**

Tài khoản thật: quản trị viên mời qua Cấu hình → Tài khoản (cần service role key) hoặc tạo trong Supabase → Authentication, sau đó cấp vai trò + liên kết hồ sơ nhân sự + kích hoạt. Tài khoản mới mặc định **chưa có quyền**.

Tạo quản trị viên đầu tiên (SQL Editor):

```sql
update public.profiles set role = 'admin', is_active = true where email = 'email-cua-ban@truong.edu.vn';
```

## Trợ lý tra cứu

Trang **Trợ lý tra cứu** (`/assistant`) cho mọi cán bộ hỏi nhanh bằng tiếng Việt (“Hôm nay tôi có việc gì?”, “Lịch tuần sau”, “Tuần này có bao nhiêu hồ sơ tuyển sinh mới?”, “Tìm Nguyễn Văn A”…), có sẵn câu hỏi gợi ý theo vai trò.

- **Không dùng AI, không tốn phí**: câu hỏi được nhận diện bằng từ khóa (không dấu cũng được) và khoảng thời gian (hôm nay, ngày mai, tuần này/sau, tháng này/trước, dd/mm), rồi chạy truy vấn có sẵn (`src/lib/assistant/answers.ts`).
- Truy vấn chạy **bằng phiên đăng nhập của chính người hỏi**, nên RLS quyết định dữ liệu họ thấy, đúng như khi mở các trang; mục nào vai trò không được vào thì trợ lý báo không có quyền. Chỉ đọc, không lưu câu hỏi, không cần thay đổi database.

## Phân quyền

| Vai trò | Phạm vi mặc định |
|---|---|
| Quản trị hệ thống | Toàn bộ nghiệp vụ, cấu hình, tài khoản, nhật ký; **không** xem tài chính |
| Chủ đầu tư | Mọi quyền của Ban Giám hiệu + xem toàn bộ (kể cả nhật ký, cấu hình); trang riêng *Tổng quan điều hành*; toàn quyền tài chính. Mỗi lần thêm/sửa/xóa dữ liệu, Ban Giám hiệu nhận thông báo trong hệ thống |
| Ban Giám hiệu | Toàn trường; duyệt/phát hành thông báo, thực đơn; quản lý lớp |
| Hội đồng trường | Báo cáo tổng hợp, tài liệu được chia sẻ; **không** xem hồ sơ cá nhân học sinh |
| Tổ trưởng | Lớp/học sinh thuộc cấp học của tổ; công việc của tổ; soạn thông báo (cần duyệt) |
| Giáo viên | Lớp được phân công (chủ nhiệm/bộ môn); điểm danh các lớp đó |
| Văn phòng | Hồ sơ học sinh, nhân sự, lịch, tài liệu, thực đơn (nhập), xuất dữ liệu |
| Kế toán | Ghi khoản thu/chi (chờ duyệt), sửa/xóa khoản của mình khi chưa duyệt, xem dashboard tài chính; lịch, thông báo, công việc, tài liệu |
| Y tế / bán trú | Xem học sinh; nhập thực đơn; không xem ghi chú hành chính |
| Phụ huynh | Đã thiết kế trong RLS (chỉ con đã xác minh) nhưng **chưa bật** |

### Tài chính

| Thao tác | Chủ đầu tư | Ban Giám hiệu | Kế toán | Vai trò khác |
|---|---|---|---|---|
| Xem dashboard, sổ thu/chi, xuất CSV | ✓ | ✓ | ✓ | ✗ |
| Ghi khoản thu/chi | ✓ (tự duyệt) | ✗ | ✓ (chờ duyệt) | ✗ |
| Duyệt / từ chối khoản chờ duyệt | ✓ | ✓ (không sửa nội dung) | ✗ | ✗ |
| Sửa / xóa khoản đã duyệt | ✓ | ✗ | ✗ | ✗ |
| Quản lý hạng mục | ✓ | ✗ | ✗ | ✗ |

Báo cáo chỉ tính khoản **đã duyệt**. Thông báo trong hệ thống (chuông): Kế toán ghi khoản → Chủ đầu tư + BGH; duyệt/từ chối → người ghi; Chủ đầu tư thay đổi → BGH. Chưa gửi email/Zalo.

Kiểm soát chính ở database: hàm trong schema `app` (`can_view_student`, `can_take_attendance`…), RLS trên mọi bảng, trigger chặn tự nâng quyền, chặn phát hành thông báo khi chưa được duyệt, khóa dữ liệu năm học đã khóa, và RPC `save_attendance` bắt buộc lý do khi sửa phiên đã xác nhận. Nhật ký `audit_logs` chỉ lưu tên cột thay đổi, không lưu giá trị cá nhân.

## Triển khai

Vercel: import repo, thêm các biến môi trường ở trên, deploy. Sau đó cập nhật Site URL/Redirect URLs trong Supabase.

## Chưa làm / dùng demo

- Email/SMS/Zalo: chưa tích hợp (chỉ thông báo trong hệ thống).
- Logo: đang dùng chữ "VA"; thay bằng logo chính thức khi trường cung cấp.
- Cổng phụ huynh, sổ điểm, học bạ, thời khóa biểu, thu phí…: để giai đoạn sau.
- Trạng thái "đã đọc" thông báo, đính kèm nhiều tệp.

## Câu hỏi cần nhà trường xác nhận

1. Phụ huynh có đăng nhập ở phiên bản đầu không? Cách xác minh liên kết phụ huynh–học sinh?
2. Đăng nhập bằng tài khoản quản trị cấp, email trường hay SSO?
3. Điểm danh theo ngày, buổi hay tiết? Ai được sửa sau khi xác nhận? (hiện tại: GV được phân công + BGH, bắt buộc lý do)
4. Quy tắc mã học sinh / mã nhân sự; mẫu danh sách đang dùng để nhập CSV.
5. Quy trình duyệt thông báo cụ thể (hiện tại: tổ trưởng/văn phòng soạn → BGH duyệt).
6. Một hay nhiều cơ sở cần phân quyền riêng?
7. THPT đã bật trong Cổng quản trị (0028). Khi nào trường xác nhận được tuyển sinh để hiện trên form công khai?
8. Logo và mã màu chính thức; chính sách sao lưu và thời hạn lưu hồ sơ.

### Tuyển sinh (`/admissions`) và Truyền thông (`/website`)

Website chính của trường (th-thcsvietanh.haiphong.edu.vn) là Cổng thông tin do Sở GD&ĐT Hải Phòng cung cấp, không có API để đăng bài. Web nội bộ vì vậy chỉ: lên kế hoạch bài đăng, mở nhanh trang quản trị của Sở để đăng, đọc danh sách bài mới nhất từ website, và cung cấp **link đăng ký tuyển sinh** (`/dang-ky`, không cần đăng nhập) để gắn lên website / fanpage. Mỗi cán bộ có link giới thiệu riêng `/dang-ky?ref=<mã>`: phụ huynh đăng ký qua link đó thì hồ sơ tự ghi người giới thiệu.

Các bước của hồ sơ: Mới đăng ký → Đang tư vấn → Hẹn tham quan / kiểm tra → Đã giữ chỗ → Nhập học (tạo hồ sơ học sinh + phụ huynh + xếp lớp) hoặc Không theo học (kèm lý do).

Ghi công: mỗi học sinh nhập học = 1 phần công, chia % giữa người giới thiệu và người tư vấn chốt (mặc định 50/50, Chủ đầu tư đổi được; Văn phòng/BGH sửa từng hồ sơ). BGH/Chủ đầu tư xác nhận, sau đó Kế toán hoặc Chủ đầu tư bấm "Ghi chi" để tạo khoản chi "Thưởng tuyển sinh" trong Tài chính (theo quy trình duyệt có sẵn).

Quyền vào mục Tuyển sinh **không theo vai trò** mà do Chủ đầu tư chọn từng người ở thẻ *Đội tuyển sinh* (bảng `admission_team`, migration `0010`), giống Tài chính chỉ dành cho Kế toán và Chủ đầu tư.

| Thao tác | Chủ đầu tư | Đội tuyển sinh: duyệt | Đội tuyển sinh: làm | Kế toán | Cán bộ khác |
|---|---|---|---|---|---|
| Thấy menu Tuyển sinh, xem mọi hồ sơ, nhập, chăm sóc, phân công, nhập học, sửa % ghi công | ✓ | ✓ | ✓ | ✗ | ✗ |
| Duyệt ghi công, đặt chỉ tiêu | ✓ | ✓ | ✗ | ✗ | ✗ |
| Thêm / bớt người trong đội, mức thưởng, tỷ lệ chia % mặc định | ✓ | ✗ | ✗ | ✗ | ✗ |
| Ghi khoản chi thưởng (trong mục Tài chính) | ✓ (tự duyệt) | ✗ | ✗ | ✓ (chờ duyệt) | ✗ |
| Link giới thiệu riêng + kết quả của mình (trang Tài khoản) | ✓ | ✓ | ✓ | ✓ | ✓ |

## Tin nhắn nội bộ (`0011_chat.sql`)

- Chat 1-1 và chat nhóm (ví dụ theo tổ) giữa cán bộ có tài khoản đang hoạt động. Phụ huynh không dùng được.
- **Chỉ tin nhắn chữ**, tối đa 2.000 ký tự mỗi tin. Không có ảnh, không có tệp đính kèm.
- Chỉ thành viên cuộc trò chuyện mới đọc được tin (RLS). Mọi thao tác tạo nhóm, thêm/mời ra, đổi tên đi qua hàm trong database.
- Tin mới hiện ngay nhờ Supabase Realtime; biểu tượng Tin nhắn trên thanh đầu trang có số tin chưa đọc; có thể bật thông báo của trình duyệt.
- **Ghim tin nhắn** (`0014_chat_pins.sql`): mọi thành viên ghim / bỏ ghim được, tối đa 10 tin mỗi cuộc trò chuyện, hiện ở thanh đầu khung chat. Tin đã ghim không bị tự xóa.
- **Tin cũ hơn 6 tháng tự xóa**: lịch `pg_cron` chạy 3 giờ sáng (giờ Việt Nam) mỗi ngày, gọi `app.chat_purge_old()`. Nếu không bật được pg_cron, tin cũ của một cuộc trò chuyện vẫn được dọn mỗi khi có tin mới trong đó. Kiểm tra lịch: `select * from cron.job;`

## Trình duyệt văn bản (`0013_doc_approvals.sql`)

- Mọi cán bộ trình văn bản lên cấp trên. Thứ tự cấp: **Tổ trưởng / Trưởng bộ phận → Ban Giám hiệu → Chủ đầu tư**. Người gửi chọn cấp duyệt cuối cùng (mặc định là Ban Giám hiệu).
- Hệ thống tự bỏ qua các cấp bằng hoặc thấp hơn người gửi (Tổ trưởng gửi thì bắt đầu từ BGH; BGH gửi thì lên thẳng Chủ đầu tư) và bỏ qua cấp Tổ trưởng nếu tổ của người gửi chưa có tài khoản Tổ trưởng.
- Mỗi cấp: **Duyệt** (tự chuyển lên cấp tiếp theo), **Trả lại để sửa** (về người gửi, người gửi sửa rồi gửi lại từ cấp đầu) hoặc **Không duyệt**. Trả lại / không duyệt bắt buộc ghi lý do. Mọi bước có nhật ký.
- Người duyệt nhận thông báo ở chuông thông báo; mục "Trình duyệt văn bản" trên menu có số văn bản đang chờ mình duyệt. Người gửi được báo mỗi khi văn bản qua một cấp, bị trả lại hoặc có kết quả.
- Văn bản: ưu tiên **dán đường link** (Google Drive / Docs). Có thể đính kèm **1 tệp nhỏ** (PDF, Word, Excel, tối đa 3 MB) lưu trong kho riêng tư `documents/approvals/`. Thay tệp khi gửi lại hoặc xóa văn bản đã rút lại thì tệp cũ bị xóa để tiết kiệm dung lượng.
- Ai xem được: người gửi; Tổ trưởng của tổ người gửi (khi văn bản có qua cấp Tổ trưởng); Ban Giám hiệu và Chủ đầu tư. Mọi thao tác ghi đi qua hàm trong database.

## Thẻ menu theo tổ / bộ phận (`0015_module_grants.sql`)

Thanh menu bên trái chỉ hiện thẻ liên quan tới bộ phận của từng người; thẻ bị ẩn thì trang và thao tác tương ứng cũng bị chặn.

- **Thấy tất cả** (theo vai trò): Quản trị hệ thống, Chủ đầu tư, Ban Giám hiệu, Hội đồng trường.
- **Thanh trên cùng (ai cũng thấy)**: Trợ lý tra cứu, Tin nhắn, chuông Thông báo (gồm "Thông báo của tôi" và "Bảng tin nhà trường"). Các mục này không lặp lại ở menu bên trái.
- **Thẻ chung ở menu trái**: Tổng quan, Lịch công tác, Công việc, Trình duyệt văn bản, Tài liệu.
- **Giáo viên / tổ chuyên môn** (TH, THCS, THPT, NT): thêm Học sinh, Lớp học, Nhân sự, Điểm danh, Báo cáo (Báo cáo chỉ Tổ trưởng).
- **Tổ Văn phòng** (VP): thêm Học sinh, Lớp học, Nhân sự, Điểm danh, Báo cáo.
- **Bếp / bán trú / y tế** (BTB, vai trò Nhân viên y tế / bán trú): thêm Thực đơn.
- **Kế toán** (vai trò Kế toán): thêm Tài chính.
- **Tuyển sinh**: chỉ Chủ đầu tư và đội tuyển sinh (như cũ).
- **Truyền thông, Tuyển dụng** và thẻ khác: Quản trị viên bật cho từng người ở **Cấu hình → Thẻ menu theo bộ phận**. Migration bật sẵn hai thẻ này cho nhân viên văn phòng làm Marketing / Truyền thông / Tuyển sinh.

Ma trận nằm ở `src/lib/roles.ts` (`UNIT_MODULES`, `DEPARTMENT_UNITS`). Tổ mới có mã chưa có trong danh sách thì xếp theo vai trò.

## Cấp học: Tiểu học đến THPT, chừa chỗ cho Đại học (`0028_thpt_levels.sql`)

- Mỗi cấp học có hai công tắc ở **Cấu hình → Năm học**: *Cổng quản trị* (`is_active`) và *Form đăng ký công khai* (`public_admission`). THPT được bật trong Cổng quản trị nhưng chưa hiện ra form công khai cho đến khi nhà trường xác nhận được phép tuyển sinh.
- Khảo thí có môn học lớp 10–12. Khi chép chương trình từ năm trước, khối mới mở được thêm từ bộ môn học chuẩn. Mạch nội dung là bản nháp để chuyên môn đối chiếu.
- Đại học đã có trong danh mục cấp học nhưng tắt và chưa có khối, vì đại học quản lý theo ngành và tín chỉ, không theo khối lớp.
