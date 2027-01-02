-- =====================================================================
-- Tin nhắn nội bộ: gửi được ảnh và tệp; nhóm chat không còn bị tự xóa tin.
-- - Tệp nằm trong bucket riêng tư "chat-files" (KHÔNG dùng bucket documents, vì quản trị và
--   Chủ đầu tư đọc được mọi tệp ở đó): chỉ thành viên cuộc trò chuyện mới xem được tệp.
-- - Ảnh, PDF, Word, Excel, PowerPoint, txt, csv, zip, mp3. KHÔNG nhận video. Tối đa 10 MB mỗi tệp.
-- - Tin trong NHÓM giữ vĩnh viễn. Chat 1-1 vẫn dọn tin chữ cũ hơn 6 tháng (trừ tin ghim và tin có tệp).
-- - Tin có tệp luôn có body (lời nhắn, hoặc tên tệp) nên danh sách và giao diện cũ vẫn chạy.
-- Chạy sau 0033. Chạy lại nhiều lần không lỗi. Hoàn tác: supabase/rollback/0034_chat_files.down.sql
-- =====================================================================

-- ---------- 1. Cột ----------
alter table public.chat_messages add column if not exists file_path text;
alter table public.chat_messages add column if not exists file_name text;
alter table public.chat_messages add column if not exists file_size bigint;
alter table public.chat_messages add column if not exists file_type text;
create unique index if not exists chat_messages_file_idx on public.chat_messages(file_path) where file_path is not null;

-- Người gửi chỉ điền đường dẫn và tên tệp; dung lượng, loại tệp do trigger lấy từ kho
grant insert (file_path, file_name) on public.chat_messages to authenticated;

-- ---------- 2. Kho tệp ----------
insert into storage.buckets(id, name, public, file_size_limit, allowed_mime_types)
values ('chat-files', 'chat-files', false, 10485760, array[
  'image/jpeg', 'image/png', 'image/webp', 'image/gif', 'application/pdf', 'text/plain', 'text/csv',
  'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-excel', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.ms-powerpoint', 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'application/zip', 'audio/mpeg'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

-- Đường dẫn hợp lệ: <phòng>/<người gửi>/<mã ngẫu nhiên>.<đuôi>; sai dạng thì trả null
create or replace function app.chat_file_room(p text) returns uuid
language sql immutable set search_path = '' as $$
  select case when p ~ '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}/[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}/[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}\.(jpg|png|webp|gif|pdf|txt|csv|doc|docx|xls|xlsx|ppt|pptx|zip|mp3)$'
    then split_part(p, '/', 1)::uuid end
$$;
revoke execute on function app.chat_file_room(text) from public, anon;
grant execute on function app.chat_file_room(text) to authenticated;

drop policy if exists chat_files_insert on storage.objects;
create policy chat_files_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'chat-files' and split_part(name, '/', 2) = auth.uid()::text and app.is_chat_member(app.chat_file_room(name)));

-- Quyền xem tệp dẫn về tin nhắn chứa nó
drop policy if exists chat_files_read on storage.objects;
create policy chat_files_read on storage.objects for select to authenticated
  using (bucket_id = 'chat-files' and exists (
    select 1 from public.chat_messages m where m.file_path = storage.objects.name and app.is_chat_member(m.room_id)));

-- ---------- 3. Kiểm tra tệp khi gửi tin ----------
create or replace function app.chat_check_file() returns trigger
language plpgsql security definer set search_path = '' as $$
declare meta jsonb;
begin
  if new.file_path is null then
    new.file_name := null; new.file_size := null; new.file_type := null;
    return new;
  end if;
  if app.chat_file_room(new.file_path) is distinct from new.room_id
     or split_part(new.file_path, '/', 2) is distinct from new.sender_id::text then
    raise exception 'Tệp không thuộc cuộc trò chuyện này';
  end if;
  new.file_name := trim(coalesce(new.file_name, ''));
  if length(new.file_name) not between 1 and 200 then raise exception 'Tên tệp không hợp lệ'; end if;
  select o.metadata into meta from storage.objects o where o.bucket_id = 'chat-files' and o.name = new.file_path;
  if not found then raise exception 'Chưa tải được tệp lên'; end if;
  new.file_size := (meta ->> 'size')::bigint;
  new.file_type := meta ->> 'mimetype';
  return new;
end $$;
revoke execute on function app.chat_check_file() from public, anon, authenticated;
drop trigger if exists chat_messages_file on public.chat_messages;
create trigger chat_messages_file before insert on public.chat_messages
  for each row execute function app.chat_check_file();

-- ---------- 4. Nhóm chat không tự xóa tin ----------
create or replace function app.chat_purge_old() returns int
language plpgsql security definer set search_path = '' as $$
declare n int;
begin
  delete from public.chat_messages m using public.chat_rooms r
    where r.id = m.room_id and r.kind = 'direct'
      and m.created_at < now() - interval '6 months' and m.pinned_at is null and m.file_path is null;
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
  -- Dự phòng nếu lịch dọn hằng ngày (pg_cron) chưa bật; chỉ chat 1-1, giữ tin ghim và tin có tệp
  delete from public.chat_messages m using public.chat_rooms r
    where m.room_id = new.room_id and r.id = m.room_id and r.kind = 'direct'
      and m.created_at < now() - interval '6 months' and m.pinned_at is null and m.file_path is null;
  return new;
end $$;
