-- =====================================================================
-- Số lượng người dùng Cổng quản trị (25/12/2026)
-- Hàm chỉ trả SỐ TỔNG HỢP, không trả tên, email hay thời điểm đăng nhập của từng người.
-- Chỉ Chủ đầu tư và Quản trị hệ thống gọi được (app.is_owner()).
-- Lần hoạt động gần nhất = lần đăng nhập hoặc lần làm mới phiên gần nhất, tùy mốc nào muộn hơn.
-- =====================================================================

create or replace function public.user_stats() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  result jsonb;
begin
  if not app.is_owner() then
    raise exception 'Bạn không có quyền xem số lượng người dùng.' using errcode = '42501';
  end if;

  with u as (
    select p.role::text as role,
           (p.is_active and p.role is not null) as usable,
           p.created_at,
           -- auth.sessions.refreshed_at là timestamp không múi giờ, lưu theo UTC
           greatest(a.last_sign_in_at, (select max(s.refreshed_at) at time zone 'utc' from auth.sessions s where s.user_id = a.id)) as last_seen
    from public.profiles p
    join auth.users a on a.id = p.id
  )
  select jsonb_build_object(
    'total', count(*),
    'usable', count(*) filter (where usable),
    'never_signed_in', count(*) filter (where last_seen is null),
    'active_7d', count(*) filter (where last_seen > now() - interval '7 days'),
    'active_30d', count(*) filter (where last_seen > now() - interval '30 days'),
    'new_30d', count(*) filter (where created_at > now() - interval '30 days'),
    'by_role', coalesce((
      select jsonb_agg(jsonb_build_object('role', r.role, 'count', r.n) order by r.n desc, r.role)
      from (select role, count(*) as n from u group by role) r), '[]'::jsonb)
  ) into result from u;

  return result;
end $$;

revoke all on function public.user_stats() from public, anon;
grant execute on function public.user_stats() to authenticated;
