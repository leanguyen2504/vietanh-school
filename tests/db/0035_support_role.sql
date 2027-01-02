-- Kiểm thử vai trò Nhân viên phục vụ (0035): chung tổ bếp nhưng không có quyền thực đơn, giá, học sinh. Dữ liệu giả, hoàn tác khi xong.
\set ON_ERROR_STOP 1
\set QUIET 1
begin;
grant usage on schema public, app to anon, authenticated;
delete from auth.users;
insert into auth.users(id, email) values
 ('00000000-0000-0000-0000-000000003501', 's-support@test.invalid'),
 ('00000000-0000-0000-0000-000000003502', 's-kitchen@test.invalid');
insert into public.departments(id, code, name) values ('00000000-0000-0000-0000-000000003509', 'BTB', 'Tổ Bếp thử')
  on conflict (code) do nothing;
insert into public.staff(id, code, full_name, department_id)
 select v.id::uuid, v.code, 'Người thử', d.id from public.departments d,
  (values ('00000000-0000-0000-0000-000000003511', 'NV-93501'), ('00000000-0000-0000-0000-000000003512', 'NV-93502')) v(id, code)
 where d.code = 'BTB';
update public.profiles set role = 'support', is_active = true, must_change_password = false, staff_id = '00000000-0000-0000-0000-000000003511' where id = '00000000-0000-0000-0000-000000003501';
update public.profiles set role = 'health', is_active = true, must_change_password = false, staff_id = '00000000-0000-0000-0000-000000003512' where id = '00000000-0000-0000-0000-000000003502';
do $$
begin
  set local role authenticated;
  perform set_config('request.uid', '00000000-0000-0000-0000-000000003501', true);
  if not app.is_staff() or app.my_department_code() is distinct from 'BTB' then raise exception 'FAIL: dữ liệu thử sai'; end if;
  if app.can_edit_menu() or app.can_view_food_cost() or app.can_edit_food_cost() then raise exception 'FAIL: phục vụ có quyền thực đơn hoặc giá'; end if;
  if app.is_school_wide() or app.can_manage_students() or app.is_leadership() or app.can_view_student(gen_random_uuid()) then raise exception 'FAIL: phục vụ xem được học sinh'; end if;
  begin
    insert into public.dishes(name, category) values ('Món thử', 'Canh');
    raise exception 'FAIL: phục vụ thêm được món';
  exception when insufficient_privilege then null; end;
  perform set_config('request.uid', '00000000-0000-0000-0000-000000003502', true);
  if not (app.can_edit_menu() and app.can_view_food_cost() and app.can_edit_food_cost()) then raise exception 'FAIL: bếp mất quyền thực đơn, giá'; end if;
end $$;
rollback;
\echo 'PASS support_role'
