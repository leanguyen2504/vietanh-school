# Kết quả kiểm thử thực tế (chạy trong phiên này)
| Hạng mục | Kết quả |
|---|---|
| `tsc --noEmit` | Passed |
| `eslint` | 0 lỗi, 7 cảnh báo `<img>` có sẵn |
| `vitest run` | 28/28 passed |
| `next build` | Passed |
| `npm audit --omit=dev` | Còn 1 high (postcss lồng trong next; cần Next 16), 1 moderate; 0 critical |
| Migration 0024 trên Postgres thật | **Chưa chạy** (không có DB staging trong phiên). CI có job áp dụng migration, nhưng migration Supabase cần schema `auth`/`storage` nên có thể cần chỉnh image/seed |
| RLS / Storage theo vai trò | **Chưa kiểm** |
| Staging / Production | **Chưa triển khai** |
