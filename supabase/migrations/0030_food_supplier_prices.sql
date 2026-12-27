-- =====================================================================
-- 0030 · Nhiều nhà cung cấp cho một nguyên liệu
-- - Nguyên liệu (food_ingredients) và định lượng món (dish_ingredients) giữ nguyên khi đổi nhà cung cấp.
-- - food_supplier_prices: mỗi nguyên liệu có nhiều nhà cung cấp, mỗi nơi một giá mới nhất.
-- - food_prices vẫn là giá ĐANG DÙNG để tính chi phí suất ăn. Giá đang dùng luôn tự có trong danh sách nhà cung cấp.
-- - Quyền giống food_prices: xem theo app.can_view_food_cost(), sửa theo app.can_edit_food_cost().
-- Chạy lại an toàn.
-- =====================================================================
create table if not exists public.food_supplier_prices (
  ingredient_id uuid not null references public.food_ingredients(id) on delete cascade,
  supplier text not null check (char_length(supplier) between 1 and 120 and supplier = btrim(supplier)),
  unit_price numeric(12, 2) not null check (unit_price >= 0),
  price_date date,                                              -- ngày báo giá / ngày hóa đơn
  source text check (char_length(source) <= 200),               -- ví dụ: hóa đơn số 123
  updated_by uuid default auth.uid() references public.profiles(id) on delete set null,
  updated_at timestamptz not null default now(),
  primary key (ingredient_id, supplier)
);

drop trigger if exists food_supplier_prices_touch on public.food_supplier_prices;
create trigger food_supplier_prices_touch before update on public.food_supplier_prices
  for each row execute function app.touch_updated_at();

alter table public.food_supplier_prices enable row level security;
revoke all on public.food_supplier_prices from public, anon;
grant select, insert, update, delete on public.food_supplier_prices to authenticated;

drop policy if exists food_supplier_prices_read on public.food_supplier_prices;
create policy food_supplier_prices_read on public.food_supplier_prices for select to authenticated using (app.can_view_food_cost());
drop policy if exists food_supplier_prices_write on public.food_supplier_prices;
create policy food_supplier_prices_write on public.food_supplier_prices for all to authenticated
  using (app.can_edit_food_cost()) with check (app.can_edit_food_cost());

-- Ghi giá đang dùng thì tự thêm / cập nhật vào danh sách nhà cung cấp (chạy bằng quyền người gọi, RLS vẫn áp dụng)
create or replace function app.food_price_to_supplier() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  if nullif(btrim(new.supplier), '') is not null then
    insert into public.food_supplier_prices as s (ingredient_id, supplier, unit_price)
    values (new.ingredient_id, btrim(new.supplier), new.unit_price)
    on conflict (ingredient_id, supplier) do update
      set unit_price = excluded.unit_price, price_date = null, source = null
      where s.unit_price is distinct from excluded.unit_price;   -- giá đổi thì ngày và nguồn cũ không còn đúng
  end if;
  return new;
end $$;

drop trigger if exists food_prices_to_supplier on public.food_prices;
create trigger food_prices_to_supplier after insert or update on public.food_prices
  for each row execute function app.food_price_to_supplier();

insert into public.food_supplier_prices (ingredient_id, supplier, unit_price)
select ingredient_id, btrim(supplier), unit_price from public.food_prices where nullif(btrim(supplier), '') is not null
on conflict do nothing;
