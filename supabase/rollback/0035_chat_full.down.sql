-- Hoàn tác 0035: trở lại chức năng cũ của Tin nhắn. GIỮ cột, bảng chat_hidden / chat_prefs (không xóa dữ liệu).
-- CẢNH BÁO: tin đã "xóa phía tôi" và cuộc trò chuyện đã xóa phía tôi sẽ hiện lại. Tin đã thu hồi không lấy lại được.
drop function if exists public.chat_recall_message(bigint);
drop function if exists public.chat_edit_message(bigint, text);
drop function if exists public.chat_hide_message(bigint);
drop function if exists public.chat_react(bigint, text);
drop function if exists public.chat_set_prefs(uuid, boolean, boolean);
drop function if exists public.chat_clear_room(uuid);
drop function if exists public.chat_delete_group(uuid);
drop function if exists public.chat_set_admin(uuid, uuid, boolean);
revoke insert (reply_to) on public.chat_messages from authenticated;
drop policy if exists chat_files_own_unused on storage.objects;
drop policy if exists chat_files_delete on storage.objects;
drop policy if exists chat_messages_read on public.chat_messages;
create policy chat_messages_read on public.chat_messages for select to authenticated using (app.is_chat_member(room_id));
do $$ begin alter publication supabase_realtime drop table public.chat_members; exception when undefined_object then null; end $$;

create or replace function public.chat_pin_message(p_message bigint, p_pin boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare
  rid uuid;
begin
  select room_id into rid from public.chat_messages where id = p_message;
  if rid is null or not app.is_chat_member(rid) then raise exception 'Không có quyền'; end if;
  if p_pin then
    if (select count(*) from public.chat_messages where room_id = rid and pinned_at is not null and id <> p_message) >= 10 then
      raise exception 'Mỗi cuộc trò chuyện chỉ ghim tối đa 10 tin. Hãy bỏ ghim bớt tin cũ.';
    end if;
    update public.chat_messages set pinned_at = now(), pinned_by = auth.uid() where id = p_message and pinned_at is null;
  else
    update public.chat_messages set pinned_at = null, pinned_by = null where id = p_message;
  end if;
end $$;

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

drop function if exists public.chat_my_rooms();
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

create or replace function public.chat_unread_total() returns int
language sql stable security definer set search_path = '' as $$
  select count(*)::int from public.chat_members me
  join public.chat_messages c on c.room_id = me.room_id
  where me.profile_id = auth.uid() and app.is_staff()
    and c.created_at > me.last_read_at and c.sender_id is distinct from auth.uid()
$$;

revoke execute on function public.chat_my_rooms() from public, anon;
grant execute on function public.chat_my_rooms() to authenticated;
