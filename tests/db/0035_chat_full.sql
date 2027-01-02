-- Kiểm thử 0035: thu hồi, sửa, xóa phía tôi, cảm xúc, trả lời, giải tán nhóm, quyền quản trị nhóm. Dữ liệu giả, hoàn tác khi xong.
\set ON_ERROR_STOP 1
\set QUIET 1
\pset tuples_only on
begin;
grant usage on schema public, app, storage to anon, authenticated;
grant select, insert, delete on storage.objects to authenticated;
grant select on public.documents, public.announcements, public.doc_approvals, public.chat_members, public.chat_rooms to authenticated;
insert into auth.users(id, email) select ('00000000-0000-0000-0000-00000000350' || i)::uuid, 'd' || i || '@test.invalid' from generate_series(1, 4) i;
-- 1 người tạo nhóm, 2 quản trị nhóm, 3 thành viên, 4 quản trị hệ thống ở ngoài nhóm
update public.profiles set is_active = true, role = 'teacher', full_name = 'Người ' || right(id::text, 1) where id::text like '00000000-0000-0000-0000-00000000350%';
update public.profiles set role = 'admin' where id = '00000000-0000-0000-0000-000000003504';
create function pg_temp.su(i int) returns void language sql as $$ select set_config('request.uid', '00000000-0000-0000-0000-00000000350' || i, true) $$;
create function pg_temp.ok(n text, c boolean) returns void language plpgsql as $$ begin if c is not true then raise exception 'FAIL %', n; end if; end $$;
create function pg_temp.fails(q text, pat text) returns boolean language plpgsql as $$ begin execute q; return false; exception when others then return sqlerrm ~* pat; end $$;
create function pg_temp.say(r uuid, i int, b text, rep bigint default null) returns bigint language plpgsql as $$ declare x bigint; begin
  insert into public.chat_messages(room_id, sender_id, body, reply_to) values (r, ('00000000-0000-0000-0000-00000000350' || i)::uuid, b, rep) returning id into x; return x; end $$;
grant execute on all functions in schema pg_temp to public;
do $$
declare
  u1 uuid := '00000000-0000-0000-0000-000000003501'; u2 uuid := '00000000-0000-0000-0000-000000003502'; u3 uuid := '00000000-0000-0000-0000-000000003503'; u4 uuid := '00000000-0000-0000-0000-000000003504';
  g uuid; d uuid; a bigint; b bigint; f bigint; x bigint; p text;
