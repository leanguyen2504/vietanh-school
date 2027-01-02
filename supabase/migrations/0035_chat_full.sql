-- =====================================================================
-- Tin nhắn nội bộ đầy đủ chức năng: thu hồi, xóa phía tôi, sửa tin, trả lời, thả cảm xúc, đã xem,
-- xóa cuộc trò chuyện (phía tôi / giải tán nhóm), quản trị nhóm, tắt thông báo, ghim lên đầu.
-- - Mọi thao tác ghi đi qua hàm SECURITY DEFINER có kiểm tra người gọi; không mở quyền UPDATE/DELETE trên bảng.
-- - "Xóa phía tôi" chỉ ẩn với chính người đó, KHÔNG xóa dữ liệu. "Thu hồi" xóa nội dung với mọi người.
-- - Chỉ người tạo nhóm mới giải tán được nhóm; không ai mời được người tạo nhóm ra.
-- Chạy sau 0034. Chạy lại nhiều lần không lỗi. Hoàn tác: supabase/rollback/0035_chat_full.down.sql
-- =====================================================================

-- ---------- 1. Cột và bảng ----------
alter table public.chat_messages add column if not exists recalled_at timestamptz;
alter table public.chat_messages add column if not exists edited_at timestamptz;
alter table public.chat_messages add column if not exists reply_to bigint references public.chat_messages(id) on delete set null;
-- Cảm xúc: {"<mã người>": "👍"}
alter table public.chat_messages add column if not exists reactions jsonb not null default '{}'::jsonb;
create index if not exists chat_messages_reply_idx on public.chat_messages(reply_to) where reply_to is not null;
grant insert (reply_to) on public.chat_messages to authenticated;

-- Tin tôi đã xóa ở phía tôi
create table if not exists public.chat_hidden (
  message_id bigint not null references public.chat_messages(id) on delete cascade,
  profile_id uuid not null references public.profiles(id) on delete cascade,
  hidden_at timestamptz not null default now(),
  primary key (message_id, profile_id)
);
-- Tùy chọn riêng của tôi cho từng cuộc trò chuyện (người khác không thấy)
create table if not exists public.chat_prefs (
  room_id uuid not null references public.chat_rooms(id) on delete cascade,
  profile_id uuid not null references public.profiles(id) on delete cascade,
  cleared_at timestamptz,
  muted boolean not null default false,
  pinned boolean not null default false,
  primary key (room_id, profile_id)
);
alter table public.chat_hidden enable row level security;
alter table public.chat_prefs enable row level security;
revoke all on public.chat_hidden, public.chat_prefs from anon, authenticated;
grant select on public.chat_hidden, public.chat_prefs to authenticated;
drop policy if exists chat_hidden_own on public.chat_hidden;
create policy chat_hidden_own on public.chat_hidden for select to authenticated using (profile_id = auth.uid());
drop policy if exists chat_prefs_own on public.chat_prefs;
create policy chat_prefs_own on public.chat_prefs for select to authenticated using (profile_id = auth.uid());

-- ---------- 2. Quyền xem tin: thành viên, chưa xóa phía mình ----------
create or replace function app.chat_can_see(p_id bigint, p_room uuid, p_created timestamptz) returns boolean
language sql stable security definer set search_path = '' as $$
  select app.is_chat_member(p_room)
    and not exists (select 1 from public.chat_prefs f where f.room_id = p_room and f.profile_id = auth.uid() and f.cleared_at >= p_created)
    and not exists (select 1 from public.chat_hidden h where h.message_id = p_id and h.profile_id = auth.uid())
$$;
revoke execute on function app.chat_can_see(bigint, uuid, timestamptz) from public, anon;
grant execute on function app.chat_can_see(bigint, uuid, timestamptz) to authenticated;
drop policy if exists chat_messages_read on public.chat_messages;
create policy chat_messages_read on public.chat_messages for select to authenticated using (app.chat_can_see(id, room_id, created_at));

-- Trả lời: chỉ trích tin của chính cuộc trò chuyện và người gửi đang xem được
create or replace function app.chat_check_reply() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.chat_messages m where m.id = new.reply_to and m.room_id = new.room_id
      and m.recalled_at is null and app.chat_can_see(m.id, m.room_id, m.created_at)) then
    raise exception 'Tin được trả lời không còn nữa';
  end if;
  return new;
