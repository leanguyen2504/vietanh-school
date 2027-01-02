-- Hoàn tác 0033: ngừng gửi tệp, trở lại quy tắc xóa tin cũ hơn 6 tháng cho MỌI cuộc trò chuyện.
-- GIỮ cột tệp, bucket và tệp đã gửi (không xóa dữ liệu).
-- CẢNH BÁO: sau khi chạy, tin nhóm cũ hơn 6 tháng (không ghim) sẽ bị xóa ở lần dọn kế tiếp.
revoke insert (file_path, file_name) on public.chat_messages from authenticated;
drop policy if exists chat_files_insert on storage.objects;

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
  delete from public.chat_messages
    where room_id = new.room_id and created_at < now() - interval '6 months' and pinned_at is null;
  return new;
end $$;
