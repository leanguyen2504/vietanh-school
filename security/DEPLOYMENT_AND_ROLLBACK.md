# Triển khai và khôi phục
**Thứ tự bắt buộc:** (1) backup DB; (2) chạy `0024` trên staging, kiểm đăng nhập từng vai trò + một tài khoản đang bị buộc đổi mật khẩu; (3) chạy 0024 trên production; (4) mới deploy code Vercel. Deploy code trước migration sẽ khiến truy vấn cột `must_change_password` lỗi và mọi người bị đưa về trang chờ.
Lưu ý tác động: tài khoản đang có cờ trong metadata được chuyển sang cột mới (vẫn bị buộc đổi); sau khi đổi mật khẩu cờ được hạ qua RPC.
**Rollback:** chạy `supabase/rollback/0024_security_hardening.down.sql`, rồi khôi phục `guard_announcement`/`guard_profile`/`handle_new_user` từ `0002_rls.sql`/`0001`; rollback code bằng Vercel "Instant Rollback". Cột `must_change_password` được giữ lại (vô hại).
Các bước 2–4 làm thay đổi production nên cần xác nhận của chủ hệ thống trước khi thực hiện.

## Nhật ký triển khai (production VietAnh_School)
- Code PR #35 lên production trước (commit `d1b6ad8`); DB tạm thời chỉ có cột `must_change_password` (hotfix) — 4 lỗ hổng VA-03/04/05/08 còn mở và 2 tài khoản cờ cũ chưa bị buộc đổi MK.
- Sau xác nhận của chủ hệ thống, áp dụng phần còn lại của 0024 qua migration `security_hardening_0024`. Kiểm tra sau áp dụng (chỉ đọc): `my_role` cưỡng chế cờ, trigger duyệt lại thông báo, RPC `complete_password_change`, 2 trigger giới hạn form, policy Storage `docs_storage_read` và `site_media_*` — tất cả đúng; 2 tài khoản bị buộc đổi MK; 3 admin/owner không bị ảnh hưởng.
- Chưa kiểm bằng thao tác thật trên production (đăng nhập tài khoản bị buộc đổi MK, tải tệp thông báo...). Đây là kiểm tra thủ công còn lại.
- Tên file `0024_security_hardening.sql` trùng số với `0024_exam_center` trên production (từ nguồn khác). Chỉ là nhãn; nên đổi thành 0026 trong PR nhỏ.

## Web Khảo thí (thư mục `khao-thi/`, migration 0027)
**Lưu ý:** `0025_exam_center.sql` và `0026_exam_samples_subjects.sql` là bản lưu của hai migration đã chạy trên production (tên ở đó là `0024_exam_center`, `0025_exam_samples_subjects`). KHÔNG chạy lại; chỉ chạy `0027_exam_quality.sql`.

Các bước (chủ hệ thống đã xác nhận ngày 23/12/2026):
1. Sao lưu DB, rồi chạy `0027_exam_quality.sql`. Migration chỉ thêm bảng, cột, hàm và thu hẹp quyền ghi; không xóa dữ liệu.
2. Tạo project Vercel mới từ repo này, Root Directory `khao-thi`, đặt ba biến trong `khao-thi/.env.example`. Không đặt service role key.
3. Kiểm tra: tài khoản quản trị khảo thí vào được; tài khoản admin khác gặp trang "chưa mở"; `/thi` báo phòng thi chưa mở.
4. Đặt `EXAM_SITE_URL` (địa chỉ `https://` của web mới) cho project `vietanh-school` rồi deploy lại. Liên kết "Khảo thí" chỉ hiện với người có dòng trong `exam_access`.

**Khôi phục:** bỏ `EXAM_SITE_URL` để ẩn liên kết, tạm dừng project Vercel mới, chạy `supabase/rollback/0027_exam_quality.down.sql` (gỡ hàm và quyền, giữ nguyên dữ liệu).

**Nhật ký 23/12/2026:**
- Đã chạy 0027 trên production sau khi sao lưu các bảng khảo thí, `app_settings` và định nghĩa hàm `app.*` vào schema riêng `backup_20261223` (không mở qua API). Hàm, view, cột, ràng buộc, policy, trigger trên production khớp với bản đã kiểm thử.
- Project Vercel: `khao-thi-vietanh`, Root Directory `khao-thi`. Phòng thi vẫn đóng.
- Khi chắc chắn không cần bản sao lưu nữa, chủ hệ thống có thể cho xóa schema `backup_20261223`.