end $$;
revoke execute on function app.chat_check_reply() from public, anon, authenticated;
drop trigger if exists chat_messages_reply on public.chat_messages;
create trigger chat_messages_reply before insert on public.chat_messages
  for each row when (new.reply_to is not null) execute function app.chat_check_reply();

-- ---------- 3. Thao tác trên tin nhắn ----------
-- Thu hồi với mọi người (chỉ người gửi). Trả về đường dẫn tệp để ứng dụng xóa khỏi kho.
create or replace function public.chat_recall_message(p_message bigint) returns text
language plpgsql security definer set search_path = '' as $$
declare m public.chat_messages;
begin
  select * into m from public.chat_messages where id = p_message for update;
  if m.id is null or m.sender_id is distinct from auth.uid() or not app.is_chat_member(m.room_id) then
    raise exception 'Chỉ người gửi mới thu hồi được tin nhắn';
  end if;
  update public.chat_messages set body = 'Tin nhắn đã được thu hồi', recalled_at = coalesce(recalled_at, now()), edited_at = null,
    file_path = null, file_name = null, file_size = null, file_type = null, pinned_at = null, pinned_by = null, reply_to = null, reactions = '{}'
    where id = p_message;
  return m.file_path;
end $$;

-- Sửa tin chữ của mình trong 15 phút
create or replace function public.chat_edit_message(p_message bigint, p_body text) returns void
language plpgsql security definer set search_path = '' as $$
declare m public.chat_messages;
begin
  select * into m from public.chat_messages where id = p_message for update;
  if m.id is null or m.sender_id is distinct from auth.uid() or not app.is_chat_member(m.room_id) then
    raise exception 'Chỉ người gửi mới sửa được tin nhắn';
  end if;
  if m.recalled_at is not null or m.file_path is not null then raise exception 'Chỉ sửa được tin nhắn chữ'; end if;
  if m.created_at < now() - interval '15 minutes' then raise exception 'Chỉ sửa được trong 15 phút sau khi gửi'; end if;
  if length(trim(coalesce(p_body, ''))) not between 1 and 2000 then raise exception 'Tin nhắn từ 1 đến 2000 ký tự'; end if;
  if trim(p_body) <> m.body then
    update public.chat_messages set body = trim(p_body), edited_at = now() where id = p_message;
  end if;
end $$;

-- Xóa ở phía tôi
create or replace function public.chat_hide_message(p_message bigint) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.chat_messages m where m.id = p_message and app.is_chat_member(m.room_id)) then
    raise exception 'Không có quyền';
  end if;
  insert into public.chat_hidden(message_id, profile_id) values (p_message, auth.uid()) on conflict do nothing;
end $$;

