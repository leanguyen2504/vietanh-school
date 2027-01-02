-- Kiểm thử Cổng học sinh (0031). Dữ liệu giả, hoàn tác khi xong.
\set ON_ERROR_STOP 1
\set QUIET 1
begin;
grant usage on schema public, app to anon, authenticated;
-- Giả lập quyền bảng mặc định của Supabase để RLS là lớp chặn thật; 4 bảng của 0031 giữ đúng quyền migration đặt
grant select on public.students, public.guardians, public.student_notes, public.student_guardians, public.enrollments, public.staff, public.classes,
  public.timetable_entries, public.announcements, public.finance_entries, public.documents, public.app_settings, public.profiles to authenticated;
insert into auth.users(id, email) values
 ('00000000-0000-0000-0000-000000003101', 'hs1@test.invalid'), ('00000000-0000-0000-0000-000000003102', 'hs2@test.invalid'),
 ('00000000-0000-0000-0000-000000003103', 'gv1@test.invalid'), ('00000000-0000-0000-0000-000000003104', 'gv2@test.invalid'),
 ('00000000-0000-0000-0000-000000003105', 'bgd@test.invalid'), ('00000000-0000-0000-0000-000000003106', 'vp@test.invalid');
insert into public.staff(id, code, full_name) values
 ('00000000-0000-0000-0000-000000003203', 'T31A', 'GV Một'), ('00000000-0000-0000-0000-000000003204', 'T31B', 'GV Hai');
update public.profiles set is_active = true where id::text like '%0031__';
update public.profiles set role = 'teacher', staff_id = '00000000-0000-0000-0000-000000003203' where id = '00000000-0000-0000-0000-000000003103';
update public.profiles set role = 'teacher', staff_id = '00000000-0000-0000-0000-000000003204' where id = '00000000-0000-0000-0000-000000003104';
update public.profiles set role = 'owner' where id = '00000000-0000-0000-0000-000000003105';
update public.profiles set role = 'office' where id = '00000000-0000-0000-0000-000000003106';
update public.academic_years set status = 'locked' where status = 'active';
insert into public.academic_years(id, name, start_date, end_date, status) values ('00000000-0000-0000-0000-000000003300', '2098-2099', '2098-09-01', '2099-05-31', 'active');
insert into public.classes(id, academic_year_id, grade_id, name, homeroom_staff_id)
 select ('00000000-0000-0000-0000-00000000340' || g.grade_number)::uuid, '00000000-0000-0000-0000-000000003300', g.id, g.grade_number || 'T',
   case g.grade_number when 1 then '00000000-0000-0000-0000-000000003203'::uuid else '00000000-0000-0000-0000-000000003204'::uuid end
 from public.grades g where g.grade_number in (1, 2);
insert into public.students(id, code, full_name) values
 ('00000000-0000-0000-0000-000000003501', 'T31S1', 'HS Một'), ('00000000-0000-0000-0000-000000003502', 'T31S2', 'HS Hai');
insert into public.enrollments(student_id, class_id, academic_year_id) values
 ('00000000-0000-0000-0000-000000003501', '00000000-0000-0000-0000-000000003401', '00000000-0000-0000-0000-000000003300'),
 ('00000000-0000-0000-0000-000000003502', '00000000-0000-0000-0000-000000003402', '00000000-0000-0000-0000-000000003300');
insert into public.student_accounts(profile_id, student_id) values
 ('00000000-0000-0000-0000-000000003101', '00000000-0000-0000-0000-000000003501'),
 ('00000000-0000-0000-0000-000000003102', '00000000-0000-0000-0000-000000003502');
insert into public.study_offerings(id, academic_year_id, title, capacity, status, grade_ids) values
 ('00000000-0000-0000-0000-000000003601', '00000000-0000-0000-0000-000000003300', 'Mở cho mọi khối, 1 chỗ', 1, 'open', '{}'),
 ('00000000-0000-0000-0000-000000003602', '00000000-0000-0000-0000-000000003300', 'Chỉ khối 2', null, 'open', array[(select grade_id from public.classes where id = '00000000-0000-0000-0000-000000003402')]),
 ('00000000-0000-0000-0000-000000003603', '00000000-0000-0000-0000-000000003300', 'Bản nháp', null, 'draft', '{}');

create function pg_temp.su(u text) returns void language sql as $$ select set_config('request.uid', '00000000-0000-0000-0000-00000000' || u, true) $$;
create function pg_temp.ok(name text, c boolean) returns void language plpgsql as $$ begin if c is not true then raise exception 'FAIL: %', name; end if; end $$;
create function pg_temp.denied(name text, q text) returns void language plpgsql as $$
begin
  begin execute q; exception when others then return; end;
  raise exception 'FAIL (không bị chặn): %', name;
end $$;

