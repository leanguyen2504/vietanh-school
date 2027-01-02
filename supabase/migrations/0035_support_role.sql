-- =====================================================================
-- Vai trò "Nhân viên phục vụ" (support) cho tạp vụ, bảo vệ.
-- - Là cán bộ: lịch, thông báo, tin nhắn, việc được giao, văn bản. Không xem học sinh, điểm danh, tài chính.
-- - Chung tổ với bếp (BTB) nhưng KHÔNG sửa thực đơn, không xem hay sửa giá thực phẩm.
-- So sánh bằng ::text vì giá trị enum mới chưa dùng được trong cùng giao dịch vừa thêm nó.
-- Chạy sau 0034. Chạy lại nhiều lần không lỗi. Hoàn tác: supabase/rollback/0035_support_role.down.sql
-- =====================================================================

alter type public.app_role add value if not exists 'support' before 'parent';

create or replace function app.can_view_food_cost()
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce(app.my_role() in ('owner', 'accountant', 'health', 'admin')
    or (app.is_staff() and app.my_role()::text <> 'support' and app.my_department_code() in ('BTB', 'KT')), false)
$$;

create or replace function app.can_edit_food_cost()
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce(app.my_role() in ('owner', 'admin', 'accountant', 'health')
    or (app.is_staff() and app.my_role()::text <> 'support' and app.my_department_code() in ('BTB', 'KT')), false)
$$;

create or replace function app.can_edit_menu()
returns boolean language sql stable security definer set search_path = '' as $$
  select app.is_role('admin', 'principal', 'office', 'health')
    or (app.is_staff() and app.my_role()::text <> 'support' and coalesce(app.my_department_code() = 'BTB', false))
$$;
