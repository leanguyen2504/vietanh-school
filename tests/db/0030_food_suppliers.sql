-- Kiểm thử nhiều nhà cung cấp (0030): đồng bộ giá đang dùng, đúng quyền. Dữ liệu giả, hoàn tác khi xong.
\set ON_ERROR_STOP 1
\set QUIET 1
begin;
grant usage on schema public, app to anon, authenticated;
delete from auth.users;
insert into auth.users(id, email) values
 ('00000000-0000-0000-0000-0000000000e1', 's-acc@test.invalid'),
 ('00000000-0000-0000-0000-0000000000e2', 's-teacher@test.invalid');
update public.profiles set role = 'accountant', is_active = true where id = '00000000-0000-0000-0000-0000000000e1';
update public.profiles set role = 'teacher', is_active = true where id = '00000000-0000-0000-0000-0000000000e2';
insert into public.food_ingredients(id, name) values ('00000000-0000-0000-0000-0000000000e9', 'Nguyên liệu thử');
do $$
declare ing uuid := '00000000-0000-0000-0000-0000000000e9'; n int;
begin
  if has_table_privilege('anon', 'public.food_supplier_prices', 'select') then raise exception 'FAIL: anon đọc được giá'; end if;
  set local role authenticated;
  perform set_config('request.uid', '00000000-0000-0000-0000-0000000000e1', true);
  insert into public.food_prices(ingredient_id, unit_price, supplier) values (ing, 100, ' NCC A ');
  insert into public.food_supplier_prices(ingredient_id, supplier, unit_price, price_date) values (ing, 'NCC B', 90, '2026-05-31');
  update public.food_prices set supplier = 'NCC B', unit_price = 90 where ingredient_id = ing;
  select count(*) into n from public.food_supplier_prices where ingredient_id = ing
    and ((supplier = 'NCC A' and unit_price = 100) or (supplier = 'NCC B' and unit_price = 90 and price_date = '2026-05-31'));
  if n <> 2 then raise exception 'FAIL: đổi nhà cung cấp làm mất hoặc sai giá (%)', n; end if;
  update public.food_prices set unit_price = 95 where ingredient_id = ing;
  if not exists (select 1 from public.food_supplier_prices where supplier = 'NCC B' and unit_price = 95 and price_date is null) then
    raise exception 'FAIL: giá mới không đồng bộ'; end if;
  perform set_config('request.uid', '00000000-0000-0000-0000-0000000000e2', true);
  select count(*) into n from public.food_supplier_prices;
  if n <> 0 then raise exception 'FAIL: giáo viên xem được giá'; end if;
  begin
    insert into public.food_supplier_prices(ingredient_id, supplier, unit_price) values (ing, 'NCC C', 1);
    raise exception 'FAIL: giáo viên ghi được giá';
  exception when insufficient_privilege then null; end;
end $$;
rollback;
\echo 'PASS food_suppliers'
