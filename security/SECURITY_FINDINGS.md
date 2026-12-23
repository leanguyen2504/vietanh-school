# Danh sách phát hiện — Việt Anh School (vietanh-school)
Kiểm tra trên commit `bb6f247` (main). Trạng thái: CV = Confirmed vulnerability, FP = False positive, PV = Potential, BLK = Blocked.

| Mã | Nội dung | Mức | Bằng chứng | Kết luận | Sửa | Test | Triển khai |
|---|---|---|---|---|---|---|---|
| VA-01 | Open Redirect: `/\evil.com` lọt bộ lọc `startsWith("/")` ở `auth/callback` và `notifications/[id]` | P1 | `src/app/auth/callback/route.ts`, `notifications/[id]/route.ts` | CV | Đã sửa trong code (`safeInternalPath`) | Passed (unit) | Chưa |
| VA-02 | CSV Injection: `csvEscape` không vô hiệu hóa `= + - @` | P1 | `src/lib/format.ts` | CV | Đã sửa trong code | Passed (unit) | Chưa |
| VA-03 | Storage: mọi nhân viên đọc được `announcements/%` | P1 | `0002_rls.sql:577-583` | CV | Migration 0024 | Test DB passed (local, giả lập) | Production (DB + code), cần kiểm tay |
| VA-04 | Storage `site-media`: mọi nhân viên tải lên kho công khai | P1 | `0012_public_site.sql:129` | CV | Migration 0024 | Test DB passed (local, giả lập) | Production (DB + code), cần kiểm tay |
| VA-05 | Sửa thông báo đã duyệt không kích hoạt duyệt lại | P1 | `app.guard_announcement` (0002) | CV | Migration 0024 | Test DB passed (local, giả lập) | Production (DB + code), cần kiểm tay |
| VA-06 | `must_change_password` nằm trong `user_metadata` (người dùng tự sửa), chỉ kiểm ở giao diện | P1 | `src/lib/auth.ts:36` | CV | Cột `profiles` + RLS + RPC (0024) | Test DB passed (local, giả lập) | Production (DB + code), cần kiểm tay |
| VA-07 | Tài khoản vô hiệu hóa vẫn truy cập bằng phiên cũ | P1 | `app.my_role()` đã yêu cầu `is_active` | **FP phần lớn** (RLS chặn). Phần còn lại: phiên Auth chưa bị thu hồi — cần khóa (ban) ở Supabase Auth khi tắt tài khoản | — | — | — |
| VA-08 | RPC công khai tuyển sinh/tuyển dụng thiếu chống spam mạnh | P2 | chỉ có trần toàn cục 200/giờ (dễ bị làm cạn hạn mức) | CV (mức thấp) | Trigger giới hạn 5 lần/giờ/số điện thoại (0024) | Test DB passed (local, giả lập) | Production (DB + code), cần kiểm tay |
| VA-09 | Thiếu CSP / security headers | P2 | `next.config.ts` cũ | CV | Đã thêm CSP, HSTS, XFO, nosniff, Permissions-Policy | Build passed; chưa kiểm header runtime | Chưa |
| VA-10 | Metadata tài liệu chưa kiểm quyền sở hữu Storage path | P1 | policy insert đã ép tiền tố `approvals/<uid>/`; `documents` chỉ cho admin/principal/office/head vào `library/`,`announcements/` | PV — chưa kết luận, cần test DB | — | — | — |
| VA-11 | Phụ thuộc: `postcss` lồng trong `next` (cần Next 16, thay đổi lớn) | P3 | `npm audit` | PV (chỉ xử lý CSS lúc build, không có đầu vào không tin cậy) | `npm audit fix` đã vá phần còn lại (critical → 0) | audit | Chờ chấp thuận nâng Next 16 |
| VA-12 | Bộ test/CI | P2 | trước đó không có | CV | Thêm vitest (28 test) + `.github/workflows/security-ci.yml` | Passed | — |
