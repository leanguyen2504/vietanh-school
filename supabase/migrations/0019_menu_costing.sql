-- =====================================================================
-- 0019 · Thực đơn bán trú: món ăn có ảnh và định lượng, giá nguyên liệu, chi phí suất ăn
-- - Món ăn (dishes) có ảnh, nhóm món, định lượng nguyên liệu cho 1 suất (dish_ingredients).
-- - Thực đơn tuần chia theo ngày × bữa (menu_meals), mỗi bữa gồm nhiều món và số suất.
-- - Giá nguyên liệu (food_prices) và mức thu mỗi suất (meal_budgets) là dữ liệu chi phí:
--   chỉ Chủ đầu tư, Kế toán, Bếp/bán trú (vai trò health, tổ BTB, tổ KT) xem và sửa;
--   Quản trị hệ thống chỉ xem (giống quy tắc 0016). Người khác không đọc được giá.
-- - Website công khai đọc thực đơn đã phát hành qua hàm site_menu (có ảnh, không có giá).
-- Chạy lại an toàn.
-- =====================================================================

-- ---------- Quyền xem / sửa chi phí ----------
create or replace function app.my_department_code() returns text
language sql stable security definer set search_path = '' as $$
  select upper(d.code) from public.departments d where d.id = app.my_department_id()
$$;

create or replace function app.can_view_food_cost() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(app.my_role() in ('owner', 'accountant', 'health', 'admin')
    or (app.is_staff() and app.my_department_code() in ('BTB', 'KT')), false)
$$;

create or replace function app.can_edit_food_cost() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(app.my_role() in ('owner', 'accountant', 'health')
    or (app.is_staff() and app.my_role() <> 'admin' and app.my_department_code() in ('BTB', 'KT')), false)
$$;

create or replace function app.can_edit_menu() returns boolean
language sql stable security definer set search_path = '' as $$
  select app.is_role('admin', 'principal', 'office', 'health')
    or (app.is_staff() and coalesce(app.my_department_code() = 'BTB', false))
$$;

