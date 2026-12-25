-- Kiểm thử hành vi khảo thí (0025–0027) theo vai trò. Chạy sau khi áp dụng mọi migration (tests/db/run.sh).
-- KHÔNG cấp lại quyền trên bảng khảo thí: kiểm tra đúng quyền mà migration đặt ra.
\set ON_ERROR_STOP 1
\set QUIET 1
\pset tuples_only on
begin;
grant usage on schema public, app to anon, authenticated;
-- Quyền mặc định của Supabase trên các bảng có sẵn (RLS vẫn áp dụng)
grant select on public.classes, public.grades, public.enrollments, public.students, public.staff, public.teaching_assignments, public.academic_years, public.profiles to authenticated;
create temp table res(name text, ok boolean);
create temp table v(k text primary key, val text);
grant all on res, v to public;
create or replace function pg_temp.as_user(u text) returns void language sql as $$ select set_config('request.uid', u, true) $$;
create or replace function pg_temp.g(p text) returns text language sql as $$ select val from v where k = p $$;
create or replace function pg_temp.fails(q text, pat text default '') returns boolean language plpgsql as $$
begin execute q; return false; exception when others then return sqlerrm ~* pat; end $$;
grant execute on all functions in schema pg_temp to public;

-- Dữ liệu giả
insert into auth.users(id, email) values
 ('00000000-0000-0000-0000-0000000000e1', 'exam-owner@test.invalid'), ('00000000-0000-0000-0000-0000000000e2', 'other-admin@test.invalid'),
 ('00000000-0000-0000-0000-0000000000e3', 'grader@test.invalid'), ('00000000-0000-0000-0000-0000000000e4', 'principal2@test.invalid');
update public.profiles set role = 'admin', is_active = true where id in ('00000000-0000-0000-0000-0000000000e1', '00000000-0000-0000-0000-0000000000e2');
update public.profiles set role = 'admin', is_active = true where id = '00000000-0000-0000-0000-0000000000e3';
update public.profiles set role = 'principal', is_active = true where id = '00000000-0000-0000-0000-0000000000e4';
insert into public.exam_access(profile_id, role) values ('00000000-0000-0000-0000-0000000000e1', 'owner'), ('00000000-0000-0000-0000-0000000000e3', 'grader');
insert into public.academic_years(id, name, start_date, end_date, status) values
 ('00000000-0000-0000-0000-00000000aa01', 'T2030-2031', '2030-08-01', '2031-05-31', 'draft'),
 ('00000000-0000-0000-0000-00000000aa02', 'T2031-2032', '2031-08-01', '2032-05-31', 'draft');
insert into public.staff(id, code, full_name) values ('00000000-0000-0000-0000-00000000cc01', 'TGV1', 'GV Toán'), ('00000000-0000-0000-0000-00000000cc02', 'TGV2', 'GV Chủ nhiệm');
insert into public.classes(id, academic_year_id, grade_id, name) select '00000000-0000-0000-0000-00000000bb06', '00000000-0000-0000-0000-00000000aa01', id, 'T6' from public.grades where grade_number = 6;
insert into public.classes(id, academic_year_id, grade_id, name, homeroom_staff_id) select '00000000-0000-0000-0000-00000000bb03', '00000000-0000-0000-0000-00000000aa01', id, 'T3', '00000000-0000-0000-0000-00000000cc02' from public.grades where grade_number = 3;
insert into public.teaching_assignments(academic_year_id, class_id, staff_id, subject) values ('00000000-0000-0000-0000-00000000aa01', '00000000-0000-0000-0000-00000000bb06', '00000000-0000-0000-0000-00000000cc01', 'Toán');
insert into public.students(id, code, full_name) select ('00000000-0000-0000-0000-00000000dd0' || i)::uuid, 'THS' || i, 'HS ' || i from generate_series(1, 3) i;
insert into public.enrollments(student_id, class_id, academic_year_id) select ('00000000-0000-0000-0000-00000000dd0' || i)::uuid, '00000000-0000-0000-0000-00000000bb06', '00000000-0000-0000-0000-00000000aa01' from generate_series(1, 3) i;

-- 1. Ai thấy được
set local role authenticated;
select pg_temp.as_user('00000000-0000-0000-0000-0000000000e2');
insert into res select 'quản trị khác (không có trong exam_access) không thấy đề', count(*) = 0 from public.exams;
insert into res select 'quản trị khác không thấy KPI', count(*) = 0 from public.exam_v_program;
insert into res values ('quản trị khác không khởi tạo được năm', pg_temp.fails($$select public.exam_init_year('00000000-0000-0000-0000-00000000aa01')$$, 'không có quyền'));
select pg_temp.as_user('00000000-0000-0000-0000-0000000000e4');
insert into res select 'Ban Giám hiệu chưa được cấp thì không thấy đề', count(*) = 0 from public.exams;

