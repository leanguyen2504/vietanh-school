-- Hoàn tác 0035. Postgres không xóa được giá trị enum nên 'support' còn trong kiểu app_role nhưng không dùng.
-- Dừng lại nếu còn người mang vai trò này: hoàn tác lúc đó sẽ mở quyền thực đơn và giá cho họ.
do $$ begin
  if exists (select 1 from public.profiles where role::text = 'support') then
    raise exception 'Còn tài khoản Nhân viên phục vụ: đổi vai trò của họ trước khi hoàn tác';
  end if;
end $$;

create or replace function app.can_view_food_cost()
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce(app.my_role() in ('owner', 'accountant', 'health', 'admin')
    or (app.is_staff() and app.my_department_code() in ('BTB', 'KT')), false)
$$;

create or replace function app.can_edit_food_cost()
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce(app.my_role() in ('owner', 'admin', 'accountant', 'health')
    or (app.is_staff() and app.my_department_code() in ('BTB', 'KT')), false)
$$;

create or replace function app.can_edit_menu()
returns boolean language sql stable security definer set search_path = '' as $$
  select app.is_role('admin', 'principal', 'office', 'health')
    or (app.is_staff() and coalesce(app.my_department_code() = 'BTB', false))
$$;