-- ---------- Nguyên liệu ----------
create table if not exists public.food_ingredients (
  id uuid primary key default gen_random_uuid(),
  name text not null unique check (char_length(name) between 1 and 120),
  unit text not null default 'g' check (unit in ('g', 'ml', 'quả', 'cái', 'bó', 'gói', 'hộp')),
  category text check (char_length(category) <= 60),
  note text check (char_length(note) <= 500),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Giá: đơn giá cho mỗi kg (unit g), mỗi lít (unit ml) hoặc mỗi đơn vị (quả, cái…)
create table if not exists public.food_prices (
  ingredient_id uuid primary key references public.food_ingredients(id) on delete cascade,
  unit_price numeric(12, 2) not null check (unit_price >= 0),
  supplier text check (char_length(supplier) <= 120),
  updated_by uuid default auth.uid() references public.profiles(id) on delete set null,
  updated_at timestamptz not null default now()
);

-- ---------- Món ăn ----------
create table if not exists public.dishes (
  id uuid primary key default gen_random_uuid(),
  name text not null unique check (char_length(name) between 1 and 120),
  category text not null default 'Món mặn' check (char_length(category) <= 40),
  description text check (char_length(description) <= 1000),
  image_url text check (image_url is null or image_url ~ '^https?://'),
  kcal int check (kcal is null or kcal between 0 and 5000),
  is_active boolean not null default true,
  created_by uuid default auth.uid() references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.dish_ingredients (
  dish_id uuid not null references public.dishes(id) on delete cascade,
  ingredient_id uuid not null references public.food_ingredients(id) on delete restrict,
  qty numeric(10, 2) not null check (qty > 0),         -- định lượng sống cho 1 suất, theo đơn vị của nguyên liệu
  sort_order int not null default 0,
  primary key (dish_id, ingredient_id)
);

-- ---------- Thực đơn tuần: ngày × bữa ----------
create table if not exists public.menu_meals (
  id uuid primary key default gen_random_uuid(),
  menu_id uuid not null references public.menus(id) on delete cascade,
  day text not null check (day in ('mon', 'tue', 'wed', 'thu', 'fri', 'sat')),
  slot text not null check (slot in ('sang', 'trua', 'chieu')),
  servings int not null default 0 check (servings between 0 and 5000),
  note text check (char_length(note) <= 300),
  unique (menu_id, day, slot)
);

create table if not exists public.menu_meal_dishes (
  meal_id uuid not null references public.menu_meals(id) on delete cascade,
  dish_id uuid not null references public.dishes(id) on delete restrict,
  sort_order int not null default 0,
  primary key (meal_id, dish_id)
);

-- Mức thu (giá bán) mỗi suất theo bữa: để so với chi phí thực phẩm
create table if not exists public.meal_budgets (
  slot text primary key check (slot in ('sang', 'trua', 'chieu')),
  price_per_serving numeric(12, 2) not null check (price_per_serving >= 0),
  updated_by uuid default auth.uid() references public.profiles(id) on delete set null,
  updated_at timestamptz not null default now()
);

do $$ declare t text; begin
  foreach t in array array['food_ingredients', 'food_prices', 'dishes', 'meal_budgets'] loop
    execute format('drop trigger if exists %1$s_touch on public.%1$s', t);
    execute format('create trigger %1$s_touch before update on public.%1$s for each row execute function app.touch_updated_at()', t);
  end loop;
end $$;

create index if not exists dish_ingredients_ing_idx on public.dish_ingredients (ingredient_id);
create index if not exists menu_meal_dishes_dish_idx on public.menu_meal_dishes (dish_id);

-- ---------- RLS ----------
alter table public.food_ingredients enable row level security;
alter table public.food_prices enable row level security;
alter table public.dishes enable row level security;
alter table public.dish_ingredients enable row level security;
alter table public.menu_meals enable row level security;
alter table public.menu_meal_dishes enable row level security;
alter table public.meal_budgets enable row level security;

grant select, insert, update, delete on public.food_ingredients, public.food_prices, public.dishes, public.dish_ingredients,
  public.menu_meals, public.menu_meal_dishes, public.meal_budgets to authenticated;
revoke all on public.food_ingredients, public.food_prices, public.dishes, public.dish_ingredients,
  public.menu_meals, public.menu_meal_dishes, public.meal_budgets from anon;

-- Món ăn, nguyên liệu, định lượng: mọi cán bộ xem; người làm thực đơn sửa
drop policy if exists food_ing_read on public.food_ingredients;
create policy food_ing_read on public.food_ingredients for select to authenticated using (app.is_staff());
drop policy if exists food_ing_write on public.food_ingredients;
create policy food_ing_write on public.food_ingredients for all to authenticated
  using (app.can_edit_menu() or app.can_edit_food_cost()) with check (app.can_edit_menu() or app.can_edit_food_cost());

drop policy if exists dishes_read on public.dishes;
create policy dishes_read on public.dishes for select to authenticated using (app.is_staff());
drop policy if exists dishes_write on public.dishes;
create policy dishes_write on public.dishes for all to authenticated using (app.can_edit_menu()) with check (app.can_edit_menu());

drop policy if exists dish_ing_read on public.dish_ingredients;
create policy dish_ing_read on public.dish_ingredients for select to authenticated using (app.is_staff());
drop policy if exists dish_ing_write on public.dish_ingredients;
create policy dish_ing_write on public.dish_ingredients for all to authenticated using (app.can_edit_menu()) with check (app.can_edit_menu());

-- Chi phí: chỉ Chủ đầu tư, Kế toán, Bếp (Quản trị hệ thống chỉ xem)
drop policy if exists food_prices_read on public.food_prices;
create policy food_prices_read on public.food_prices for select to authenticated using (app.can_view_food_cost());
drop policy if exists food_prices_write on public.food_prices;
create policy food_prices_write on public.food_prices for all to authenticated using (app.can_edit_food_cost()) with check (app.can_edit_food_cost());

drop policy if exists meal_budgets_read on public.meal_budgets;
create policy meal_budgets_read on public.meal_budgets for select to authenticated using (app.can_view_food_cost());
drop policy if exists meal_budgets_write on public.meal_budgets;
create policy meal_budgets_write on public.meal_budgets for all to authenticated using (app.can_edit_food_cost()) with check (app.can_edit_food_cost());

-- Bữa ăn theo tuần: thấy được khi thấy thực đơn tuần đó (RLS của menus quyết định)
drop policy if exists menu_meals_read on public.menu_meals;
create policy menu_meals_read on public.menu_meals for select to authenticated
  using (exists (select 1 from public.menus m where m.id = menu_id));
drop policy if exists menu_meals_write on public.menu_meals;
create policy menu_meals_write on public.menu_meals for all to authenticated using (app.can_edit_menu()) with check (app.can_edit_menu());

drop policy if exists menu_meal_dishes_read on public.menu_meal_dishes;
create policy menu_meal_dishes_read on public.menu_meal_dishes for select to authenticated
  using (exists (select 1 from public.menu_meals mm where mm.id = meal_id));
drop policy if exists menu_meal_dishes_write on public.menu_meal_dishes;
create policy menu_meal_dishes_write on public.menu_meal_dishes for all to authenticated using (app.can_edit_menu()) with check (app.can_edit_menu());

-- Bếp (tổ BTB) cũng được nhập thực đơn tuần như nhân viên y tế / bán trú
drop policy if exists menus_insert on public.menus;
create policy menus_insert on public.menus for insert to authenticated with check (app.can_edit_menu());
drop policy if exists menus_update on public.menus;
create policy menus_update on public.menus for update to authenticated using (app.can_edit_menu()) with check (app.can_edit_menu());
drop policy if exists menus_read on public.menus;
create policy menus_read on public.menus for select to authenticated
  using (status = 'published' or app.can_edit_menu() or app.can_view_food_cost());

-- ---------- Website công khai: thực đơn đã phát hành, có ảnh, không có giá ----------
create or replace function public.site_menu(p_week date default null)
returns jsonb
language sql stable security definer set search_path = '' as $$
  with m as (
    select * from public.menus
    where status = 'published'
      and (case when p_week is null
                then week_start <= (now() at time zone 'Asia/Ho_Chi_Minh')::date
                else week_start = p_week end)
    order by week_start desc
    limit 1
  )
  select jsonb_build_object(
    'week_start', m.week_start,
    'note', m.note,
    'items', m.items,
    'meals', coalesce((
      select jsonb_agg(jsonb_build_object(
        'day', mm.day, 'slot', mm.slot,
        'dishes', coalesce((
          select jsonb_agg(jsonb_build_object(
            'name', d.name, 'category', d.category, 'description', d.description, 'image_url', d.image_url, 'kcal', d.kcal
          ) order by md.sort_order)
          from public.menu_meal_dishes md join public.dishes d on d.id = md.dish_id
          where md.meal_id = mm.id), '[]'::jsonb)
      ))
      from public.menu_meals mm where mm.menu_id = m.id), '[]'::jsonb),
    'weeks', (select coalesce(jsonb_agg(w.week_start order by w.week_start desc), '[]'::jsonb)
              from (select week_start from public.menus where status = 'published'
                    and week_start <= (now() at time zone 'Asia/Ho_Chi_Minh')::date + 7
                    order by week_start desc limit 12) w)
  )
  from m
$$;
revoke all on function public.site_menu(date) from public;
grant execute on function public.site_menu(date) to anon, authenticated;

-- ---------- Dữ liệu mẫu: nguyên liệu và món thường dùng (chưa có giá) ----------
insert into public.food_ingredients (name, unit, category) values
  ('Gạo tẻ', 'g', 'Ngũ cốc'), ('Thịt lợn nạc vai', 'g', 'Thịt'), ('Thịt gà', 'g', 'Thịt'), ('Thịt bò', 'g', 'Thịt'),
  ('Cá basa phi lê', 'g', 'Cá, hải sản'), ('Tôm', 'g', 'Cá, hải sản'), ('Trứng gà', 'quả', 'Trứng, sữa'),
  ('Đậu phụ', 'g', 'Đậu'), ('Bí đỏ', 'g', 'Rau củ'), ('Cà rốt', 'g', 'Rau củ'), ('Khoai tây', 'g', 'Rau củ'),
  ('Rau cải', 'g', 'Rau củ'), ('Rau muống', 'g', 'Rau củ'), ('Bắp cải', 'g', 'Rau củ'), ('Su su', 'g', 'Rau củ'),
  ('Cà chua', 'g', 'Rau củ'), ('Hành lá, rau thơm', 'g', 'Gia vị'), ('Dầu ăn', 'ml', 'Gia vị'), ('Nước mắm', 'ml', 'Gia vị'),
  ('Muối, hạt nêm', 'g', 'Gia vị'), ('Sữa chua', 'hộp', 'Trứng, sữa'), ('Chuối', 'quả', 'Hoa quả'), ('Dưa hấu', 'g', 'Hoa quả')
on conflict (name) do nothing;
