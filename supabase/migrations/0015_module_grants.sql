-- =====================================================================
-- Thẻ menu bổ sung theo từng người.
-- Thanh menu bên trái hiện thẻ theo tổ/bộ phận (xem src/lib/roles.ts: UNIT_MODULES).
-- Bảng này cho Quản trị hệ thống / Chủ đầu tư bật thêm thẻ cho từng người,
-- ví dụ người làm truyền thông thấy "Truyền thông", người làm tuyển dụng thấy "Tuyển dụng".
-- Thẻ bổ sung chỉ có tác dụng khi vai trò của người đó vẫn được phép dùng mục ấy.
-- Chạy sau 0014. Chạy lại nhiều lần không lỗi.
-- =====================================================================

create table if not exists public.profile_modules (
  profile_id uuid not null references public.profiles(id) on delete cascade,
  module text not null check (module in ('website', 'recruitment', 'menus', 'students', 'classes', 'staff', 'attendance', 'reports')),
  added_by uuid default auth.uid() references public.profiles(id) on delete set null,
  added_at timestamptz not null default now(),
  primary key (profile_id, module)
);
alter table public.profile_modules enable row level security;
revoke all on public.profile_modules from anon;
grant select, insert, delete on public.profile_modules to authenticated;

drop policy if exists profile_modules_read on public.profile_modules;
create policy profile_modules_read on public.profile_modules for select to authenticated
  using (profile_id = auth.uid() or app.is_role('admin', 'owner'));

drop policy if exists profile_modules_write on public.profile_modules;
create policy profile_modules_write on public.profile_modules for all to authenticated
  using (app.is_role('admin', 'owner')) with check (app.is_role('admin', 'owner'));

drop trigger if exists profile_modules_audit on public.profile_modules;
create trigger profile_modules_audit after insert or update or delete on public.profile_modules
  for each row execute function app.audit_row();

-- Giữ nguyên thẻ cho người đang làm Marketing / Truyền thông / Tuyển sinh ở Tổ Văn phòng:
-- bật sẵn "Truyền thông" và "Tuyển dụng" để họ không mất thẻ sau khi menu được lọc.
insert into public.profile_modules(profile_id, module, added_by)
select p.id, m.module, null
from public.profiles p
join public.staff s on s.id = p.staff_id
cross join (values ('website'), ('recruitment')) as m(module)
where p.role = 'office'
  and (s.position ilike '%marketing%' or s.position ilike '%truyền thông%' or s.position ilike '%tuyển sinh%')
on conflict do nothing;
