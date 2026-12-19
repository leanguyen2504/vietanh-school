# Quy tắc bảo mật cho mọi AI coding agent (security-by-design, least privilege)

1. **Không tin client.** Quyền, vai trò, danh tính, cờ trạng thái phải được kiểm tra ở máy chủ/RLS, không dựa vào giao diện hay `user_metadata` (người dùng tự sửa được). Dùng `app_metadata` hoặc cột trong `profiles`.
2. **RLS luôn bật; không thêm quyền rộng hơn** chỉ để hết lỗi "permission denied". Không dùng service-role key trong code chạy ở trình duyệt.
3. **Storage phải nhất quán với bảng dữ liệu:** policy đọc/ghi một tệp phải dẫn về bản ghi sở hữu và quyền xem bản ghi đó.
4. **SECURITY DEFINER:** luôn `set search_path = ''`, kiểm tra người gọi bên trong hàm, `revoke ... from public, anon` rồi chỉ `grant` đúng vai trò cần.
5. **Chuyển hướng:** mọi `next`/`redirect` do người dùng cung cấp phải qua `safeInternalPath()` (src/lib/safe-redirect.ts).
6. **Xuất CSV/Excel:** dùng `toCSV`/`csvEscape` (đã chống formula injection); không tự ghép chuỗi.
7. **Form công khai** phải có giới hạn tốc độ và giới hạn độ dài ở tầng database.
8. **Không ghi bí mật** (key, token, mật khẩu, dữ liệu cá nhân) vào Git, log hay báo cáo.
9. Mỗi thay đổi DB có migration kèm `supabase/rollback/*.down.sql`. Thêm test vào `tests/` cho mọi lỗi bảo mật đã sửa. CI (`.github/workflows/security-ci.yml`) phải xanh trước khi merge.
10. Không xóa dữ liệu; không sửa production trực tiếp khi chưa có test và phương án khôi phục.