-- 2. Chương trình + KPI theo năm
select pg_temp.as_user('00000000-0000-0000-0000-0000000000e1');
insert into res select 'người quản lý thấy đề mẫu', count(*) = 10 from public.exams;
insert into v select 'n', public.exam_init_year('00000000-0000-0000-0000-00000000aa01');
insert into res select 'khởi tạo chương trình đủ môn cho khối 1–12', pg_temp.g('n')::int = count(*) and count(distinct grade_number) = 12 and count(*) > 80 from public.exam_v_program where academic_year_id = '00000000-0000-0000-0000-00000000aa01';
insert into v select 'prog', id from public.exam_programs where academic_year_id = '00000000-0000-0000-0000-00000000aa01' and subject_code = 'toan' and grade_number = 6;
update public.exam_year_plans set status = 'approved' where academic_year_id = '00000000-0000-0000-0000-00000000aa01';
insert into res select 'duyệt KPI ghi đúng người duyệt', status = 'approved' and approved_by = '00000000-0000-0000-0000-0000000000e1' from public.exam_year_plans where academic_year_id = '00000000-0000-0000-0000-00000000aa01';
update public.exam_programs set kpi_pass_rate = 60 where id = pg_temp.g('prog')::uuid;
insert into res select 'sửa KPI một môn => phải duyệt lại', status = 'draft' and approved_by is null from public.exam_year_plans where academic_year_id = '00000000-0000-0000-0000-00000000aa01';
update public.exam_outcomes set weight = 3 where program_id = pg_temp.g('prog')::uuid and position = 1;
insert into v select 'n2', public.exam_init_year('00000000-0000-0000-0000-00000000aa02', '00000000-0000-0000-0000-00000000aa01');
insert into res select 'chép sang năm mới giữ KPI, trọng số', p.kpi_pass_rate = 60 and o.weight = 3 from public.exam_programs p join public.exam_outcomes o on o.program_id = p.id and o.position = 1
  where p.academic_year_id = '00000000-0000-0000-0000-00000000aa02' and p.subject_code = 'toan' and p.grade_number = 6;

-- 3. Soạn đề (kiểm soát tiến bộ: đề đầu vào + đề cuối năm)
with e as (insert into public.exams(framework_code, title, program_id, purpose, duration_min, level_rules) values ('moet_periodic', 'Đề T', pg_temp.g('prog')::uuid, 'periodic', 45, '[{"min_pct":50,"label":"Đạt"},{"min_pct":0,"label":"Chưa đạt"}]') returning id)
insert into v select 'exam', id from e;
insert into res select 'đề lấy môn, lớp theo chương trình', subject = 'Toán' and grade_label = 'Lớp 6' from public.exams where id = pg_temp.g('exam')::uuid;
insert into res values ('đề rỗng không chuyển sẵn sàng được', pg_temp.fails(format('update public.exams set status=''ready'' where id=%L', pg_temp.g('exam')), 'chưa có câu hỏi'));
insert into public.exam_questions(exam_id, position, kind, prompt, options, answer, points, outcome_id) values
 (pg_temp.g('exam')::uuid, 1, 'single', 'Q1', '[{"key":"A","text":"1","score":9},{"key":"B","text":"2"}]', '"B"', 2, (select id from public.exam_outcomes where program_id = pg_temp.g('prog')::uuid and position = 1)),
 (pg_temp.g('exam')::uuid, 2, 'multi', 'Q2', '[{"key":"A","text":"1"},{"key":"B","text":"2"},{"key":"C","text":"3"}]', '["A","C"]', 2, (select id from public.exam_outcomes where program_id = pg_temp.g('prog')::uuid and position = 2)),
 (pg_temp.g('exam')::uuid, 3, 'short', 'Q3', '[]', '["1.5","ba  phần hai"]', 2, (select id from public.exam_outcomes where program_id = pg_temp.g('prog')::uuid and position = 2)),
 (pg_temp.g('exam')::uuid, 4, 'essay', 'Q4', '[]', null, 4, (select id from public.exam_outcomes where program_id = pg_temp.g('prog')::uuid and position = 1));
