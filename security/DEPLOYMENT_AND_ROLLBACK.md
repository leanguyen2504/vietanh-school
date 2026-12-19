# Triển khai và khôi phục
**Thứ tự bắt buộc:** (1) backup DB; (2) chạy `0024` trên staging, kiểm đăng nhập từng vai trò + một tài khoản đang bị buộc đổi mật khẩu; (3) chạy 0024 trên production; (4) mới deploy code Vercel. Deploy code trước migration sẽ khiến truy vấn cột `must_change_password` lỗi và mọi người bị đưa về trang chờ.
Lưu ý tác động: tài khoản đang có cờ trong metadata được chuyển sang cột mới (vẫn bị buộc đổi); sau khi đổi mật khẩu cờ được hạ qua RPC.
**Rollback:** chạy `supabase/rollback/0024_security_hardening.down.sql`, rồi khôi phục `guard_announcement`/`guard_profile`/`handle_new_user` từ `0002_rls.sql`/`0001`; rollback code bằng Vercel "Instant Rollback". Cột `must_change_password` được giữ lại (vô hại).
Các bước 2–4 làm thay đổi production nên cần xác nhận của chủ hệ thống trước khi thực hiện.
