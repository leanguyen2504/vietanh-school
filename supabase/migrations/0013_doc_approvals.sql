-- =====================================================================
-- Trình duyệt văn bản nhiều cấp
-- Cán bộ gửi văn bản → Tổ trưởng / Trưởng bộ phận → Ban Giám hiệu → Chủ đầu tư.
-- - Người gửi chọn cấp duyệt cuối cùng (vd chỉ cần BGH duyệt, hoặc lên tới Chủ đầu tư).
-- - Hệ thống tự bỏ qua các cấp bằng hoặc thấp hơn người gửi, và bỏ qua cấp Tổ trưởng
--   nếu tổ / bộ phận của người gửi chưa có tài khoản Tổ trưởng.
-- - Mỗi cấp: Duyệt (chuyển lên cấp trên), Trả lại để sửa (về người gửi), hoặc Từ chối.
-- - Văn bản gửi kèm: ưu tiên ĐƯỜNG LINK (Google Drive / Docs...). Có thể đính kèm 1 tệp
--   nhỏ (PDF, Word, Excel, tối đa 3 MB) để tiết kiệm dung lượng gói miễn phí.
-- - Mỗi lần chuyển cấp đều gửi thông báo trong hệ thống (chuông thông báo).
-- Chạy sau 0011 (và 0012 nếu có). Chạy lại nhiều lần không lỗi.
-- =====================================================================

