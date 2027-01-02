-- Kiểm thử 0032: Hiệu trưởng → Giám đốc → Chủ đầu tư, đúng người được chỉ định. Dữ liệu giả, hoàn tác khi xong.
\set ON_ERROR_STOP 1
\set QUIET 1
\pset tuples_only on
begin;
grant usage on schema public, app to anon, authenticated;
insert into auth.users(id, email) select ('00000000-0000-0000-0000-00000000320' || i)::uuid, 'd' || i || '@test.invalid' from generate_series(1, 6) i;
insert into public.staff(id, code, full_name) select ('00000000-0000-0000-0000-00000000321' || i)::uuid, 'T32' || i, 'NV ' || i from generate_series(1, 5) i;
-- 1 giáo viên, 2 hiệu trưởng (chỉ định), 3 giám đốc (chỉ định), 4 chủ đầu tư, 5 BGH không được chỉ định, 6 quản trị
update public.profiles p set is_active = true, role = v.r::public.app_role, staff_id = v.s::uuid
from (values (1,'teacher'),(2,'principal'),(3,'principal'),(4,'owner'),(5,'principal'),(6,'admin')) x(i, r)
cross join lateral (select x.r, case when x.i < 6 then '00000000-0000-0000-0000-00000000321' || x.i end s) v
where p.id = ('00000000-0000-0000-0000-00000000320' || x.i)::uuid;
create function pg_temp.su(i int) returns void language sql as $$ select set_config('request.uid', '00000000-0000-0000-0000-00000000320' || i, true) $$;
create function pg_temp.ok(n text, c boolean) returns void language plpgsql as $$ begin if c is not true then raise exception 'FAIL %', n; end if; end $$;
create function pg_temp.fails(q text, pat text) returns boolean language plpgsql as $$ begin execute q; return false; exception when others then return sqlerrm ~* pat; end $$;
grant execute on all functions in schema pg_temp to public;
do $$
declare d uuid; act text := 'select public.doc_approval_act(%L, ''approve'')';
begin
  set local role authenticated;
  perform pg_temp.su(5);
  perform pg_temp.ok('chưa chỉ định: BGH vẫn duyệt cấp Hiệu trưởng', app.doc_can_act_level('principal', null));
  perform pg_temp.su(1);
  perform pg_temp.ok('chưa chỉ định: không có cấp Giám đốc', public.doc_approval_levels() = '{principal,owner}');
  perform pg_temp.ok('giáo viên không tự chỉ định được', pg_temp.fails($q$insert into public.doc_approvers values ('director', '00000000-0000-0000-0000-000000003211')$q$, 'row-level security'));
  perform pg_temp.su(4);
  perform pg_temp.ok('chủ đầu tư không tự chỉ định được', pg_temp.fails($q$insert into public.doc_approvers values ('director', '00000000-0000-0000-0000-000000003214')$q$, 'row-level security'));
  perform pg_temp.su(6);
  insert into public.doc_approvers(level, staff_id) values ('principal', '00000000-0000-0000-0000-000000003212'), ('director', '00000000-0000-0000-0000-000000003213');

  perform pg_temp.su(1);
  perform pg_temp.ok('đủ ba cấp, đúng thứ tự', public.doc_approval_levels() = '{principal,director,owner}');
  d := public.doc_approval_submit('Văn bản thử', 'Khác', 'Nội dung', null, null, null, null, 'owner');
  perform pg_temp.su(5);
  perform pg_temp.ok('BGH không được chỉ định: không duyệt được', not public.doc_approval_can_act(d) and pg_temp.fails(format(act, d), 'không phải người duyệt'));
  perform pg_temp.su(4);
  perform pg_temp.ok('chủ đầu tư không vượt cấp', not public.doc_approval_can_act(d) and public.doc_approval_inbox_count() = 0 and pg_temp.fails(format(act, d), 'không phải người duyệt'));
  perform pg_temp.su(3);
  perform pg_temp.ok('giám đốc phải chờ hiệu trưởng', not public.doc_approval_can_act(d));
  perform pg_temp.ok('giám đốc trình: chỉ còn chủ đầu tư', public.doc_approval_levels() = '{owner}');
  perform pg_temp.su(2);
  perform pg_temp.ok('hiệu trưởng trình: giám đốc rồi chủ đầu tư', public.doc_approval_levels() = '{director,owner}');
  perform pg_temp.ok('hiệu trưởng duyệt', public.doc_approval_can_act(d) and public.doc_approval_act(d, 'approve') = 'forwarded');
  perform pg_temp.ok('hiệu trưởng không duyệt thay giám đốc', not public.doc_approval_can_act(d));
  perform pg_temp.su(3);
  perform pg_temp.ok('giám đốc duyệt', public.doc_approval_inbox_count() = 1 and public.doc_approval_act(d, 'approve') = 'forwarded');
  perform pg_temp.su(4);
  perform pg_temp.ok('chủ đầu tư duyệt cuối', public.doc_approval_act(d, 'approve') = 'approved');
  reset role;
  perform pg_temp.ok('báo đúng người từng cấp', (select array_agg(right(recipient_id::text, 1) order by right(recipient_id::text, 1)) from public.notifications where entity_id = d::text and title = 'Văn bản chờ bạn duyệt') = '{2,3,4}');
  perform set_config('request.uid', '', true);
  -- đang bị buộc đổi mật khẩu thì chưa duyệt được
  update public.profiles set must_change_password = true where id = '00000000-0000-0000-0000-000000003203';
  set local role authenticated; perform pg_temp.su(3);
  perform pg_temp.ok('chưa đổi mật khẩu tạm thì chưa có quyền duyệt', not app.doc_can_act_level('director', null));
  set local role anon;
  perform pg_temp.ok('khách không gọi được', pg_temp.fails($q$select public.doc_approval_can_act(gen_random_uuid())$q$, 'permission denied') and pg_temp.fails('select * from public.doc_approvers', 'permission denied'));
end $$;
reset role;
\i supabase/rollback/0032_doc_director_level.down.sql
select pg_temp.ok('hoàn tác được', (select chain from public.doc_approvals where title = 'Văn bản thử') = '{principal,owner}');
rollback;
\echo 'PASS doc_director'