begin
  set local role authenticated;
  perform pg_temp.su(1);
  g := public.chat_create_group('Nhóm thử', array[u2, u3]); d := public.chat_open_direct(u2);
  perform public.chat_set_admin(g, u2, true);
  reset role; update public.chat_members set last_read_at = now() - interval '1 hour' where profile_id = u3; set local role authenticated;
  a := pg_temp.say(g, 1, 'chào'); b := pg_temp.say(g, 1, 'bí mật'); x := pg_temp.say(d, 1, 'riêng');
  perform pg_temp.ok('không ghi trực tiếp', pg_temp.fails('update public.chat_messages set body = ''x''', 'permission denied') and pg_temp.fails('delete from public.chat_messages', 'permission denied')
    and pg_temp.fails('insert into public.chat_prefs(room_id, profile_id) select id, created_by from public.chat_rooms limit 1', 'permission denied'));
  -- Sửa
  perform public.chat_edit_message(a, ' chào cả nhà ');
  perform pg_temp.ok('sửa tin', (select body = 'chào cả nhà' and edited_at is not null from public.chat_messages where id = a));
  perform pg_temp.su(2);
  perform pg_temp.ok('không sửa, thu hồi tin người khác', pg_temp.fails(format('select public.chat_edit_message(%s, ''x'')', a), 'người gửi') and pg_temp.fails(format('select public.chat_recall_message(%s)', a), 'người gửi'));
  -- Cảm xúc, trả lời
  perform public.chat_react(a, '👍'); perform public.chat_react(a, '❤️');
  perform pg_temp.ok('mỗi người một cảm xúc', (select reactions = jsonb_build_object(u2::text, '❤️') from public.chat_messages where id = a));
  perform pg_temp.ok('cảm xúc lạ bị chặn', pg_temp.fails(format('select public.chat_react(%s, ''<b>'')', a), 'không hợp lệ'));
  perform pg_temp.ok('trả lời đúng phòng', pg_temp.say(g, 2, 'vâng', a) > 0 and pg_temp.fails(format('select pg_temp.say(%L, 2, ''x'', %s)', g, x), 'không còn'));
  perform public.chat_react(a, null);
  perform pg_temp.ok('bỏ cảm xúc', (select reactions = '{}' from public.chat_messages where id = a));
  -- Xóa phía tôi
  perform public.chat_hide_message(a);
  perform pg_temp.ok('ẩn phía tôi', not exists (select 1 from public.chat_messages where id = a));
  perform pg_temp.su(3);
  perform pg_temp.ok('người khác vẫn thấy', exists (select 1 from public.chat_messages where id = a) and not exists (select 1 from public.chat_hidden));
  perform pg_temp.ok('số chưa đọc trước thu hồi', (select unread = 3 from public.chat_my_rooms() where room_id = g));
  -- Thu hồi kèm tệp
  perform pg_temp.su(1);
  p := g || '/' || u1 || '/' || gen_random_uuid() || '.pdf';
  insert into storage.objects(bucket_id, name) values ('chat-files', p);
  insert into public.chat_messages(room_id, sender_id, body, file_path, file_name) values (g, u1, 'tệp', p, 'a.pdf') returning id into f;
  delete from storage.objects where name = p;
  perform pg_temp.ok('tệp đang dùng không xóa được', exists (select 1 from storage.objects where name = p));
  perform public.chat_pin_message(b, true);
  perform pg_temp.ok('thu hồi trả đường dẫn tệp', public.chat_recall_message(f) = p and public.chat_recall_message(b) is null);
  perform pg_temp.ok('nội dung thu hồi biến mất', (select body not like '%bí mật%' and recalled_at is not null and pinned_at is null from public.chat_messages where id = b));
  perform pg_temp.ok('không sửa, thả cảm xúc, ghim tin đã thu hồi', pg_temp.fails(format('select public.chat_edit_message(%s, ''x'')', b), 'chữ') and pg_temp.fails(format('select public.chat_react(%s, ''👍'')', b), 'không còn') and pg_temp.fails(format('select public.chat_pin_message(%s, true)', b), 'quyền'));
  perform pg_temp.su(3);
  perform pg_temp.ok('người khác không mở được tệp đã thu hồi', not exists (select 1 from storage.objects where name = p));
  perform pg_temp.ok('tin thu hồi không tính chưa đọc', (select unread = 2 from public.chat_my_rooms() where room_id = g));
  perform pg_temp.su(1);
  delete from storage.objects where name = p;
  perform pg_temp.ok('người gửi dọn được tệp', not exists (select 1 from storage.objects where name = p));
  -- Tắt thông báo, ghim lên đầu
  perform pg_temp.su(3);
  perform public.chat_set_prefs(g, true, null); perform public.chat_set_prefs(g, null, true);
  perform pg_temp.ok('tắt thông báo', (select muted and pinned and unread = 2 from public.chat_my_rooms() where room_id = g) and public.chat_unread_total() = 0);
  perform pg_temp.ok('người khác không thấy tùy chọn của tôi', (select count(*) = 1 from public.chat_prefs));
  -- Xóa cuộc trò chuyện phía tôi
  perform pg_temp.su(2);
  perform public.chat_clear_room(d); perform public.chat_clear_room(g);
  perform pg_temp.ok('chat riêng ẩn khỏi danh sách, nhóm vẫn còn', (select count(*) = 1 and bool_and(room_id = g and last_body is null) from public.chat_my_rooms()));
  perform pg_temp.su(1);
  perform pg_temp.ok('bên kia vẫn còn đủ', exists (select 1 from public.chat_messages where id = x));
  -- Quyền nhóm
  perform pg_temp.su(2);
  perform pg_temp.ok('không mời người tạo ra, không hạ quyền, không giải tán', pg_temp.fails(format('select public.chat_remove_member(%L, %L)', g, u1), 'người tạo') and pg_temp.fails(format('select public.chat_set_admin(%L, %L, false)', g, u1), 'người tạo') and pg_temp.fails(format('select public.chat_delete_group(%L)', g), 'người tạo'));
  perform pg_temp.su(3);
  perform pg_temp.ok('thành viên thường không quản trị được', pg_temp.fails(format('select public.chat_set_admin(%L, %L, true)', g, u3), 'quản trị') and pg_temp.fails(format('select public.chat_remove_member(%L, %L)', g, u2), 'quyền'));
  perform pg_temp.su(4);
  perform pg_temp.ok('người ngoài không làm gì được', pg_temp.fails(format('select public.chat_hide_message(%s)', a), 'quyền') and pg_temp.fails(format('select public.chat_react(%s, ''👍'')', a), 'không còn') and pg_temp.fails(format('select public.chat_clear_room(%L)', g), 'quyền') and pg_temp.fails(format('select public.chat_set_prefs(%L, true, true)', g), 'quyền') and pg_temp.fails(format('select public.chat_delete_group(%L)', g), 'người tạo') and not exists (select 1 from public.chat_messages));
  reset role;
  update public.chat_messages set created_at = now() - interval '16 minutes' where id = a;
  set local role authenticated; perform pg_temp.su(1);
  perform pg_temp.ok('quá 15 phút không sửa được', pg_temp.fails(format('select public.chat_edit_message(%s, ''x'')', a), '15 phút'));
  perform pg_temp.ok('chat riêng không giải tán được', pg_temp.fails(format('select public.chat_delete_group(%L)', d), 'người tạo'));
  perform public.chat_delete_group(g);
  perform pg_temp.ok('giải tán nhóm', not exists (select 1 from public.chat_rooms where id = g));
end $$;
select 'PASS | 0035 tin nhắn đầy đủ chức năng';
rollback;
