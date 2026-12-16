-- 0023: Trang công khai /thuc-don — trả thêm bảng ảnh món theo tên (dish_images)
-- để khung "Thực đơn hôm nay" hiện ảnh nhỏ kể cả khi thực đơn tuần soạn dạng chữ.
-- Chỉ thêm tên + ảnh món (vốn đã công khai qua meals), không có giá.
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
                    order by week_start desc limit 12) w),
    -- Ảnh món theo tên (chữ thường) để thực đơn soạn dạng chữ vẫn hiện được ảnh
    'dish_images', (select coalesce(jsonb_object_agg(k, img), '{}'::jsonb) from (
        select distinct on (lower(trim(d.name))) lower(trim(d.name)) k, d.image_url img
        from public.dishes d where d.is_active and d.image_url is not null and d.image_url <> ''
        order by lower(trim(d.name))) x)
  )
  from m
$$;
revoke all on function public.site_menu(date) from public;
grant execute on function public.site_menu(date) to anon, authenticated;
