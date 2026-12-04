-- =====================================================================
-- Ghim tin nhắn trong Tin nhắn nội bộ.
-- - Mọi thành viên của cuộc trò chuyện đều ghim / bỏ ghim được (giống Messenger).
-- - Mỗi cuộc trò chuyện ghim tối đa 10 tin.
-- - Tin đã ghim KHÔNG bị tự xóa sau 6 tháng; bỏ ghim thì lại theo quy tắc 6 tháng.
-- Chạy sau 0011. Chạy lại nhiều lần không lỗi.
-- =====================================================================

alter table public.chat_messages add column if not exists pinned_at timestamptz;
alter table public.chat_messages add column if not exists pinned_by uuid references public.profiles(id) on delete set null;
create index if not exists chat_messages_pinned_idx on public.chat_messages(room_id, pinned_at desc) where pinned_at is not null;

-- Gửi tin chỉ được điền phòng, người gửi và nội dung (không tự ghim khi gửi)
revoke insert on public.chat_messages from authenticated;
grant insert (room_id, sender_id, body) on public.chat_messages to authenticated;

-- Ghim hoặc bỏ ghim một tin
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
revoke execute on function public.chat_pin_message(bigint, boolean) from public, anon;
grant execute on function public.chat_pin_message(bigint, boolean) to authenticated;

-- Tự xóa tin cũ: bỏ qua tin đã ghim
create or replace function app.chat_purge_old() returns int
language plpgsql security definer set search_path = '' as $$
declare n int;
begin
  delete from public.chat_messages where created_at < now() - interval '6 months' and pinned_at is null;
  get diagnostics n = row_count;
  return n;
end $$;
revoke execute on function app.chat_purge_old() from public, anon, authenticated;

create or replace function app.chat_after_message() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.chat_rooms set last_message_at = new.created_at where id = new.room_id;
  update public.chat_members set last_read_at = new.created_at
    where room_id = new.room_id and profile_id = new.sender_id;
  -- Dự phòng nếu lịch dọn hằng ngày (pg_cron) chưa bật; giữ lại tin đã ghim
  delete from public.chat_messages
    where room_id = new.room_id and created_at < now() - interval '6 months' and pinned_at is null;
  return new;
end $$;
