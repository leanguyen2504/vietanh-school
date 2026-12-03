-- =====================================================================
-- Lịch: mọi cán bộ đăng ký lịch, mời đồng nghiệp tham gia (nhận/từ chối),
-- kiểm tra trùng lịch và tìm giờ trống chung.
-- Chạy sau 0007 (và 0008 nếu có). Chạy lại nhiều lần không lỗi.
-- =====================================================================

-- ---------- 1. Bổ sung cột cho bảng events ----------
alter table public.events add column if not exists kind text not null default 'work';
alter table public.events add column if not exists visibility text not null default 'public';
alter table public.events add column if not exists updated_at timestamptz not null default now();

do $$ begin
  alter table public.events add constraint events_kind_ok
    check (kind in ('meeting', 'work', 'school', 'personal', 'leadership'));
exception when duplicate_object then null; end $$;
do $$ begin
  alter table public.events add constraint events_visibility_ok check (visibility in ('public', 'private'));
exception when duplicate_object then null; end $$;

comment on column public.events.kind is 'meeting = Họp, work = Công tác, school = Sự kiện trường, personal = Việc cá nhân, leadership = Lịch Ban Giám hiệu';
comment on column public.events.visibility is 'public = mọi cán bộ thấy; private = chỉ người tạo và người được mời thấy (người khác chỉ thấy "Bận")';

drop trigger if exists events_touch on public.events;
create trigger events_touch before update on public.events for each row execute function app.touch_updated_at();
create index if not exists events_end_idx on public.events(end_at);

-- ---------- 2. Người tham gia (lời mời) ----------
create table if not exists public.event_attendees (
  event_id uuid not null references public.events(id) on delete cascade,
  profile_id uuid not null references public.profiles(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'accepted', 'declined')),
  note text check (length(note) <= 500),
  invited_by uuid references public.profiles(id) on delete set null default auth.uid(),
  responded_at timestamptz,
  created_at timestamptz not null default now(),
  primary key (event_id, profile_id)
);
create index if not exists event_attendees_profile_idx on public.event_attendees(profile_id, status);
alter table public.event_attendees enable row level security;
grant select, insert, update, delete on public.event_attendees to authenticated;

-- ---------- 3. Hàm phân quyền (security definer để tránh đệ quy RLS) ----------
create or replace function app.is_event_attendee(p_event uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.event_attendees a where a.event_id = p_event and a.profile_id = auth.uid())
$$;

