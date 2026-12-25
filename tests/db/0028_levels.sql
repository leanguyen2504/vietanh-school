-- Kiểm thử 0028: THPT dùng được bên trong, không lộ ra form công khai; khảo thí có lớp 10–12.
\set ON_ERROR_STOP 1
\set QUIET 1
\pset tuples_only on
begin;
grant usage on schema public, app to anon, authenticated;
create temp table res(name text, ok boolean);
create temp table v(k text primary key, val text);
grant all on res, v to public;
insert into auth.users(id, email) values ('00000000-0000-0000-0000-0000000000f1', 'lv-admin@test.invalid'), ('00000000-0000-0000-0000-0000000000f2', 'lv-teacher@test.invalid');
update public.profiles set role = 'admin', is_active = true where id = '00000000-0000-0000-0000-0000000000f1';
update public.profiles set role = 'teacher', is_active = true where id = '00000000-0000-0000-0000-0000000000f2';
insert into public.exam_access(profile_id, role) values ('00000000-0000-0000-0000-0000000000f1', 'owner');
insert into public.academic_years(id, name, start_date, end_date, status) values
 ('00000000-0000-0000-0000-00000000ab01', 'L2030-2031', '2030-08-01', '2031-05-31', 'draft'),
 ('00000000-0000-0000-0000-00000000ab02', 'L2031-2032', '2031-08-01', '2032-05-31', 'draft');

insert into res select 'THPT bật nội bộ, chưa công khai', is_active and not public_admission from public.school_levels where code = 'THPT';
insert into res select 'tiểu học, THCS vẫn công khai', bool_and(is_active and public_admission) from public.school_levels where code in ('TH', 'THCS');
insert into res select 'đại học có sẵn nhưng tắt', not is_active and not public_admission from public.school_levels where code = 'DH';
insert into res select 'có tổ THPT gắn đúng cấp', count(*) = 1 from public.departments d join public.school_levels l on l.id = d.level_id where d.code = 'THPT' and l.code = 'THPT';

set local role anon;
insert into res select 'form công khai chỉ có khối 1–9', jsonb_array_length(public.admission_public_options() -> 'grades') = 9;
reset role;
update public.school_levels set public_admission = true where code = 'THPT';
insert into res select 'bật công khai thì form có khối 1–12', jsonb_array_length(public.admission_public_options() -> 'grades') = 12;
update public.school_levels set is_active = false where code = 'THPT';
insert into res select 'tắt nội bộ thì form công khai cũng ẩn', jsonb_array_length(public.admission_public_options() -> 'grades') = 9;

-- Giáo viên không tự bật được công khai
grant select, update on public.school_levels to authenticated;
set local role authenticated;
select set_config('request.uid', '00000000-0000-0000-0000-0000000000f2', true);
update public.school_levels set public_admission = true where code = 'DH';
select set_config('request.uid', '00000000-0000-0000-0000-0000000000f1', true);
insert into res select 'giáo viên không bật được công khai', not public_admission from public.school_levels where code = 'DH';

-- Năm cũ chỉ có khối 1–9, sau đó mở THPT và chép sang năm mới
insert into v select 'a', public.exam_init_year('00000000-0000-0000-0000-00000000ab01');
insert into res select 'chưa bật THPT thì chỉ có khối 1–9', max(grade_number) = 9 from public.exam_programs where academic_year_id = '00000000-0000-0000-0000-00000000ab01';
reset role;
update public.school_levels set is_active = true where code = 'THPT';
delete from public.exam_programs where academic_year_id = '00000000-0000-0000-0000-00000000ab01' and subject_code = 'am_nhac' and grade_number = 6;
set local role authenticated;
insert into v select 'b', public.exam_init_year('00000000-0000-0000-0000-00000000ab02', '00000000-0000-0000-0000-00000000ab01');
insert into res select 'chép sang năm mới có thêm khối 10–12, mỗi khối 17 môn', count(*) = 51 from public.exam_programs where academic_year_id = '00000000-0000-0000-0000-00000000ab02' and grade_number >= 10;
insert into res select 'môn đã bỏ ở năm nguồn không bị thêm lại', count(*) = 0 from public.exam_programs where academic_year_id = '00000000-0000-0000-0000-00000000ab02' and subject_code = 'am_nhac' and grade_number = 6;
insert into res select 'mọi chương trình đều có mạch nội dung', count(*) = 0 from public.exam_programs p where p.academic_year_id = '00000000-0000-0000-0000-00000000ab02' and not exists (select 1 from public.exam_outcomes o where o.program_id = p.id);
insert into res select 'mạch riêng theo khối', count(*) = 1 from public.exam_outcomes o join public.exam_programs p on p.id = o.program_id where p.academic_year_id = '00000000-0000-0000-0000-00000000ab02' and p.subject_code = 'vat_li' and p.grade_number = 12 and o.title = 'Vật lí nhiệt';
insert into res select 'người dùng không gọi thẳng hàm nội bộ', not has_function_privilege('authenticated', 'app.exam_seed_year(uuid, boolean)', 'execute');
reset role;

select case when ok then 'PASS' else 'FAIL' end || ' | ' || name from res order by ok, name;
do $$ begin if exists (select 1 from res where ok is not true) then raise exception 'Có kiểm tra cấp học FAIL'; end if; end $$;
rollback;