insert into res values ('yêu cầu cần đạt của năm khác bị từ chối', pg_temp.fails(format('update public.exam_questions set outcome_id=(select o.id from public.exam_outcomes o join public.exam_programs p on p.id=o.program_id where p.academic_year_id=%L limit 1) where exam_id=%L', '00000000-0000-0000-0000-00000000aa02', pg_temp.g('exam')), 'không thuộc chương trình'));
update public.exams set status = 'ready' where id = pg_temp.g('exam')::uuid;

-- 4. Kỳ thi, phiếu
with s as (insert into public.exam_sessions(exam_id, title, opens_at, closes_at, show_result, status) values (pg_temp.g('exam')::uuid, 'KT', now() - interval '1 hour', now() + interval '2 hours', true, 'open') returning id)
insert into v select 'sess', id from s;
insert into res values ('lớp sai khối không phát phiếu được', pg_temp.fails(format('select public.exam_issue_class_tickets(%L, ''00000000-0000-0000-0000-00000000bb03'')', pg_temp.g('sess')), 'không đúng khối'));
insert into res select 'phát phiếu cả lớp', public.exam_issue_class_tickets(pg_temp.g('sess')::uuid, '00000000-0000-0000-0000-00000000bb06') = 3;
insert into res select 'phát lại không trùng', public.exam_issue_class_tickets(pg_temp.g('sess')::uuid, '00000000-0000-0000-0000-00000000bb06') = 0;
insert into v select 'c' || right(student_id::text, 1), code from public.exam_tickets where session_id = pg_temp.g('sess')::uuid;
insert into v select 't2', id from public.exam_tickets where code = pg_temp.g('c2');

-- 5. Phòng thi ẩn danh
set local role anon; select pg_temp.as_user('');
insert into res values ('khách không đọc được bảng phiếu', pg_temp.fails('select * from public.exam_tickets', 'permission denied'));
insert into res values ('khách không đọc được câu hỏi/đáp án', pg_temp.fails('select * from public.exam_questions', 'permission denied'));
insert into res values ('khách không gọi được hàm chấm', pg_temp.fails(format('select public.exam_grade(%L, ''[]'')', gen_random_uuid()), 'permission denied'));
insert into res select 'phòng thi mặc định đóng', public.exam_ticket_open(pg_temp.g('c1'), true) ->> 'error' ~ 'chưa mở';
insert into res select 'phòng đóng thì không lưu được bài', public.exam_ticket_save(pg_temp.g('c1'), gen_random_uuid(), '1') ->> 'error' ~ 'chưa mở';
reset role; update public.app_settings set value = 'true' where key = 'exam_room_open'; set local role anon;
insert into res select 'mã sai bị từ chối', public.exam_ticket_open('SAIMASAIMA') ->> 'error' ~ 'không đúng';
insert into res select 'xem phiếu chưa lộ câu hỏi', x ->> 'state' = 'ready' and not x ? 'questions' from public.exam_ticket_open(pg_temp.g('c1')) x;
insert into v select 'open', public.exam_ticket_open(lower(substr(pg_temp.g('c1'), 1, 5) || '-' || substr(pg_temp.g('c1'), 6)), true)::text;
insert into res select 'bắt đầu làm bài nhận đủ 4 câu', x ->> 'state' = 'working' and jsonb_array_length(x -> 'questions') = 4 from (select pg_temp.g('open')::jsonb x) z;
insert into res select 'đề gửi thí sinh không có đáp án, thang điểm', pg_temp.g('open') !~ '"answer"|"explanation"|"score"';
insert into v select 'q' || row_number() over (), q ->> 'id' from jsonb_array_elements(pg_temp.g('open')::jsonb -> 'questions') q;
select public.exam_ticket_save(pg_temp.g('c1'), pg_temp.g('q1')::uuid, '"B"'), public.exam_ticket_save(pg_temp.g('c1'), pg_temp.g('q2')::uuid, '["C","A"]'),
       public.exam_ticket_save(pg_temp.g('c1'), pg_temp.g('q3')::uuid, '" 1,5 "'), public.exam_ticket_save(pg_temp.g('c1'), pg_temp.g('q4')::uuid, '"Bài làm"') \g /dev/null
