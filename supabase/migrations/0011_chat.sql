-- =====================================================================
-- Tin nhắn nội bộ giữa cán bộ (kiểu Messenger): chat 1-1 và chat nhóm.
-- - CHỈ tin nhắn chữ (tối đa 2.000 ký tự), không có ảnh / tệp đính kèm.
-- - Tin nhắn cũ hơn 6 tháng tự động bị xóa để tiết kiệm dung lượng.
-- - Chỉ thành viên cuộc trò chuyện mới đọc được tin (RLS).
-- - Tin mới hiện ngay nhờ Supabase Realtime.
-- Chạy sau 0010. Chạy lại nhiều lần không lỗi.
-- =====================================================================

-- ---------- 1. Bảng ----------
create table if not exists public.chat_rooms (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('direct', 'group')),
  name text check (name is null or length(trim(name)) between 1 and 80),
  -- Chat 1-1: khóa "id_nhỏ:id_lớn" để mỗi cặp chỉ có một cuộc trò chuyện
  direct_key text unique,
  created_by uuid references public.profiles(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  last_message_at timestamptz not null default now(),
  constraint chat_rooms_shape check (
    (kind = 'direct' and direct_key is not null) or (kind = 'group' and direct_key is null and name is not null))
);
comment on table public.chat_rooms is 'Cuộc trò chuyện nội bộ: direct = 1-1, group = nhóm (vd theo tổ)';

create table if not exists public.chat_members (
  room_id uuid not null references public.chat_rooms(id) on delete cascade,
  profile_id uuid not null references public.profiles(id) on delete cascade,
  is_admin boolean not null default false,
  last_read_at timestamptz not null default now(),
  joined_at timestamptz not null default now(),
  primary key (room_id, profile_id)
);
create index if not exists chat_members_profile_idx on public.chat_members(profile_id);

create table if not exists public.chat_messages (
  id bigint generated always as identity primary key,
  room_id uuid not null references public.chat_rooms(id) on delete cascade,
  sender_id uuid references public.profiles(id) on delete set null default auth.uid(),
  -- Chỉ chữ: không có cột ảnh/tệp
  body text not null check (length(trim(body)) between 1 and 2000),
  created_at timestamptz not null default now()
);
create index if not exists chat_messages_room_idx on public.chat_messages(room_id, created_at desc);
create index if not exists chat_messages_created_idx on public.chat_messages(created_at);

alter table public.chat_rooms enable row level security;
alter table public.chat_members enable row level security;
alter table public.chat_messages enable row level security;

-- Chỉ đọc trực tiếp; mọi thao tác ghi (trừ gửi tin) đi qua các hàm bên dưới.
revoke all on public.chat_rooms, public.chat_members, public.chat_messages from anon;
grant select on public.chat_rooms, public.chat_members to authenticated;
grant select, insert on public.chat_messages to authenticated;

