# Kết quả kiểm thử thực tế (chạy trong phiên này)
| Hạng mục | Kết quả |
|---|---|
| `tsc --noEmit` | Passed |
| `eslint` | 0 lỗi, 7 cảnh báo `<img>` có sẵn |
| `vitest run` | 28/28 passed |
| `next build` | Passed |
| `npm audit --omit=dev` | Còn 1 high (postcss lồng trong next; cần Next 16), 1 moderate; 0 critical |
| Áp dụng 24 migration trên Postgres 16 sạch (schema auth/storage giả lập) | Passed |
| Test hành vi `tests/db/0024_roles.sql` (15 kiểm tra: Storage thông báo, site-media, duyệt lại thông báo, buộc đổi mật khẩu, giới hạn form công khai) | 15/15 passed |
| Đối chứng: bỏ 0024, chạy lại cùng test | 5 FAIL — tái hiện VA-03, 04, 05, 08 và RPC đổi MK ⇒ test có khả năng phát hiện lỗi |
| Giới hạn | Đây là Postgres cục bộ với roles/`auth`/`storage` **giả lập**, không phải Supabase thật. Chưa kiểm Storage API, JWT thật, từng vai trò còn lại (admin, owner, head, parent), các bảng khác |
| Staging / Production | **Chưa triển khai** |