insert into res select 'câu hỏi lạ bị từ chối', public.exam_ticket_save(pg_temp.g('c1'), gen_random_uuid(), '"B"') ? 'error';
insert into res select 'câu trả lời quá dài bị từ chối', public.exam_ticket_save(pg_temp.g('c1'), pg_temp.g('q4')::uuid, to_jsonb(repeat('x', 40000))) ->> 'error' ~ 'quá dài';
insert into res select 'nộp bài: còn tự luận thì chờ chấm', x ->> 'state' = 'done' and (x -> 'result' ->> 'pending')::boolean from public.exam_ticket_submit(pg_temp.g('c1')) x;
insert into res select 'nộp rồi không lưu thêm được', public.exam_ticket_save(pg_temp.g('c1'), pg_temp.g('q1')::uuid, '"A"') ->> 'error' ~ 'đã nộp';
-- Hết giờ
select public.exam_ticket_open(pg_temp.g('c3'), true) \g /dev/null
select public.exam_ticket_save(pg_temp.g('c3'), pg_temp.g('q1')::uuid, '"A"') \g /dev/null
reset role; update public.exam_attempts set deadline_at = now() - interval '1 minute' where ticket_id = (select id from public.exam_tickets where code = pg_temp.g('c3')); set local role anon;
insert into res select 'hết giờ không lưu được', public.exam_ticket_save(pg_temp.g('c3'), pg_temp.g('q1')::uuid, '"B"') ->> 'error' ~ 'hết giờ';
insert into res select 'hết giờ tự nộp, bỏ trống tự luận = 0 điểm', (x -> 'result' ->> 'pct')::numeric = 0 and x -> 'result' ->> 'label' = 'Chưa đạt' from public.exam_ticket_open(pg_temp.g('c3'), true) x;
-- Dò mã: sau 30 lần sai, địa chỉ mạng đó bị chặn với mã mới, bài đang làm không ảnh hưởng
do $$ begin for i in 1..31 loop perform public.exam_ticket_open('DOMA' || i); end loop; end $$;
insert into res select 'dò mã bị chặn sau 30 lần', public.exam_ticket_open(pg_temp.g('c2')) ->> 'error' ~ 'quá nhiều';
insert into res select 'người đã vào thi không bị ảnh hưởng', not public.exam_ticket_open(pg_temp.g('c1')) ? 'error';

-- 6. Chấm
set local role authenticated; select pg_temp.as_user('00000000-0000-0000-0000-0000000000e3');
insert into v select 'a1', id from public.exam_attempts where student_id = '00000000-0000-0000-0000-00000000dd01';
insert into res values ('người chấm không sửa thẳng điểm trong bảng', pg_temp.fails('update public.exam_attempts set total_score=10', 'permission denied'));
insert into res select 'người chấm không thấy mã phiếu', count(*) = 0 from public.exam_tickets;
insert into res values ('điểm vượt thang bị từ chối', pg_temp.fails(format('select public.exam_grade(%L, ''[{"question_id":"%s","score":5}]'')', pg_temp.g('a1'), pg_temp.g('q4')), 'Điểm phải từ 0'));
insert into res values ('không chấm tay câu trắc nghiệm', pg_temp.fails(format('select public.exam_grade(%L, ''[{"question_id":"%s","score":1}]'')', pg_temp.g('a1'), pg_temp.g('q1')), 'hệ thống chấm'));
select public.exam_grade(pg_temp.g('a1')::uuid, format('[{"question_id":"%s","score":2,"feedback":"ok"}]', pg_temp.g('q4'))::jsonb, 'NX') \g /dev/null
insert into res select 'tổng điểm = tự động 6 + tự luận 2', status = 'graded' and total_score = 8 and max_score = 10 and result_label = 'Đạt' from public.exam_attempts where id = pg_temp.g('a1')::uuid;
insert into res values ('người chấm không phát phiếu được', pg_temp.fails(format('select public.exam_issue_class_tickets(%L, ''00000000-0000-0000-0000-00000000bb06'')', pg_temp.g('sess')), 'không có quyền'));