-- Thả cảm xúc (null = bỏ)
create or replace function public.chat_react(p_message bigint, p_emoji text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if p_emoji is not null and p_emoji not in ('👍', '❤️', '😆', '😮', '😢', '🙏') then raise exception 'Biểu tượng không hợp lệ'; end if;
  update public.chat_messages m
    set reactions = case when p_emoji is null then m.reactions - auth.uid()::text
                         else m.reactions || jsonb_build_object(auth.uid()::text, p_emoji) end
    where m.id = p_message and m.recalled_at is null and app.chat_can_see(m.id, m.room_id, m.created_at);
  if not found then raise exception 'Tin nhắn không còn nữa'; end if;
end $$;

-- Ghim: thêm điều kiện tin chưa thu hồi và người ghim xem được
create or replace function public.chat_pin_message(p_message bigint, p_pin boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare rid uuid;
begin
  select m.room_id into rid from public.chat_messages m
    where m.id = p_message and m.recalled_at is null and app.chat_can_see(m.id, m.room_id, m.created_at);
  if rid is null then raise exception 'Không có quyền'; end if;
  if p_pin then
    if (select count(*) from public.chat_messages where room_id = rid and pinned_at is not null and id <> p_message) >= 10 then
      raise exception 'Mỗi cuộc trò chuyện chỉ ghim tối đa 10 tin. Hãy bỏ ghim bớt tin cũ.';
    end if;
    update public.chat_messages set pinned_at = now(), pinned_by = auth.uid() where id = p_message and pinned_at is null;
  else
    update public.chat_messages set pinned_at = null, pinned_by = null where id = p_message;
  end if;
end $$;

-- ---------- 4. Thao tác trên cuộc trò chuyện ----------
create or replace function public.chat_set_prefs(p_room uuid, p_muted boolean, p_pinned boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not app.is_chat_member(p_room) then raise exception 'Không có quyền'; end if;
  insert into public.chat_prefs(room_id, profile_id, muted, pinned) values (p_room, auth.uid(), coalesce(p_muted, false), coalesce(p_pinned, false))
    on conflict (room_id, profile_id) do update set muted = coalesce(p_muted, public.chat_prefs.muted), pinned = coalesce(p_pinned, public.chat_prefs.pinned);
end $$;

-- Xóa cuộc trò chuyện ở phía tôi: ẩn mọi tin đến lúc này, người khác vẫn thấy
create or replace function public.chat_clear_room(p_room uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not app.is_chat_member(p_room) then raise exception 'Không có quyền'; end if;
  insert into public.chat_prefs(room_id, profile_id, cleared_at) values (p_room, auth.uid(), now())
    on conflict (room_id, profile_id) do update set cleared_at = now(), pinned = false;
  update public.chat_members set last_read_at = now() where room_id = p_room and profile_id = auth.uid();
end $$;

create or replace function app.chat_is_creator(p_room uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select app.is_chat_member(p_room) and exists (select 1 from public.chat_rooms r where r.id = p_room and r.kind = 'group' and r.created_by = auth.uid())
$$;
revoke execute on function app.chat_is_creator(uuid) from public, anon;
grant execute on function app.chat_is_creator(uuid) to authenticated;

-- Giải tán nhóm: xóa nhóm và toàn bộ tin với mọi người (chỉ người tạo nhóm)
create or replace function public.chat_delete_group(p_room uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not app.chat_is_creator(p_room) then raise exception 'Chỉ người tạo nhóm mới giải tán được nhóm'; end if;
  delete from public.chat_rooms where id = p_room;
end $$;

-- Cho / bỏ quyền quản trị nhóm
create or replace function public.chat_set_admin(p_room uuid, p_profile uuid, p_admin boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not app.is_chat_admin(p_room) or not exists (select 1 from public.chat_rooms where id = p_room and kind = 'group') then
    raise exception 'Chỉ quản trị nhóm mới đổi được quyền';
  end if;
  if not p_admin and exists (select 1 from public.chat_rooms where id = p_room and created_by = p_profile) then
    raise exception 'Không bỏ quyền của người tạo nhóm được';
  end if;
  if not p_admin and not exists (select 1 from public.chat_members where room_id = p_room and is_admin and profile_id <> p_profile) then
    raise exception 'Nhóm phải có ít nhất một quản trị';
  end if;
  update public.chat_members set is_admin = coalesce(p_admin, false) where room_id = p_room and profile_id = p_profile;
end $$;

-- Như 0011, thêm: không ai mời được người tạo nhóm ra (người tạo vẫn tự rời được)
create or replace function public.chat_remove_member(p_room uuid, p_profile uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.chat_rooms where id = p_room and kind = 'group') then
    raise exception 'Chỉ rời được cuộc trò chuyện nhóm';
  end if;
  if not (p_profile = auth.uid() and app.is_chat_member(p_room)) and not app.is_chat_admin(p_room) then
    raise exception 'Không có quyền';
  end if;
  if p_profile <> auth.uid() and exists (select 1 from public.chat_rooms where id = p_room and created_by = p_profile) then
    raise exception 'Không mời người tạo nhóm ra được';
  end if;
  delete from public.chat_members where room_id = p_room and profile_id = p_profile;
  delete from public.chat_prefs where room_id = p_room and profile_id = p_profile and cleared_at is null;
  if not exists (select 1 from public.chat_members where room_id = p_room and is_admin) then
    update public.chat_members set is_admin = true
      where (room_id, profile_id) = (select room_id, profile_id from public.chat_members where room_id = p_room order by joined_at limit 1);
  end if;
  if not exists (select 1 from public.chat_members where room_id = p_room) then
    delete from public.chat_rooms where id = p_room;
  end if;
end $$;

-- ---------- 5. Danh sách và số chưa đọc: bỏ tin đã ẩn, tin thu hồi; nhóm tắt thông báo không cộng vào tổng ----------
drop function if exists public.chat_my_rooms();
create function public.chat_my_rooms()
returns table (room_id uuid, kind text, title text, other_id uuid, member_count int,
               last_body text, last_sender text, last_at timestamptz, unread int, muted boolean, pinned boolean)
language sql stable security definer set search_path = '' as $$
  select r.id, r.kind,
         case when r.kind = 'group' then r.name else coalesce(o.full_name, o.email, 'Đồng nghiệp') end,
         o.id,
         (select count(*)::int from public.chat_members x where x.room_id = r.id),
         lm.body, lm.sender_name, lm.created_at,
         (select count(*)::int from public.chat_messages c
           where c.room_id = r.id and c.created_at > me.last_read_at and c.sender_id is distinct from auth.uid()
             and c.recalled_at is null and app.chat_can_see(c.id, c.room_id, c.created_at)),
         coalesce(f.muted, false), coalesce(f.pinned, false)
  from public.chat_members me
  join public.chat_rooms r on r.id = me.room_id
  left join public.chat_prefs f on f.room_id = r.id and f.profile_id = auth.uid()
  left join lateral (
    select p.id, p.full_name, p.email from public.chat_members m2 join public.profiles p on p.id = m2.profile_id
    where r.kind = 'direct' and m2.room_id = r.id and m2.profile_id <> auth.uid() limit 1
  ) o on true
  left join lateral (
    select c.body, c.created_at, coalesce(p.full_name, p.email) as sender_name
    from public.chat_messages c left join public.profiles p on p.id = c.sender_id
    where c.room_id = r.id and app.chat_can_see(c.id, c.room_id, c.created_at) order by c.created_at desc limit 1
  ) lm on true
  where me.profile_id = auth.uid() and app.is_staff()
    -- Chat 1-1 chưa có tin nào (hoặc đã xóa phía tôi) thì không hiện; nhóm luôn hiện để không bị lạc
    and (r.kind = 'group' or lm.created_at is not null or (r.created_by = auth.uid() and f.cleared_at is null))
  order by coalesce(f.pinned, false) desc, coalesce(lm.created_at, r.created_at) desc
$$;

create or replace function public.chat_unread_total() returns int
language sql stable security definer set search_path = '' as $$
  select count(*)::int from public.chat_members me
  join public.chat_messages c on c.room_id = me.room_id
  where me.profile_id = auth.uid() and app.is_staff()
    and c.created_at > me.last_read_at and c.sender_id is distinct from auth.uid() and c.recalled_at is null
    and not exists (select 1 from public.chat_prefs f where f.room_id = me.room_id and f.profile_id = auth.uid() and f.muted)
    and app.chat_can_see(c.id, c.room_id, c.created_at)
$$;

revoke execute on function public.chat_recall_message(bigint), public.chat_edit_message(bigint, text), public.chat_hide_message(bigint),
  public.chat_react(bigint, text), public.chat_set_prefs(uuid, boolean, boolean), public.chat_clear_room(uuid),
  public.chat_delete_group(uuid), public.chat_set_admin(uuid, uuid, boolean), public.chat_my_rooms() from public, anon;
grant execute on function public.chat_recall_message(bigint), public.chat_edit_message(bigint, text), public.chat_hide_message(bigint),
  public.chat_react(bigint, text), public.chat_set_prefs(uuid, boolean, boolean), public.chat_clear_room(uuid),
  public.chat_delete_group(uuid), public.chat_set_admin(uuid, uuid, boolean), public.chat_my_rooms() to authenticated;

-- ---------- 6. Tệp của tin đã thu hồi: chỉ người gửi còn thấy để xóa khỏi kho ----------
create or replace function app.chat_file_unused(p text) returns boolean
language sql stable security definer set search_path = '' as $$
  select not exists (select 1 from public.chat_messages m where m.file_path = p)
$$;
revoke execute on function app.chat_file_unused(text) from public, anon;
grant execute on function app.chat_file_unused(text) to authenticated;
drop policy if exists chat_files_own_unused on storage.objects;
create policy chat_files_own_unused on storage.objects for select to authenticated
  using (bucket_id = 'chat-files' and split_part(name, '/', 2) = auth.uid()::text and app.chat_file_unused(name));
drop policy if exists chat_files_delete on storage.objects;
create policy chat_files_delete on storage.objects for delete to authenticated
  using (bucket_id = 'chat-files' and split_part(name, '/', 2) = auth.uid()::text and app.chat_file_unused(name));

-- ---------- 7. "Đã xem" cập nhật tức thì (theo RLS chat_members: chỉ thành viên cùng phòng) ----------
do $$ begin
  alter publication supabase_realtime add table public.chat_members;
exception when duplicate_object then null; when undefined_object then null;
end $$;