create or replace function app.can_see_event(p_event uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select app.is_staff() and (
    exists (select 1 from public.events e where e.id = p_event and (e.visibility = 'public' or e.created_by = auth.uid()))
    or app.is_event_attendee(p_event))
$$;

create or replace function app.can_edit_event(p_event uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select app.is_staff() and exists (
    select 1 from public.events e where e.id = p_event and (e.created_by = auth.uid() or app.is_leadership()))
$$;

grant execute on function app.is_event_attendee(uuid), app.can_see_event(uuid), app.can_edit_event(uuid) to authenticated;

-- ---------- 4. RLS bảng events: mọi cán bộ đều đăng ký được lịch ----------
drop policy if exists events_read on public.events;
drop policy if exists events_write on public.events;
drop policy if exists events_update on public.events;
drop policy if exists events_delete on public.events;

create policy events_read on public.events for select to authenticated
  using (app.is_staff() and (visibility = 'public' or created_by = auth.uid() or app.is_event_attendee(id)));
create policy events_write on public.events for insert to authenticated
  with check (app.is_staff() and created_by = auth.uid()
              and (kind <> 'leadership' or app.is_role('admin', 'principal')));
create policy events_update on public.events for update to authenticated
  using (app.is_staff() and (app.is_leadership() or created_by = auth.uid()))
  with check (app.is_staff() and (app.is_leadership() or created_by = auth.uid())
              and (kind <> 'leadership' or app.is_role('admin', 'principal')));
create policy events_delete on public.events for delete to authenticated
  using (app.is_staff() and (app.is_leadership() or created_by = auth.uid()));

-- ---------- 5. RLS người tham gia ----------
drop policy if exists event_attendees_read on public.event_attendees;
drop policy if exists event_attendees_insert on public.event_attendees;
drop policy if exists event_attendees_update on public.event_attendees;
drop policy if exists event_attendees_delete on public.event_attendees;

create policy event_attendees_read on public.event_attendees for select to authenticated
  using (profile_id = auth.uid() or app.can_see_event(event_id));
-- Người tạo lịch (hoặc BGH) mời người khác; người tạo tự thêm mình là "đã nhận".
create policy event_attendees_insert on public.event_attendees for insert to authenticated
  with check (app.can_edit_event(event_id) and (status = 'pending' or profile_id = auth.uid()));
-- Người được mời trả lời; người tạo lịch được mời lại (đặt về "chờ").
create policy event_attendees_update on public.event_attendees for update to authenticated
  using (profile_id = auth.uid() or app.can_edit_event(event_id))
  with check (profile_id = auth.uid() or app.can_edit_event(event_id));
create policy event_attendees_delete on public.event_attendees for delete to authenticated
  using (app.can_edit_event(event_id));

-- Người được mời chỉ đổi được trạng thái và lời nhắn của chính mình.
create or replace function app.guard_attendee() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.event_id <> old.event_id or new.profile_id <> old.profile_id then
    raise exception 'Không được đổi lịch hoặc người tham gia';
  end if;
  if auth.uid() is not null and new.profile_id = auth.uid() then
    new.responded_at := now();
  elsif auth.uid() is not null then
    -- Người tạo lịch chỉ được mời lại (đưa về trạng thái chờ), không trả lời thay người khác.
    if new.status <> old.status and new.status <> 'pending' then
      raise exception 'Chỉ người được mời mới trả lời được lời mời';
    end if;
    new.note := old.note;
    if new.status = 'pending' then new.responded_at := null; end if;
  end if;
  return new;
end $$;
drop trigger if exists event_attendees_guard on public.event_attendees;
create trigger event_attendees_guard before update on public.event_attendees for each row execute function app.guard_attendee();

-- ---------- 6. Thông báo trong hệ thống ----------
create or replace function app.vn_time(t timestamptz) returns text
language sql immutable set search_path = '' as $$
  select to_char(t at time zone 'Asia/Ho_Chi_Minh', 'HH24:MI DD/MM/YYYY')
$$;

-- Mời → báo người được mời. Trả lời → báo người tạo lịch.
create or replace function app.notify_attendee() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  ev record;
  actor text;
begin
  select id, title, start_at, created_by into ev from public.events where id = new.event_id;
  if ev.id is null then return new; end if;
  select coalesce(full_name, email) into actor from public.profiles where id = auth.uid();

  if tg_op = 'INSERT' or (new.status = 'pending' and old.status <> 'pending') then
    if new.profile_id is distinct from auth.uid() then
      insert into public.notifications(recipient_id, actor_id, title, body, link, entity, entity_id)
      values (new.profile_id, auth.uid(), 'Lời mời tham gia lịch',
              coalesce(actor, 'Một đồng nghiệp') || ' mời bạn: ' || ev.title || ' (' || app.vn_time(ev.start_at) || ').',
              '/events/' || ev.id, 'events', ev.id::text);
    end if;
  elsif new.status <> old.status and new.profile_id = auth.uid() and ev.created_by is distinct from auth.uid() and ev.created_by is not null then
    insert into public.notifications(recipient_id, actor_id, title, body, link, entity, entity_id)
    values (ev.created_by, auth.uid(),
            case new.status when 'accepted' then 'Đồng nghiệp đã nhận lời mời' else 'Đồng nghiệp đã từ chối lời mời' end,
            coalesce(actor, 'Một đồng nghiệp') || case new.status when 'accepted' then ' sẽ tham gia: ' else ' không tham gia: ' end
              || ev.title || coalesce('. Lời nhắn: ' || new.note, '') || '.',
            '/events/' || ev.id, 'events', ev.id::text);
  end if;
  return new;
end $$;
drop trigger if exists event_attendees_notify on public.event_attendees;
create trigger event_attendees_notify after insert or update on public.event_attendees
  for each row execute function app.notify_attendee();

-- Đổi giờ/địa điểm hoặc hủy lịch → báo những người đang tham gia.
create or replace function app.notify_event_change() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  actor text;
begin
  select coalesce(full_name, email) into actor from public.profiles where id = auth.uid();
  if tg_op = 'DELETE' then
    insert into public.notifications(recipient_id, actor_id, title, body, link, entity, entity_id)
    select a.profile_id, auth.uid(), 'Lịch đã bị hủy',
           coalesce(actor, 'Người tạo lịch') || ' đã hủy: ' || old.title || ' (' || app.vn_time(old.start_at) || ').',
           '/events?d=' || to_char(old.start_at at time zone 'Asia/Ho_Chi_Minh', 'YYYY-MM-DD'), 'events', old.id::text
    from public.event_attendees a
    where a.event_id = old.id and a.status <> 'declined' and a.profile_id is distinct from auth.uid();
    return old;
  end if;
  if new.start_at is distinct from old.start_at or new.end_at is distinct from old.end_at or new.location is distinct from old.location then
    insert into public.notifications(recipient_id, actor_id, title, body, link, entity, entity_id)
    select a.profile_id, auth.uid(), 'Lịch đã thay đổi',
           coalesce(actor, 'Người tạo lịch') || ' đã đổi: ' || new.title || ' → ' || app.vn_time(new.start_at)
             || coalesce(' tại ' || new.location, '') || '.',
           '/events/' || new.id, 'events', new.id::text
    from public.event_attendees a
    where a.event_id = new.id and a.status <> 'declined' and a.profile_id is distinct from auth.uid();
  end if;
  return new;
end $$;
drop trigger if exists events_notify_change on public.events;
create trigger events_notify_change after update on public.events
  for each row execute function app.notify_event_change();
drop trigger if exists events_notify_delete on public.events;
create trigger events_notify_delete before delete on public.events
  for each row execute function app.notify_event_change();

-- ---------- 7. Kiểm tra lịch: giờ bận của từng người và của địa điểm ----------
-- Một người "bận" khi: được mời và chưa từ chối, hoặc là người phụ trách lịch.
-- Lịch riêng tư của người khác chỉ hiện là "Bận" (không lộ nội dung).
-- Lịch không có giờ kết thúc được tính 1 tiếng.
create or replace function public.calendar_busy(p_profiles uuid[], p_from timestamptz, p_to timestamptz)
returns table (profile_id uuid, event_id uuid, starts_at timestamptz, ends_at timestamptz, title text, location text)
language sql stable security definer set search_path = '' as $$
  with busy as (
    select a.profile_id, e.id, e.start_at, coalesce(e.end_at, e.start_at + interval '1 hour') as end_at
    from public.event_attendees a
    join public.events e on e.id = a.event_id
    where a.profile_id = any(p_profiles) and a.status <> 'declined'
    union
    select p.id, e.id, e.start_at, coalesce(e.end_at, e.start_at + interval '1 hour')
    from public.profiles p
    join public.events e on e.owner_staff_id = p.staff_id
    where p.id = any(p_profiles) and p.staff_id is not null
  )
  select b.profile_id, b.id, b.start_at, b.end_at,
         case when app.can_see_event(b.id) then e.title else 'Bận' end,
         case when app.can_see_event(b.id) then e.location end
  from busy b join public.events e on e.id = b.id
  where app.is_staff() and b.start_at < p_to and b.end_at > p_from
  order by b.start_at
$$;

create or replace function public.calendar_location_busy(p_location text, p_from timestamptz, p_to timestamptz)
returns table (event_id uuid, starts_at timestamptz, ends_at timestamptz, title text)
language sql stable security definer set search_path = '' as $$
  select e.id, e.start_at, coalesce(e.end_at, e.start_at + interval '1 hour'),
         case when app.can_see_event(e.id) then e.title else 'Bận' end
  from public.events e
  where app.is_staff() and length(trim(coalesce(p_location, ''))) > 0
    and lower(trim(e.location)) = lower(trim(p_location))
    and e.start_at < p_to and coalesce(e.end_at, e.start_at + interval '1 hour') > p_from
  order by e.start_at
$$;

revoke execute on function public.calendar_busy(uuid[], timestamptz, timestamptz) from public, anon;
revoke execute on function public.calendar_location_busy(text, timestamptz, timestamptz) from public, anon;
grant execute on function public.calendar_busy(uuid[], timestamptz, timestamptz) to authenticated;
grant execute on function public.calendar_location_busy(text, timestamptz, timestamptz) to authenticated;