-- 7. Khóa đề, bài giấy, chấm lại, tổng hợp
select pg_temp.as_user('00000000-0000-0000-0000-0000000000e1');
insert into res values ('đề có bài làm thì khóa câu hỏi', pg_temp.fails(format('update public.exam_questions set prompt=''x'' where id=%L', pg_temp.g('q1')), 'bị khóa'));
insert into v select 'a2', public.exam_start_paper(pg_temp.g('t2')::uuid);
insert into res select 'bài giấy chờ nhập điểm', status = 'submitted' and mode = 'paper' from public.exam_attempts where id = pg_temp.g('a2')::uuid;
select public.exam_grade(pg_temp.g('a2')::uuid, (select jsonb_agg(jsonb_build_object('question_id', id, 'score', case position when 1 then 2 when 4 then 4 else 0 end)) from public.exam_questions where exam_id = pg_temp.g('exam')::uuid)) \g /dev/null
-- HS1: mạch 1 = (2+2)/6 = 66,67% (trọng số 3); mạch 2 = 4/4 = 100% (trọng số 1) => 75%; phủ 4/5 = 80%
insert into res select '% nắm kiến thức theo trọng số', mastery_pct = 75 and coverage_pct = 80 and last_pct = 80 and met from public.exam_v_student where student_id = '00000000-0000-0000-0000-00000000dd01';
-- HS2 (giấy): mạch 1 = 100%, mạch 2 = 0% => 75%
insert into res select 'bài giấy tính như bài máy', mastery_pct = 75 and last_pct = 60 from public.exam_v_student where student_id = '00000000-0000-0000-0000-00000000dd02';
insert into res select 'KPI lớp: 3/3 dự, 2 đạt, TB 50, tỉ lệ 66,7', assessed = 3 and enrolled = 3 and met_count = 2 and avg_pct = 50 and pass_rate = 66.7 and kpi_pass_rate = 60 from public.exam_v_class where program_id = pg_temp.g('prog')::uuid;
insert into res select 'lớp gắn đúng giáo viên bộ môn', count(*) = 1 from public.exam_v_teacher where staff_id = '00000000-0000-0000-0000-00000000cc01' and program_id = pg_temp.g('prog')::uuid and via = 'subject';
insert into res select 'tiểu học tính cho chủ nhiệm', count(*) > 5 from public.exam_v_teacher where staff_id = '00000000-0000-0000-0000-00000000cc02' and via = 'homeroom';
update public.exam_questions set answer = '"A"' where id = pg_temp.g('q1')::uuid;
insert into res select 'chấm lại sau khi sửa đáp án', public.exam_regrade(pg_temp.g('exam')::uuid) = 3;
insert into res select 'chấm lại: bài máy đổi điểm, tự luận và bài giấy giữ nguyên',
  (select total_score from public.exam_attempts where id = pg_temp.g('a1')::uuid) = 6 and (select total_score from public.exam_attempts where id = pg_temp.g('a2')::uuid) = 6;
insert into v select 'clone', public.exam_clone(pg_temp.g('exam')::uuid, (select id from public.exam_programs where academic_year_id = '00000000-0000-0000-0000-00000000aa02' and subject_code = 'toan' and grade_number = 6));
insert into res select 'nhân bản đề sang năm mới giữ liên kết yêu cầu', count(*) = 4 and count(q.outcome_id) = 4 from public.exam_questions q where exam_id = pg_temp.g('clone')::uuid;
-- Nhân bản đề có phần: mỗi câu chép đúng một lần
insert into v select 'c3x', public.exam_clone(id) from public.exams where title like '%Tiếng Anh A2%';
insert into res select 'nhân bản đề mẫu đủ câu, đủ phần', (select count(*) from public.exam_questions where exam_id = pg_temp.g('c3x')::uuid and section_id is not null) = 10
  and (select count(*) from public.exam_sections where exam_id = pg_temp.g('c3x')::uuid) = 3;
insert into res select 'đã phát phiếu thì không đổi thi thật thành thi thử', pg_temp.fails(format('update public.exam_sessions set official=false where id=%L', pg_temp.g('sess')), 'đã phát phiếu');

reset role; update public.exam_attempts set official = false where id = pg_temp.g('a2')::uuid; set local role authenticated;
insert into res select 'thi thử không tính KPI', count(*) = 0 from public.exam_v_student where student_id = '00000000-0000-0000-0000-00000000dd02';

-- 8. Năm đã khóa, tài khoản bị buộc đổi mật khẩu
reset role; update public.academic_years set status = 'archived' where id = '00000000-0000-0000-0000-00000000aa01'; set local role authenticated;
insert into res values ('năm đã khóa không sửa KPI', pg_temp.fails(format('update public.exam_programs set kpi_pass_rate=1 where id=%L', pg_temp.g('prog')), 'đã khóa'));
reset role; select set_config('request.uid', '', true); select set_config('app.allow_pwd_flag', '1', true);
update public.profiles set must_change_password = true where id = '00000000-0000-0000-0000-0000000000e1';
set local role authenticated; select pg_temp.as_user('00000000-0000-0000-0000-0000000000e1');
insert into res select 'bị buộc đổi mật khẩu thì mất quyền khảo thí', count(*) = 0 from public.exams;
reset role;

select case when ok then 'PASS' else 'FAIL' end || ' | ' || name from res order by ok, name;
do $$ begin if exists (select 1 from res where ok is not true) then raise exception 'Có kiểm tra khảo thí FAIL'; end if; end $$;
rollback;
