-- Kiểm thử 0034: chỉ thành viên xem được tệp, không gửi được video, nhóm không tự xóa tin. Dữ liệu giả, hoàn tác khi xong.
\set ON_ERROR_STOP 1
\set QUIET 1
\pset tuples_only on
begin;
grant usage on schema public, app, storage to anon, authenticated;
grant select, insert on storage.objects to authenticated;
grant select on public.documents, public.announcements, public.doc_approvals to authenticated;
insert into auth.users(id, email) select ('00000000-0000-0000-0000-00000000340' || i)::uuid, 'c' || i || '@test.invalid' from generate_series(1, 4) i;
-- 1, 2 giáo viên trong nhóm; 3 quản trị ngoài nhóm; 4 Chủ đầu tư ngoài nhóm
update public.profiles set is_active = true, role = 'teacher' where id in ('00000000-0000-0000-0000-000000003401', '00000000-0000-0000-0000-000000003402');
update public.profiles set is_active = true, role = 'admin' where id = '00000000-0000-0000-0000-000000003403';
update public.profiles set is_active = true, role = 'owner' where id = '00000000-0000-0000-0000-000000003404';
create function pg_temp.su(i int) returns void language sql as $$ select set_config('request.uid', '00000000-0000-0000-0000-00000000340' || i, true) $$;
create function pg_temp.ok(n text, c boolean) returns void language plpgsql as $$ begin if c is not true then raise exception 'FAIL %', n; end if; end $$;
create function pg_temp.fails(q text, pat text) returns boolean language plpgsql as $$ begin execute q; return false; exception when others then return sqlerrm ~* pat; end $$;
grant execute on all functions in schema pg_temp to public;
do $$
declare
  u1 text := '00000000-0000-0000-0000-000000003401'; u2 text := '00000000-0000-0000-0000-000000003402';
  g uuid; d uuid; p text; p2 text; up text := 'insert into storage.objects(bucket_id, name) values (''chat-files'', %L)';
  msg text := 'insert into public.chat_messages(room_id, sender_id, body, file_path, file_name) values (%L, %L, ''x'', %L, %L)';
begin
  perform pg_temp.ok('bucket riêng tư, không nhận video', (select not public and file_size_limit = 10485760 and not exists (select 1 from unnest(allowed_mime_types) t where t like 'video/%') from storage.buckets where id = 'chat-files'));
  set local role authenticated;
  perform pg_temp.su(1);
  g := public.chat_create_group('Nhóm thử', array[u2]::uuid[]);
  d := public.chat_open_direct(u2::uuid);
  p := g || '/' || u1 || '/' || gen_random_uuid() || '.pdf';
  p2 := d || '/' || u1 || '/' || gen_random_uuid() || '.jpg';
  execute format(up, p); execute format(up, p2);
  perform pg_temp.ok('đuôi mp4 bị chặn', pg_temp.fails(format(up, g || '/' || u1 || '/' || gen_random_uuid() || '.mp4'), 'row-level security'));
  perform pg_temp.ok('không tải vào thư mục người khác', pg_temp.fails(format(up, g || '/' || u2 || '/' || gen_random_uuid() || '.pdf'), 'row-level security'));
  perform pg_temp.su(2);
  perform pg_temp.ok('tệp chưa gửi thì người khác chưa xem được', (select count(*) = 0 from storage.objects where name = p));
  perform pg_temp.su(1);
  perform pg_temp.ok('không gắn tệp của phòng khác', pg_temp.fails(format(msg, g, u1, p2, 'a.jpg'), 'không thuộc cuộc trò chuyện'));
  perform pg_temp.ok('tệp phải có thật', pg_temp.fails(format(msg, g, u1, g || '/' || u1 || '/' || gen_random_uuid() || '.pdf', 'a.pdf'), 'Chưa tải được'));
  perform pg_temp.ok('không tự khai dung lượng', pg_temp.fails(format('insert into public.chat_messages(room_id, sender_id, body, file_size) values (%L, %L, ''x'', 1)', g, u1), 'permission denied'));
  execute format(msg, g, u1, p, 'Kế hoạch.pdf'); execute format(msg, d, u1, p2, 'ảnh.jpg');
  perform pg_temp.su(2);
  perform pg_temp.ok('thành viên xem được tệp', (select count(*) = 2 from storage.objects where name in (p, p2)));
  perform pg_temp.ok('không gắn lại tệp của người khác', pg_temp.fails(format(msg, g, u2, p, 'a.pdf'), 'không thuộc cuộc trò chuyện'));
  for i in 3..4 loop
    perform pg_temp.su(i);
    perform pg_temp.ok('quản trị, Chủ đầu tư ngoài phòng không xem được tệp', (select count(*) = 0 from storage.objects where name in (p, p2)));
    perform pg_temp.ok('ngoài phòng không tải lên được', pg_temp.fails(format(up, g || '/00000000-0000-0000-0000-00000000340' || i || '/' || gen_random_uuid() || '.pdf'), 'row-level security'));
  end loop;
  reset role;
  -- Giữ tin: nhóm giữ hết; 1-1 dọn tin chữ cũ, giữ tin có tệp
  insert into public.chat_messages(room_id, sender_id, body, created_at) values (g, u1::uuid, 'nhóm cũ', now() - interval '2 years'), (d, u1::uuid, 'riêng cũ', now() - interval '2 years');
  update public.chat_messages set created_at = now() - interval '2 years' where file_path = p2;
  perform app.chat_purge_old();
  insert into public.chat_messages(room_id, sender_id, body) values (g, u1::uuid, 'mới');
  perform pg_temp.ok('nhóm giữ tin cũ', exists (select 1 from public.chat_messages where body = 'nhóm cũ'));
  perform pg_temp.ok('1-1 dọn tin chữ cũ', not exists (select 1 from public.chat_messages where body = 'riêng cũ'));
  perform pg_temp.ok('1-1 giữ tin có tệp', exists (select 1 from public.chat_messages where file_path = p2));
end $$;
select 'PASS | 0034 tệp trong tin nhắn';
rollback;