-- ---------- 1. Bảng ----------
create table if not exists public.doc_approvals (
  id uuid primary key default gen_random_uuid(),
  title text not null check (length(trim(title)) between 2 and 200),
  doc_type text not null default 'Khác' check (char_length(doc_type) <= 40),
  summary text check (summary is null or char_length(summary) <= 4000),
  link_url text check (link_url is null or (link_url ~* '^https?://' and char_length(link_url) <= 1000)),
  file_path text check (file_path is null or file_path like 'approvals/%'),
  file_name text check (file_name is null or char_length(file_name) <= 200),
  file_size int check (file_size is null or file_size between 1 and 3145728),
  priority public.priority_level not null default 'normal',
  due_date date,
  submitter_id uuid references public.profiles(id) on delete set null,
  department_id uuid references public.departments(id) on delete set null,
  -- Các cấp duyệt theo thứ tự, vd {head,principal,owner}
  chain text[] not null check (cardinality(chain) between 1 and 3 and chain <@ array['head','principal','owner']),
  -- Cấp đang chờ duyệt (đếm từ 1)
  step int not null default 1 check (step >= 1),
  status text not null default 'pending' check (status in ('pending','approved','returned','rejected','withdrawn')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  decided_at timestamptz
);
comment on table public.doc_approvals is 'Trình duyệt văn bản: văn bản đi qua nhiều cấp duyệt (Tổ trưởng → BGH → Chủ đầu tư)';
create index if not exists doc_approvals_submitter_idx on public.doc_approvals(submitter_id, created_at desc);
create index if not exists doc_approvals_status_idx on public.doc_approvals(status, created_at desc);

create table if not exists public.doc_approval_steps (
  id bigint generated always as identity primary key,
  approval_id uuid not null references public.doc_approvals(id) on delete cascade,
  actor_id uuid references public.profiles(id) on delete set null,
  level text,
  action text not null check (action in ('submit','approve','return','reject','withdraw','resubmit')),
  note text check (note is null or char_length(note) <= 2000),
  created_at timestamptz not null default now()
);
create index if not exists doc_approval_steps_idx on public.doc_approval_steps(approval_id, created_at);

drop trigger if exists doc_approvals_touch on public.doc_approvals;
create trigger doc_approvals_touch before update on public.doc_approvals for each row execute function app.touch_updated_at();

alter table public.doc_approvals enable row level security;
alter table public.doc_approval_steps enable row level security;

-- Chỉ đọc trực tiếp; mọi thao tác ghi đi qua các hàm bên dưới.
revoke all on public.doc_approvals, public.doc_approval_steps from anon;
revoke insert, update, delete on public.doc_approvals, public.doc_approval_steps from authenticated;
grant select on public.doc_approvals, public.doc_approval_steps to authenticated;

-- ---------- 2. Hàm phân quyền ----------
-- Thứ bậc: cán bộ = 0, Tổ trưởng = 1, BGH = 2, Chủ đầu tư = 3
create or replace function app.doc_rank(r public.app_role) returns int
language sql immutable set search_path = '' as $$
  select case r::text when 'head' then 1 when 'principal' then 2 when 'owner' then 3 else 0 end
$$;
create or replace function app.doc_level_rank(l text) returns int
language sql immutable set search_path = '' as $$
  select case l when 'head' then 1 when 'principal' then 2 when 'owner' then 3 else 99 end
$$;

-- Người đang đăng nhập có được duyệt ở cấp này không
create or replace function app.doc_can_act_level(p_level text, p_dept uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(case p_level
    when 'head' then app.my_role() = 'head' and p_dept is not null and app.my_department_id() = p_dept
    when 'principal' then app.my_role() in ('principal', 'owner')   -- Chủ đầu tư có quyền như BGH
    when 'owner' then app.my_role() = 'owner'
    else false end, false)
$$;

create or replace function app.can_view_doc_approval(p_submitter uuid, p_dept uuid, p_chain text[]) returns boolean
language sql stable security definer set search_path = '' as $$
  select app.is_staff() and (
    p_submitter = auth.uid()
    or app.my_role() in ('principal', 'owner')
    or ('head' = any(p_chain) and app.doc_can_act_level('head', p_dept))
  )
$$;
grant execute on function app.doc_can_act_level(text, uuid), app.can_view_doc_approval(uuid, uuid, text[]) to authenticated;

drop policy if exists doc_approvals_read on public.doc_approvals;
drop policy if exists doc_approval_steps_read on public.doc_approval_steps;
create policy doc_approvals_read on public.doc_approvals for select to authenticated
  using (app.can_view_doc_approval(submitter_id, department_id, chain));
create policy doc_approval_steps_read on public.doc_approval_steps for select to authenticated
  using (exists (select 1 from public.doc_approvals a where a.id = approval_id));

-- ---------- 3. Thông báo cho người duyệt ở cấp hiện tại ----------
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

create or replace function app.doc_notify_submitter(p_id uuid, p_title text, p_body text) returns void
language sql security definer set search_path = '' as $$
  insert into public.notifications(recipient_id, actor_id, title, body, link, entity, entity_id)
  select a.submitter_id, auth.uid(), p_title, p_body, '/approvals/' || a.id, 'doc_approvals', a.id::text
  from public.doc_approvals a
  where a.id = p_id and a.submitter_id is not null and a.submitter_id is distinct from auth.uid()
$$;
revoke execute on function app.doc_notify_level(uuid), app.doc_notify_submitter(uuid, text, text) from public, anon, authenticated;

-- ---------- 4. Các cấp duyệt có thể chọn cho người đang đăng nhập ----------
-- Trả về các cấp cao hơn người gửi (cấp Tổ trưởng chỉ có khi tổ của người gửi có Tổ trưởng)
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

-- ---------- 5. Gửi văn bản ----------
create or replace function public.doc_approval_submit(
  p_title text, p_doc_type text, p_summary text, p_link text,
  p_file_path text, p_file_name text, p_file_size int,
  p_final text, p_priority text default 'normal', p_due date default null
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  levels text[] := public.doc_approval_levels();
  ch text[];
  new_id uuid;
begin
  if not app.is_staff() then raise exception 'Không có quyền'; end if;
  if not (p_final = any(levels)) then raise exception 'Cấp duyệt cuối cùng không hợp lệ'; end if;
  select array_agg(l order by app.doc_level_rank(l)) into ch
    from unnest(levels) l where app.doc_level_rank(l) <= app.doc_level_rank(p_final);
  if coalesce(nullif(trim(p_link), ''), p_file_path, nullif(trim(p_summary), '')) is null then
    raise exception 'Hãy nhập nội dung, đường link hoặc đính kèm tệp';
  end if;
  if p_file_path is not null and p_file_path not like 'approvals/' || auth.uid()::text || '/%' then
    raise exception 'Tệp đính kèm không hợp lệ';
  end if;
  insert into public.doc_approvals(title, doc_type, summary, link_url, file_path, file_name, file_size,
    priority, due_date, submitter_id, department_id, chain)
  values (trim(p_title), coalesce(nullif(trim(p_doc_type), ''), 'Khác'), nullif(trim(p_summary), ''),
    nullif(trim(p_link), ''), p_file_path, p_file_name, p_file_size,
    coalesce(nullif(p_priority, ''), 'normal')::public.priority_level, p_due, auth.uid(), app.my_department_id(), ch)
  returning id into new_id;
  insert into public.doc_approval_steps(approval_id, actor_id, level, action) values (new_id, auth.uid(), null, 'submit');
  perform app.doc_notify_level(new_id);
  return new_id;
end $$;

-- ---------- 6. Người duyệt xử lý: approve / return / reject ----------
create or replace function public.doc_approval_act(p_id uuid, p_action text, p_note text default null) returns text
language plpgsql security definer set search_path = '' as $$
declare
  a public.doc_approvals;
  lvl text;
  me text;
  note text := nullif(trim(coalesce(p_note, '')), '');
begin
  select * into a from public.doc_approvals where id = p_id for update;
  if a.id is null then raise exception 'Không tìm thấy văn bản'; end if;
  if a.status <> 'pending' then raise exception 'Văn bản này không còn chờ duyệt'; end if;
  lvl := a.chain[a.step];
  if a.submitter_id = auth.uid() or not app.doc_can_act_level(lvl, a.department_id) then
    raise exception 'Bạn không phải người duyệt ở cấp này';
  end if;
  if p_action not in ('approve', 'return', 'reject') then raise exception 'Thao tác không hợp lệ'; end if;
  if p_action in ('return', 'reject') and note is null then raise exception 'Hãy ghi lý do / ý kiến'; end if;
  select coalesce(full_name, email) into me from public.profiles where id = auth.uid();

  insert into public.doc_approval_steps(approval_id, actor_id, level, action, note) values (a.id, auth.uid(), lvl, p_action, note);

  if p_action = 'approve' and a.step < cardinality(a.chain) then
    update public.doc_approvals set step = step + 1 where id = a.id;
    perform app.doc_notify_level(a.id);
    perform app.doc_notify_submitter(a.id, 'Văn bản đã qua 1 cấp duyệt',
      coalesce(me, 'Người duyệt') || ' đã duyệt "' || a.title || '" và chuyển lên cấp tiếp theo.');
    return 'forwarded';
  elsif p_action = 'approve' then
    update public.doc_approvals set status = 'approved', decided_at = now() where id = a.id;
    perform app.doc_notify_submitter(a.id, 'Văn bản đã được duyệt',
      '"' || a.title || '" đã được duyệt ở cấp cuối cùng bởi ' || coalesce(me, 'người duyệt') || '.');
    return 'approved';
  elsif p_action = 'return' then
    update public.doc_approvals set status = 'returned' where id = a.id;
    perform app.doc_notify_submitter(a.id, 'Văn bản bị trả lại để sửa',
      coalesce(me, 'Người duyệt') || ' trả lại "' || a.title || '": ' || note);
    return 'returned';
  else
    update public.doc_approvals set status = 'rejected', decided_at = now() where id = a.id;
    perform app.doc_notify_submitter(a.id, 'Văn bản không được duyệt',
      coalesce(me, 'Người duyệt') || ' không duyệt "' || a.title || '": ' || note);
    return 'rejected';
  end if;
end $$;

-- ---------- 7. Người gửi: sửa và gửi lại (khi bị trả lại) / rút lại ----------
create or replace function public.doc_approval_resubmit(
  p_id uuid, p_title text, p_summary text, p_link text,
  p_file_path text, p_file_name text, p_file_size int, p_note text default null
) returns void
language plpgsql security definer set search_path = '' as $$
declare a public.doc_approvals;
begin
  select * into a from public.doc_approvals where id = p_id for update;
  if a.id is null or a.submitter_id is distinct from auth.uid() then raise exception 'Không có quyền'; end if;
  if a.status <> 'returned' then raise exception 'Chỉ gửi lại được văn bản đã bị trả lại'; end if;
  if p_file_path is not null and p_file_path not like 'approvals/' || auth.uid()::text || '/%' then
    raise exception 'Tệp đính kèm không hợp lệ';
  end if;
  update public.doc_approvals set
    title = coalesce(nullif(trim(p_title), ''), title),
    summary = nullif(trim(p_summary), ''),
    link_url = nullif(trim(p_link), ''),
    file_path = coalesce(p_file_path, file_path),
    file_name = case when p_file_path is not null then p_file_name else file_name end,
    file_size = case when p_file_path is not null then p_file_size else file_size end,
    status = 'pending', step = 1
  where id = a.id;
  if (select coalesce(link_url, file_path, summary) from public.doc_approvals where id = a.id) is null then
    raise exception 'Hãy nhập nội dung, đường link hoặc đính kèm tệp';
  end if;
  insert into public.doc_approval_steps(approval_id, actor_id, action, note)
    values (a.id, auth.uid(), 'resubmit', nullif(trim(coalesce(p_note, '')), ''));
  perform app.doc_notify_level(a.id);
end $$;

create or replace function public.doc_approval_withdraw(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare a public.doc_approvals;
begin
  select * into a from public.doc_approvals where id = p_id for update;
  if a.id is null or a.submitter_id is distinct from auth.uid() then raise exception 'Không có quyền'; end if;
  if a.status not in ('pending', 'returned') then raise exception 'Văn bản đã có kết quả, không rút lại được'; end if;
  update public.doc_approvals set status = 'withdrawn', decided_at = now() where id = a.id;
  insert into public.doc_approval_steps(approval_id, actor_id, action) values (a.id, auth.uid(), 'withdraw');
end $$;

-- Xóa văn bản đã rút lại (người gửi). Trả về đường dẫn tệp để ứng dụng xóa tệp khỏi kho.
create or replace function public.doc_approval_delete(p_id uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare a public.doc_approvals;
begin
  select * into a from public.doc_approvals where id = p_id;
  if a.id is null or a.submitter_id is distinct from auth.uid() then raise exception 'Không có quyền'; end if;
  if a.status <> 'withdrawn' then raise exception 'Chỉ xóa được văn bản đã rút lại'; end if;
  delete from public.doc_approvals where id = a.id;
  return a.file_path;
end $$;

-- Văn bản đang chờ chính tôi duyệt
create or replace function public.doc_approval_inbox() returns setof public.doc_approvals
language sql stable security definer set search_path = '' as $$
  select a.* from public.doc_approvals a
  where a.status = 'pending' and a.submitter_id is distinct from auth.uid()
    and app.doc_can_act_level(a.chain[a.step], a.department_id)
  order by (a.priority = 'urgent') desc, (a.priority = 'high') desc, a.created_at
$$;
create or replace function public.doc_approval_inbox_count() returns int
language sql stable security definer set search_path = '' as $$
  select count(*)::int from public.doc_approval_inbox()
$$;

revoke execute on function public.doc_approval_levels(), public.doc_approval_submit(text, text, text, text, text, text, int, text, text, date),
  public.doc_approval_act(uuid, text, text), public.doc_approval_resubmit(uuid, text, text, text, text, text, int, text),
  public.doc_approval_withdraw(uuid), public.doc_approval_delete(uuid),
  public.doc_approval_inbox(), public.doc_approval_inbox_count() from public, anon;
grant execute on function public.doc_approval_levels(), public.doc_approval_submit(text, text, text, text, text, text, int, text, text, date),
  public.doc_approval_act(uuid, text, text), public.doc_approval_resubmit(uuid, text, text, text, text, text, int, text),
  public.doc_approval_withdraw(uuid), public.doc_approval_delete(uuid),
  public.doc_approval_inbox(), public.doc_approval_inbox_count() to authenticated;

-- ---------- 8. Tệp đính kèm (bucket "documents", thư mục approvals/<mã người gửi>/) ----------
drop policy if exists doc_approvals_storage_insert on storage.objects;
drop policy if exists doc_approvals_storage_read on storage.objects;
create policy doc_approvals_storage_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'documents' and app.is_staff() and name like 'approvals/' || auth.uid()::text || '/%');
create policy doc_approvals_storage_read on storage.objects for select to authenticated
  using (bucket_id = 'documents' and name like 'approvals/%' and exists (
    select 1 from public.doc_approvals a where a.file_path = storage.objects.name));
-- Xóa tệp: chính sách "docs_storage_delete" sẵn có cho phép người tải lên tự xóa tệp của mình.