-- ---------- 2. Hàm phân quyền ----------
create or replace function app.is_chat_member(p_room uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select app.is_staff() and exists (
    select 1 from public.chat_members m where m.room_id = p_room and m.profile_id = auth.uid())
$$;
create or replace function app.is_chat_admin(p_room uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select app.is_staff() and exists (
    select 1 from public.chat_members m where m.room_id = p_room and m.profile_id = auth.uid() and m.is_admin)
$$;
grant execute on function app.is_chat_member(uuid), app.is_chat_admin(uuid) to authenticated;

drop policy if exists chat_rooms_read on public.chat_rooms;
drop policy if exists chat_members_read on public.chat_members;
drop policy if exists chat_messages_read on public.chat_messages;
drop policy if exists chat_messages_send on public.chat_messages;

create policy chat_rooms_read on public.chat_rooms for select to authenticated using (app.is_chat_member(id));
create policy chat_members_read on public.chat_members for select to authenticated using (app.is_chat_member(room_id));
create policy chat_messages_read on public.chat_messages for select to authenticated using (app.is_chat_member(room_id));
create policy chat_messages_send on public.chat_messages for insert to authenticated
  with check (sender_id = auth.uid() and app.is_chat_member(room_id));

-- ---------- 3. Khi có tin mới: cập nhật thời gian, đánh dấu người gửi đã đọc, dọn tin cũ của phòng ----------
create or replace function app.chat_after_message() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.chat_rooms set last_message_at = new.created_at where id = new.room_id;
  update public.chat_members set last_read_at = new.created_at
    where room_id = new.room_id and profile_id = new.sender_id;
  -- Dự phòng nếu lịch dọn hằng ngày (pg_cron) chưa bật
  delete from public.chat_messages where room_id = new.room_id and created_at < now() - interval '6 months';
  return new;
end $$;
drop trigger if exists chat_messages_after on public.chat_messages;
create trigger chat_messages_after after insert on public.chat_messages
  for each row execute function app.chat_after_message();

-- ---------- 4. Hàm cho ứng dụng ----------
-- Người có thể nhắn: cán bộ có tài khoản đang hoạt động (không phải phụ huynh)
create or replace function app.is_active_staff_profile(p uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles x where x.id = p and x.is_active and x.role is not null and x.role <> 'parent')
$$;

-- Mở (hoặc tạo) cuộc trò chuyện 1-1 với một đồng nghiệp
create or replace function public.chat_open_direct(p_other uuid) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  k text;
  rid uuid;
begin
  if not app.is_staff() then raise exception 'Không có quyền'; end if;
  if p_other is null or p_other = auth.uid() then raise exception 'Hãy chọn một đồng nghiệp khác'; end if;
  if not app.is_active_staff_profile(p_other) then raise exception 'Người này chưa có tài khoản đang hoạt động'; end if;
  k := least(auth.uid()::text, p_other::text) || ':' || greatest(auth.uid()::text, p_other::text);
  select id into rid from public.chat_rooms where direct_key = k;
  if rid is null then
    insert into public.chat_rooms(kind, direct_key) values ('direct', k)
      on conflict (direct_key) do nothing returning id into rid;
    if rid is null then select id into rid from public.chat_rooms where direct_key = k; end if;
  end if;
  insert into public.chat_members(room_id, profile_id) values (rid, auth.uid()), (rid, p_other)
    on conflict do nothing;
  return rid;
end $$;

-- Tạo nhóm: người tạo là quản trị nhóm
create or replace function public.chat_create_group(p_name text, p_members uuid[]) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  rid uuid;
begin
  if not app.is_staff() then raise exception 'Không có quyền'; end if;
  if length(trim(coalesce(p_name, ''))) = 0 then raise exception 'Hãy đặt tên nhóm'; end if;
  insert into public.chat_rooms(kind, name) values ('group', left(trim(p_name), 80)) returning id into rid;
  insert into public.chat_members(room_id, profile_id, is_admin) values (rid, auth.uid(), true);
  insert into public.chat_members(room_id, profile_id)
    select rid, u from unnest(coalesce(p_members, '{}')) u
    where u <> auth.uid() and app.is_active_staff_profile(u)
    on conflict do nothing;
  return rid;
end $$;

-- Thêm thành viên vào nhóm (quản trị nhóm)
create or replace function public.chat_add_members(p_room uuid, p_members uuid[]) returns int
language plpgsql security definer set search_path = '' as $$
declare n int;
begin
  if not app.is_chat_admin(p_room) or not exists (select 1 from public.chat_rooms where id = p_room and kind = 'group') then
    raise exception 'Chỉ quản trị nhóm mới thêm được thành viên';
  end if;
  insert into public.chat_members(room_id, profile_id)
    select p_room, u from unnest(coalesce(p_members, '{}')) u where app.is_active_staff_profile(u)
    on conflict do nothing;
  get diagnostics n = row_count;
  return n;
end $$;

-- Mời ra khỏi nhóm (quản trị nhóm) hoặc tự rời nhóm
create or replace function public.chat_remove_member(p_room uuid, p_profile uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.chat_rooms where id = p_room and kind = 'group') then
    raise exception 'Chỉ rời được cuộc trò chuyện nhóm';
  end if;
  if not (p_profile = auth.uid() and app.is_chat_member(p_room)) and not app.is_chat_admin(p_room) then
    raise exception 'Không có quyền';
  end if;
  delete from public.chat_members where room_id = p_room and profile_id = p_profile;
  -- Nhóm không còn quản trị thì chuyển cho người vào sớm nhất; nhóm trống thì xóa
  if not exists (select 1 from public.chat_members where room_id = p_room and is_admin) then
    update public.chat_members set is_admin = true
      where (room_id, profile_id) = (select room_id, profile_id from public.chat_members where room_id = p_room order by joined_at limit 1);
  end if;
  if not exists (select 1 from public.chat_members where room_id = p_room) then
    delete from public.chat_rooms where id = p_room;
  end if;
end $$;

-- Đổi tên nhóm (quản trị nhóm)
create or replace function public.chat_rename_group(p_room uuid, p_name text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not app.is_chat_admin(p_room) then raise exception 'Chỉ quản trị nhóm mới đổi được tên'; end if;
  if length(trim(coalesce(p_name, ''))) = 0 then raise exception 'Hãy đặt tên nhóm'; end if;
  update public.chat_rooms set name = left(trim(p_name), 80) where id = p_room and kind = 'group';
end $$;

-- Đánh dấu đã đọc
create or replace function public.chat_mark_read(p_room uuid) returns void
language sql security definer set search_path = '' as $$
  update public.chat_members set last_read_at = now() where room_id = p_room and profile_id = auth.uid()
$$;

-- Danh sách cuộc trò chuyện của tôi: tên hiển thị, tin cuối, số tin chưa đọc
create or replace function public.chat_my_rooms()
returns table (room_id uuid, kind text, title text, other_id uuid, member_count int,
               last_body text, last_sender text, last_at timestamptz, unread int)
language sql stable security definer set search_path = '' as $$
  select r.id, r.kind,
         case when r.kind = 'group' then r.name else coalesce(o.full_name, o.email, 'Đồng nghiệp') end,
         o.id,
         (select count(*)::int from public.chat_members x where x.room_id = r.id),
         lm.body, lm.sender_name, lm.created_at,
         (select count(*)::int from public.chat_messages c
           where c.room_id = r.id and c.created_at > me.last_read_at and c.sender_id is distinct from auth.uid())
  from public.chat_members me
  join public.chat_rooms r on r.id = me.room_id
  left join lateral (
    select p.id, p.full_name, p.email from public.chat_members m2 join public.profiles p on p.id = m2.profile_id
    where r.kind = 'direct' and m2.room_id = r.id and m2.profile_id <> auth.uid() limit 1
  ) o on true
  left join lateral (
    select c.body, c.created_at, coalesce(p.full_name, p.email) as sender_name
    from public.chat_messages c left join public.profiles p on p.id = c.sender_id
    where c.room_id = r.id order by c.created_at desc limit 1
  ) lm on true
  where me.profile_id = auth.uid() and app.is_staff()
    -- Chat 1-1 chưa có tin nào thì không hiện trong danh sách
    and (r.kind = 'group' or lm.created_at is not null or r.created_by = auth.uid())
  order by coalesce(lm.created_at, r.created_at) desc
$$;

-- Tổng số tin chưa đọc (cho biểu tượng trên thanh đầu trang)
create or replace function public.chat_unread_total() returns int
language sql stable security definer set search_path = '' as $$
  select count(*)::int from public.chat_members me
  join public.chat_messages c on c.room_id = me.room_id
  where me.profile_id = auth.uid() and app.is_staff()
    and c.created_at > me.last_read_at and c.sender_id is distinct from auth.uid()
$$;

revoke execute on function public.chat_open_direct(uuid), public.chat_create_group(text, uuid[]),
  public.chat_add_members(uuid, uuid[]), public.chat_remove_member(uuid, uuid), public.chat_rename_group(uuid, text),
  public.chat_mark_read(uuid), public.chat_my_rooms(), public.chat_unread_total() from public, anon;
grant execute on function public.chat_open_direct(uuid), public.chat_create_group(text, uuid[]),
  public.chat_add_members(uuid, uuid[]), public.chat_remove_member(uuid, uuid), public.chat_rename_group(uuid, text),
  public.chat_mark_read(uuid), public.chat_my_rooms(), public.chat_unread_total() to authenticated;

-- ---------- 5. Realtime: tin mới hiện ngay (vẫn tuân theo RLS ở trên) ----------
do $$ begin
  alter publication supabase_realtime add table public.chat_messages;
exception when duplicate_object then null; when undefined_object then
  raise notice 'Chưa có publication supabase_realtime: tin nhắn vẫn chạy nhưng phải tải lại trang để thấy tin mới.';
end $$;

-- ---------- 6. Tự xóa tin nhắn cũ hơn 6 tháng, chạy 3 giờ sáng mỗi ngày (giờ Việt Nam) ----------
create or replace function app.chat_purge_old() returns int
language plpgsql security definer set search_path = '' as $$
declare n int;
begin
  delete from public.chat_messages where created_at < now() - interval '6 months';
  get diagnostics n = row_count;
  return n;
end $$;
revoke execute on function app.chat_purge_old() from public, anon, authenticated;

do $$ begin
  create extension if not exists pg_cron;
  perform cron.schedule('chat-xoa-tin-cu-6-thang', '0 20 * * *', 'select app.chat_purge_old()');
exception when others then
  raise notice 'Không bật được pg_cron (%). Tin cũ vẫn được dọn mỗi khi phòng có tin mới; có thể bật pg_cron trong Database → Extensions rồi chạy lại file này.', sqlerrm;
end $$;
