-- =====================================================================
-- Trình duyệt văn bản: Hiệu trưởng → Giám đốc → Chủ đầu tư (Hội đồng quản trị)
-- - Thêm cấp "director" (Giám đốc) giữa Hiệu trưởng và Chủ đầu tư.
-- - Chỉ định đúng người duyệt cấp Hiệu trưởng và Giám đốc (bảng doc_approvers, theo hồ sơ nhân sự).
--   Cấp Hiệu trưởng chưa chỉ định ai thì như cũ: cả Ban Giám hiệu duyệt được.
--   Đã chỉ định thì Chủ đầu tư không duyệt thay cấp dưới. Quản trị hệ thống giữ quyền xử lý mọi cấp (0022).
-- Chạy sau 0031. Chạy lại nhiều lần không lỗi. Không chứa tên người: việc chỉ định làm riêng.
-- =====================================================================
create table if not exists public.doc_approvers (
  level text not null check (level in ('principal', 'director')),
  staff_id uuid not null references public.staff(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (level, staff_id)
);
comment on table public.doc_approvers is 'Người được chỉ định duyệt văn bản ở cấp Hiệu trưởng, Giám đốc';
alter table public.doc_approvers enable row level security;
revoke all on public.doc_approvers from public, anon, authenticated;
grant select, insert, delete on public.doc_approvers to authenticated;
drop policy if exists doc_approvers_read on public.doc_approvers;
drop policy if exists doc_approvers_insert on public.doc_approvers;
drop policy if exists doc_approvers_delete on public.doc_approvers;
create policy doc_approvers_read on public.doc_approvers for select to authenticated using (app.is_staff());
create policy doc_approvers_insert on public.doc_approvers for insert to authenticated with check (app.my_role() = 'admin');
create policy doc_approvers_delete on public.doc_approvers for delete to authenticated using (app.my_role() = 'admin');

alter table public.doc_approvals drop constraint if exists doc_approvals_chain_check;
alter table public.doc_approvals add constraint doc_approvals_chain_check
  check (cardinality(chain) between 1 and 4 and chain <@ array['head','principal','director','owner']);

-- Thứ bậc: cán bộ 0, Tổ trưởng 1, Hiệu trưởng / BGH 2, Giám đốc 3, Chủ đầu tư 4
create or replace function app.doc_rank(r public.app_role) returns int
language sql immutable set search_path = '' as $$
  select case r::text when 'head' then 1 when 'principal' then 2 when 'owner' then 4 else 0 end
$$;
create or replace function app.doc_level_rank(l text) returns int
language sql immutable set search_path = '' as $$
  select case l when 'head' then 1 when 'principal' then 2 when 'director' then 3 when 'owner' then 4 else 99 end
$$;

-- Người đang đăng nhập có được chỉ định ở cấp này không
create or replace function app.doc_is_approver(p_level text) returns boolean
language sql stable security definer set search_path = '' as $$
  select app.is_staff() and exists (
    select 1 from public.doc_approvers d where d.level = p_level and d.staff_id = app.my_staff_id())
$$;

create or replace function app.doc_can_act_level(p_level text, p_dept uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(case p_level
    when 'head' then app.my_role() = 'head' and p_dept is not null and app.my_department_id() = p_dept
    when 'principal' then app.my_role() = 'admin' or app.doc_is_approver('principal')
      or (app.my_role() in ('principal', 'owner') and not exists (select 1 from public.doc_approvers d where d.level = 'principal'))
    when 'director' then app.my_role() = 'admin' or app.doc_is_approver('director')
    when 'owner' then app.my_role() in ('owner', 'admin')
    else false end, false)
$$;

create or replace function app.can_view_doc_approval(p_submitter uuid, p_dept uuid, p_chain text[]) returns boolean
language sql stable security definer set search_path = '' as $$
  select app.is_staff() and (
    p_submitter = auth.uid()
    or app.my_role() in ('principal', 'owner', 'admin')
    or ('head' = any(p_chain) and app.doc_can_act_level('head', p_dept))
    or ('principal' = any(p_chain) and app.doc_is_approver('principal'))
    or ('director' = any(p_chain) and app.doc_is_approver('director'))
  )
$$;
revoke execute on function app.doc_is_approver(text) from public, anon;
grant execute on function app.doc_is_approver(text) to authenticated;

create or replace function app.doc_notify_level(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  a public.doc_approvals;
  lvl text;
  who text;
begin
  select * into a from public.doc_approvals where id = p_id;
  lvl := a.chain[a.step];
  select coalesce(full_name, email, 'Một cán bộ') into who from public.profiles where id = a.submitter_id;
  insert into public.notifications(recipient_id, actor_id, title, body, link, entity, entity_id)
  select p.id, auth.uid(),
         'Văn bản chờ bạn duyệt',
         coalesce(who, 'Một cán bộ') || ' trình văn bản: ' || a.title
           || case when a.step > 1 then ' (đã qua ' || (a.step - 1) || ' cấp duyệt)' else '' end || '.',
         '/approvals/' || a.id, 'doc_approvals', a.id::text
  from public.profiles p
  left join public.staff s on s.id = p.staff_id
  where p.is_active and p.id is distinct from a.submitter_id
    and case lvl
      when 'head' then p.role = 'head' and s.department_id = a.department_id
      when 'principal' then case when exists (select 1 from public.doc_approvers d where d.level = 'principal')
        then exists (select 1 from public.doc_approvers d where d.level = 'principal' and d.staff_id = p.staff_id)
        else p.role = 'principal' end
      when 'director' then exists (select 1 from public.doc_approvers d where d.level = 'director' and d.staff_id = p.staff_id)
      when 'owner' then p.role = 'owner'
      else false end;
end $$;
revoke execute on function app.doc_notify_level(uuid) from public, anon, authenticated;

-- Các cấp cao hơn người gửi. Cấp Giám đốc chỉ có khi đã chỉ định người duyệt.
create or replace function public.doc_approval_levels() returns text[]
language sql stable security definer set search_path = '' as $$
  select coalesce(array_agg(l order by app.doc_level_rank(l)), '{}')
  from unnest(array['head','principal','director','owner']) l
  where app.is_staff()
    and app.doc_level_rank(l) > greatest(app.doc_rank(app.my_role()),
      case when app.doc_is_approver('director') then 3 when app.doc_is_approver('principal') then 2 else 0 end)
    and (l <> 'director' or exists (select 1 from public.doc_approvers d where d.level = 'director'))
    and (l <> 'head' or exists (
      select 1 from public.profiles p join public.staff s on s.id = p.staff_id
      where p.is_active and p.role = 'head' and p.id <> auth.uid()
        and s.department_id is not null and s.department_id = app.my_department_id()))
$$;

-- Trang chi tiết hỏi database xem có hiện nút duyệt không (không chép lại quy tắc ở giao diện)
create or replace function public.doc_approval_can_act(p_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.doc_approvals a
    where a.id = p_id and a.status = 'pending' and a.submitter_id is distinct from auth.uid()
      and app.doc_can_act_level(a.chain[a.step], a.department_id))
$$;
revoke execute on function public.doc_approval_levels(), public.doc_approval_can_act(uuid) from public, anon;
grant execute on function public.doc_approval_levels(), public.doc_approval_can_act(uuid) to authenticated;
