-- Kiểm thử 0033: khách gửi được nhưng không đọc được; chỉ admin đọc và đổi trạng thái; có giới hạn. Hoàn tác khi xong.
\set ON_ERROR_STOP 1
\set QUIET 1
\pset tuples_only on
begin;
grant usage on schema public, app to anon, authenticated;
insert into auth.users(id, email) select ('00000000-0000-0000-0000-00000000330' || i)::uuid, 'f' || i || '@test.invalid' from generate_series(1, 2) i;
update public.profiles set is_active = true, role = 'admin' where id = '00000000-0000-0000-0000-000000003301';
update public.profiles set is_active = true, role = 'owner' where id = '00000000-0000-0000-0000-000000003302';
create function pg_temp.su(i int) returns void language sql as $$ select set_config('request.uid', '00000000-0000-0000-0000-00000000330' || i, true) $$;
create function pg_temp.ok(n text, c boolean) returns void language plpgsql as $$ begin if c is not true then raise exception 'FAIL %', n; end if; end $$;
create function pg_temp.fails(q text, pat text) returns boolean language plpgsql as $$ begin execute q; return false; exception when others then return sqlerrm ~* pat; end $$;
grant execute on all functions in schema pg_temp to public;
do $$
declare n int;
begin
  set local role anon;
  perform pg_temp.ok('khách gửi được', public.submit_feedback('portal', 'bug', 'Không đăng nhập được', null, null, null));
  perform pg_temp.ok('gửi trùng vẫn báo thành công', public.submit_feedback('portal', 'bug', 'Không đăng nhập được', null, null, null));
  perform pg_temp.ok('khách không đọc được', pg_temp.fails('select * from public.feedback_reports', 'permission denied'));
  perform pg_temp.ok('khách không ghi thẳng', pg_temp.fails($q$insert into public.feedback_reports(site, kind, content) values ('portal', 'bug', 'abcdef')$q$, 'permission denied'));
  perform pg_temp.ok('quá dài', pg_temp.fails($q$select public.submit_feedback('portal', 'bug', repeat('a', 2001), null, null, null)$q$, 'quá dài'));
  perform pg_temp.ok('sai loại', pg_temp.fails($q$select public.submit_feedback('portal', null, 'abcdef', null, null, null)$q$, 'không hợp lệ'));
  set local role authenticated; perform pg_temp.su(2);
  select count(*) into n from public.feedback_reports; perform pg_temp.ok('chủ đầu tư không thấy', n = 0);
  perform pg_temp.su(1);
  select count(*) into n from public.feedback_reports; perform pg_temp.ok('admin thấy đúng một bản', n = 1);
  update public.feedback_reports set status = 'done';
  perform pg_temp.ok('admin không sửa nội dung', pg_temp.fails($q$update public.feedback_reports set content = 'đã sửa'$q$, 'permission denied'));
  for i in 1..29 loop perform public.submit_feedback('exam', 'idea', 'Đề xuất số ' || i, null, null, null); end loop;
  perform pg_temp.ok('chặn khi quá 30 lượt/giờ', pg_temp.fails($q$select public.submit_feedback('exam', 'idea', 'Đề xuất thừa', null, null, null)$q$, 'thử lại sau'));
  reset role;
  perform pg_temp.ok('chỉ báo cho admin', (select bool_and(recipient_id = '00000000-0000-0000-0000-000000003301') from public.notifications where entity = 'feedback_reports'));
end $$;
rollback;
\echo 'PASS feedback'