do $$ declare f record; t text; n int; begin
  for f in select p.oid, p.proname from pg_proc p join pg_namespace s on s.oid = p.pronamespace
    where s.nspname = 'public' and (p.proname like 'student\_%' or p.proname in ('study_registration_decide', 'staff_reply_student')) loop
    perform pg_temp.ok('anon không gọi được ' || f.proname, not has_function_privilege('anon', f.oid, 'execute'));
  end loop;

  -- Cổng đang tắt: học sinh không vào được
  set local role authenticated;
  perform pg_temp.su('3101');
  perform pg_temp.ok('cổng tắt: student_me null', public.student_me() is null);
  perform pg_temp.denied('cổng tắt: xem lớp đăng ký', 'select * from public.student_offerings()');
  reset role;
  update public.app_settings set value = 'true' where key = 'student_portal_enabled';
  set local role authenticated;

  -- Học sinh chỉ thấy mình
  perform pg_temp.ok('đúng học sinh', public.student_me()->>'code' = 'T31S1' and public.student_me()->>'class_name' = '1T');
  perform pg_temp.ok('thấy đúng 1 giáo viên', jsonb_array_length(public.student_me()->'teachers') = 1);
  perform pg_temp.ok('không phải cán bộ', not app.is_staff() and app.my_role() is null);
  foreach t in array array['students', 'guardians', 'student_notes', 'student_guardians', 'enrollments', 'staff', 'classes', 'timetable_entries',
    'student_accounts', 'study_offerings', 'study_registrations', 'student_messages', 'announcements', 'finance_entries', 'documents', 'app_settings'] loop
    begin execute format('select count(*) from public.%I', t) into n; exception when insufficient_privilege then n := 0; end;
    perform pg_temp.ok('học sinh không đọc được bảng ' || t, n = 0);
  end loop;
  select count(*) into n from public.profiles where id <> auth.uid();
  perform pg_temp.ok('học sinh không thấy tài khoản khác', n = 0);

  -- Đăng ký học
  select count(*) into n from public.student_offerings();
  perform pg_temp.ok('chỉ thấy lớp đúng khối và đang mở', n = 1);
  perform public.student_register('00000000-0000-0000-0000-000000003601');
  perform public.student_register('00000000-0000-0000-0000-000000003601');
  perform pg_temp.denied('đăng ký lớp khối khác', $q$select public.student_register('00000000-0000-0000-0000-000000003602')$q$);
  perform pg_temp.denied('đăng ký bản nháp', $q$select public.student_register('00000000-0000-0000-0000-000000003603')$q$);
  perform pg_temp.denied('tự duyệt', $q$select public.study_registration_decide((select id from public.study_registrations limit 1), 'approved')$q$);
  perform pg_temp.su('3102');
  perform pg_temp.denied('quá số chỗ', $q$select public.student_register('00000000-0000-0000-0000-000000003601')$q$);
  perform pg_temp.su('3101');
  perform public.student_cancel('00000000-0000-0000-0000-000000003601');
  perform pg_temp.su('3102');
  perform public.student_register('00000000-0000-0000-0000-000000003601');

  -- Nhắn tin
  perform pg_temp.su('3101');
  perform public.student_send('00000000-0000-0000-0000-000000003203', 'Em chào cô');
  perform pg_temp.denied('nhắn giáo viên không dạy mình', $q$select public.student_send('00000000-0000-0000-0000-000000003204', 'x')$q$);
  perform pg_temp.denied('tin trống', $q$select public.student_send('00000000-0000-0000-0000-000000003203', '  ')$q$);
  perform pg_temp.su('3102');
  select count(*) into n from public.student_thread('00000000-0000-0000-0000-000000003203');
  perform pg_temp.ok('học sinh khác không đọc được tin', n = 0);

  -- Cán bộ
  perform pg_temp.su('3103');
  select count(*) into n from public.student_messages; perform pg_temp.ok('giáo viên đọc tin gửi mình', n = 1);
  perform public.staff_reply_student('00000000-0000-0000-0000-000000003501', 'Cô chào em');
  perform pg_temp.denied('giáo viên nhắn học sinh không dạy', $q$select public.staff_reply_student('00000000-0000-0000-0000-000000003502', 'x')$q$);
  perform pg_temp.denied('giáo viên duyệt đăng ký', $q$select public.study_registration_decide(gen_random_uuid(), 'approved')$q$);
  perform pg_temp.denied('giáo viên sửa tin', $q$update public.student_messages set body = 'x'$q$);
  perform pg_temp.su('3104');
  select count(*) into n from public.student_messages; perform pg_temp.ok('giáo viên khác không đọc được tin', n = 0);
  perform pg_temp.su('3106');
  select count(*) into n from public.student_messages; perform pg_temp.ok('văn phòng không đọc tin nhắn', n = 0);
  perform public.study_registration_decide((select id from public.study_registrations where status = 'pending'), 'approved');
  perform pg_temp.denied('gắn học sinh vào tài khoản cán bộ', $q$insert into public.student_accounts(profile_id, student_id) values ('00000000-0000-0000-0000-000000003103', '00000000-0000-0000-0000-000000003501')$q$);
  perform pg_temp.su('3105');
  select count(*) into n from public.student_messages; perform pg_temp.ok('Ban giám đốc đọc được tin', n = 2);
  perform pg_temp.su('3101');
  select count(*) into n from public.student_unread(); perform pg_temp.ok('học sinh có tin chưa đọc', n = 1);
  select count(*) into n from public.student_thread('00000000-0000-0000-0000-000000003203'); perform pg_temp.ok('học sinh đọc được hội thoại', n = 2);

  -- Khóa tài khoản, thôi học: mất quyền ngay
  reset role;
  perform set_config('request.uid', '', true);
  update public.students set status = 'dropped' where id = '00000000-0000-0000-0000-000000003501';
  update public.profiles set is_active = false where id = '00000000-0000-0000-0000-000000003102';
  set local role authenticated;
  perform pg_temp.ok('thôi học thì không vào được', public.student_me() is null);
  perform pg_temp.su('3102');
  perform pg_temp.ok('khóa tài khoản thì không vào được', public.student_me() is null);
end $$;
rollback;
\echo 'PASS student_portal'
