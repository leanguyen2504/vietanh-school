-- Hoàn tác 0032: bỏ cấp Giám đốc, cấp Hiệu trưởng trở lại theo vai trò Ban Giám hiệu. GIỮ bảng doc_approvers và nhật ký duyệt.
-- Văn bản đang ở cấp Giám đốc chuyển sang cấp kế tiếp; văn bản chỉ có cấp Giám đốc ở cuối thì coi cấp trước đó là cấp cuối.
update public.doc_approvals set
  step = greatest(1, least(step - case when step > array_position(chain, 'director') then 1 else 0 end, cardinality(array_remove(chain, 'director')))),
  chain = case when cardinality(array_remove(chain, 'director')) = 0 then array['owner'] else array_remove(chain, 'director') end
where 'director' = any(chain);
alter table public.doc_approvals drop constraint if exists doc_approvals_chain_check;
alter table public.doc_approvals add constraint doc_approvals_chain_check
  check (cardinality(chain) between 1 and 3 and chain <@ array['head','principal','owner']);
create or replace function app.doc_rank(r public.app_role) returns int
language sql immutable set search_path = '' as $$
  select case r::text when 'head' then 1 when 'principal' then 2 when 'owner' then 3 else 0 end
$$;

create or replace function app.doc_level_rank(l text) returns int
language sql immutable set search_path = '' as $$
  select case l when 'head' then 1 when 'principal' then 2 when 'owner' then 3 else 99 end
$$;

create or replace function app.doc_can_act_level(p_level text, p_dept uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(case p_level
    when 'head' then app.my_role() = 'head' and p_dept is not null and app.my_department_id() = p_dept
    when 'principal' then app.my_role() in ('principal', 'owner', 'admin')
    when 'owner' then app.my_role() in ('owner', 'admin')
    else false end, false)
$$;

create or replace function app.can_view_doc_approval(p_submitter uuid, p_dept uuid, p_chain text[]) returns boolean
language sql stable security definer set search_path = '' as $$
  select app.is_staff() and (
    p_submitter = auth.uid()
    or app.my_role() in ('principal', 'owner', 'admin')
    or ('head' = any(p_chain) and app.doc_can_act_level('head', p_dept))
  )
$$;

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
      when 'principal' then p.role = 'principal'
      when 'owner' then p.role = 'owner'
      else false end;
end $$;

create or replace function public.doc_approval_levels() returns text[]
language sql stable security definer set search_path = '' as $$
  select coalesce(array_agg(l order by app.doc_level_rank(l)), '{}')
  from unnest(array['head','principal','owner']) l
  where app.is_staff()
    and app.doc_level_rank(l) > app.doc_rank(app.my_role())
    and (l <> 'head' or exists (
      select 1 from public.profiles p join public.staff s on s.id = p.staff_id
      where p.is_active and p.role = 'head' and p.id <> auth.uid()
        and s.department_id is not null and s.department_id = app.my_department_id()))
$$;
drop function if exists public.doc_approval_can_act(uuid), app.doc_is_approver(text);
