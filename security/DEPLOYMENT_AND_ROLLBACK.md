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
