# Kế hoạch kiểm thử
- Unit (vitest, `tests/`): chuyển hướng, CSV, bảo đảm tĩnh của migration, không dùng `user_metadata`.
- CI: typecheck, lint, test, build, `npm audit` (critical), gitleaks, CodeQL, áp dụng toàn bộ migration trên Postgres trống.
- **Còn thiếu (cần DB staging + tài khoản giả lập)**: RLS/Storage theo từng vai trò (owner, admin, principal, office, head, teacher, parent, anon); luồng duyệt lại thông báo; luồng đổi mật khẩu tạm; giới hạn form công khai; header runtime. Tiêu chí: người hợp lệ thành công, người không quyền bị từ chối.
