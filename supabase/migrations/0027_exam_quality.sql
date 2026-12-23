-- =====================================================================
-- 0027 — Kiểm định chất lượng đào tạo (web con khao-thi/)
--  1. Danh mục môn học; kế hoạch + KPI theo năm; chương trình môn × khối theo năm; yêu cầu cần đạt
--  2. Đề gắn với chương trình của từng năm, câu hỏi gắn với yêu cầu cần đạt
--  3. Kỳ thi, phiếu dự thi (mã riêng từng người, học sinh KHÔNG cần tài khoản), phòng thi công khai có công tắc
--  4. Chấm tự động / chấm tay ở máy chủ; khóa đề khi đã có bài làm
--  5. View tổng hợp: học sinh, lớp, giáo viên so với KPI
-- Quyền: chỉ người có dòng trong public.exam_access. Phòng thi mặc định ĐÓNG (app_settings.exam_room_open = false).
-- Rollback: supabase/rollback/0027_exam_quality.down.sql (không xóa dữ liệu)
-- =====================================================================

-- ---------- 0. Người đang bị buộc đổi mật khẩu cũng không có quyền khảo thí (đồng bộ với app.my_role) ----------
create or replace function app.exam_role() returns text
language sql stable security definer set search_path = '' as $$
  select a.role from public.exam_access a where a.profile_id = auth.uid() and app.is_staff()
$$;

-- ---------- 1. Môn học, kế hoạch năm, chương trình ----------
create table public.exam_subjects (
  code text primary key check (code ~ '^[a-z_]{2,30}$'),
  name text not null,
  aliases text[] not null default '{}',             -- cách ghi khác trong phân công giảng dạy
  grade_from int not null check (grade_from between 1 and 12),
  grade_to int not null check (grade_to between 1 and 12),
  scored boolean not null default true,             -- false = môn đánh giá bằng nhận xét
  strands jsonb not null default '{}'::jsonb,       -- mạch nội dung theo cấp: {"TH":[...],"THCS":[...]}
  sort_order int not null default 0,
  is_active boolean not null default true,
  check (grade_to >= grade_from)
);

-- Yêu cầu + KPI chung của cả năm
create table public.exam_year_plans (
  academic_year_id uuid primary key references public.academic_years(id),
  legal_basis text check (char_length(legal_basis) <= 5000),
  requirements text check (char_length(requirements) <= 10000),
  kpi_mastery_pct numeric(5,2) not null default 50 check (kpi_mastery_pct between 0 and 100),
  kpi_pass_rate numeric(5,2) not null default 80 check (kpi_pass_rate between 0 and 100),
  kpi_avg_pct numeric(5,2) not null default 65 check (kpi_avg_pct between 0 and 100),
  status text not null default 'draft' check (status in ('draft', 'approved')),
  approved_by uuid references public.profiles(id) on delete set null,
  approved_at timestamptz,
  updated_at timestamptz not null default now()
);

-- Chương trình một môn ở một khối trong một năm. KPI để trống = dùng KPI chung của năm.
create table public.exam_programs (
  id uuid primary key default gen_random_uuid(),
  academic_year_id uuid not null references public.exam_year_plans(academic_year_id),
  subject_code text not null references public.exam_subjects(code),
  grade_number int not null check (grade_number between 1 and 12),
  requirements text check (char_length(requirements) <= 10000),
  kpi_mastery_pct numeric(5,2) check (kpi_mastery_pct between 0 and 100),
  kpi_pass_rate numeric(5,2) check (kpi_pass_rate between 0 and 100),
  kpi_avg_pct numeric(5,2) check (kpi_avg_pct between 0 and 100),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (academic_year_id, subject_code, grade_number)
);

create table public.exam_outcomes (
  id uuid primary key default gen_random_uuid(),
  program_id uuid not null references public.exam_programs(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 300),
  detail text check (char_length(detail) <= 4000),
  weight numeric(6,2) not null default 1 check (weight > 0 and weight <= 100),
  position int not null default 0,
  unique (program_id, title)
);

-- ---------- 2. Đề và câu hỏi ----------
alter table public.exams
  add column program_id uuid references public.exam_programs(id),
  add column purpose text not null default 'practice' check (purpose in ('practice', 'diagnostic', 'periodic', 'final')),
  add column source_exam_id uuid references public.exams(id) on delete set null;
create index exams_program_idx on public.exams(program_id);
alter table public.exam_questions
  add column outcome_id uuid references public.exam_outcomes(id) on delete set null,
  add column cognitive text check (cognitive in ('NB', 'TH', 'VD'));
create index exam_questions_outcome_idx on public.exam_questions(outcome_id);

-- ---------- 3. Kỳ thi và phiếu dự thi ----------
create table public.exam_sessions (
  id uuid primary key default gen_random_uuid(),
  exam_id uuid not null references public.exams(id),
  title text not null check (char_length(title) between 1 and 200),
  audience text not null default 'student' check (audience in ('student', 'staff')),
  opens_at timestamptz not null,
  closes_at timestamptz not null,
  official boolean not null default true,           -- true = tính vào KPI; false = thi thử
  show_result boolean not null default false,       -- cho thí sinh xem điểm sau khi nộp
  status text not null default 'draft' check (status in ('draft', 'open', 'closed')),
  created_by uuid default auth.uid() references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  check (closes_at > opens_at)
);
create index exam_sessions_exam_idx on public.exam_sessions(exam_id);

create table public.exam_tickets (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.exam_sessions(id),
  code text not null unique check (code ~ '^[2-9A-HJ-NP-Z]{10}$'),
  student_id uuid references public.students(id),
  staff_id uuid references public.staff(id),
  class_id uuid references public.classes(id),      -- lớp tại thời điểm thi
  candidate_name text not null,
  created_at timestamptz not null default now(),
  check (num_nonnulls(student_id, staff_id) = 1),
  unique (session_id, student_id),
  unique (session_id, staff_id)
);

alter table public.exam_attempts
  add column session_id uuid references public.exam_sessions(id),
  add column ticket_id uuid unique references public.exam_tickets(id),
  add column class_id uuid references public.classes(id),
  add column official boolean not null default false,
  add column deadline_at timestamptz,
  add column save_count int not null default 0;
create index exam_attempts_student_idx on public.exam_attempts(student_id);
create index exam_attempts_session_idx on public.exam_attempts(session_id);
alter table public.exam_attempts drop constraint exam_attempts_mode_check;
alter table public.exam_attempts add constraint exam_attempts_mode_check check (mode in ('test', 'self', 'review', 'paper'));

-- Đếm lần nhập sai mã theo địa chỉ mạng (chỉ lưu giá trị băm). Không ai đọc trực tiếp.
create table public.exam_ticket_failures (
  id bigint generated always as identity primary key,
  ip_hash text not null,
  at timestamptz not null default now()
);
create index exam_ticket_failures_idx on public.exam_ticket_failures(ip_hash, at);

insert into public.app_settings(key, value) values ('exam_room_open', 'false'::jsonb) on conflict (key) do nothing;

-- ---------- 4. RLS ----------
do $$
declare t text;
begin
  foreach t in array array['exam_subjects','exam_year_plans','exam_programs','exam_outcomes','exam_sessions','exam_tickets','exam_ticket_failures'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from public, anon, authenticated', t);
  end loop;
  foreach t in array array['exam_subjects','exam_year_plans','exam_programs','exam_outcomes','exam_sessions'] loop
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('create policy %I on public.%I for select to authenticated using (app.can_exam())', t || '_read', t);
    execute format('create policy %I on public.%I for all to authenticated using (app.can_exam_manage()) with check (app.can_exam_manage())', t || '_write', t);
  end loop;
  foreach t in array array['exam_year_plans','exam_programs','exam_sessions','exam_tickets'] loop
    execute format('create trigger %I after insert or update or delete on public.%I for each row execute function app.audit_row()', t || '_audit', t);
  end loop;
end $$;
-- Mã phiếu chỉ người quản lý đọc; phát hành qua RPC
grant select on public.exam_tickets to authenticated;
create policy exam_tickets_read on public.exam_tickets for select to authenticated using (app.can_exam_manage());
-- Bài làm và điểm: chỉ đọc trực tiếp; mọi thay đổi đi qua RPC để điểm không bị sửa tay
revoke insert, update, delete on public.exam_attempts, public.exam_answers from authenticated;

create trigger exam_programs_touch before update on public.exam_programs for each row execute function app.touch_updated_at();

-- ---------- 5. Trigger toàn vẹn ----------
create or replace function app.exam_year_locked(p_year uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.academic_years y where y.id = p_year and y.status in ('locked', 'archived'))
$$;

-- Năm đã khóa / lưu trữ: không sửa yêu cầu, KPI. Sửa KPI đã duyệt => quay về nháp, phải duyệt lại.
create or replace function app.guard_exam_plan() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if app.exam_year_locked(new.academic_year_id) then raise exception 'Năm học đã khóa, không sửa được yêu cầu và KPI'; end if;
  if tg_op = 'UPDATE' and new.academic_year_id <> old.academic_year_id then raise exception 'Không đổi được năm học của kế hoạch'; end if;
  new.updated_at := now();
  if tg_op = 'UPDATE' and old.status = 'approved' and new.status = 'approved'
     and (new.legal_basis, new.requirements, new.kpi_mastery_pct, new.kpi_pass_rate, new.kpi_avg_pct)
         is distinct from (old.legal_basis, old.requirements, old.kpi_mastery_pct, old.kpi_pass_rate, old.kpi_avg_pct) then
    new.status := 'draft';
  end if;
  if new.status = 'draft' then
    new.approved_by := null; new.approved_at := null;
  elsif tg_op = 'INSERT' or old.status <> 'approved' then
    new.approved_by := auth.uid(); new.approved_at := now();
  else
    new.approved_by := old.approved_by; new.approved_at := old.approved_at;
  end if;
  return new;
end $$;
create trigger exam_year_plans_guard before insert or update on public.exam_year_plans for each row execute function app.guard_exam_plan();

create or replace function app.guard_exam_program() returns trigger
language plpgsql security definer set search_path = '' as $$
declare r public.exam_programs := coalesce(new, old);
begin
  if app.exam_year_locked(r.academic_year_id) then raise exception 'Năm học đã khóa, không sửa được chương trình'; end if;
  if tg_op = 'UPDATE' then
    if (new.academic_year_id, new.subject_code, new.grade_number) is distinct from (old.academic_year_id, old.subject_code, old.grade_number) then
      raise exception 'Không đổi được năm, môn, khối của chương trình; hãy tạo chương trình mới';
    end if;
    if (new.requirements, new.kpi_mastery_pct, new.kpi_pass_rate, new.kpi_avg_pct)
       is not distinct from (old.requirements, old.kpi_mastery_pct, old.kpi_pass_rate, old.kpi_avg_pct) then return new; end if;
  end if;
  update public.exam_year_plans set status = 'draft' where academic_year_id = r.academic_year_id and status = 'approved';
  return r;
end $$;
create trigger exam_programs_guard before insert or update or delete on public.exam_programs for each row execute function app.guard_exam_program();

create or replace function app.guard_exam_outcome() returns trigger
language plpgsql security definer set search_path = '' as $$
declare r public.exam_outcomes := coalesce(new, old); y uuid;
begin
  select academic_year_id into y from public.exam_programs where id = r.program_id;
  if y is not null and app.exam_year_locked(y) then raise exception 'Năm học đã khóa, không sửa được yêu cầu cần đạt'; end if;
  if tg_op = 'UPDATE' and new.program_id <> old.program_id then raise exception 'Không chuyển yêu cầu sang chương trình khác'; end if;
  if y is not null then
    update public.exam_year_plans set status = 'draft' where academic_year_id = y and status = 'approved';
  end if;
  return r;
end $$;
create trigger exam_outcomes_guard before insert or update or delete on public.exam_outcomes for each row execute function app.guard_exam_outcome();

-- Đề: thông tin môn / khối lấy từ chương trình; chỉ chuyển "sẵn sàng" khi đủ câu hỏi và đáp án
create or replace function app.guard_exam() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'UPDATE' and new.program_id is distinct from old.program_id
     and exists (select 1 from public.exam_attempts a where a.exam_id = new.id) then
    raise exception 'Đề đã có bài làm, không đổi được chương trình';
  end if;
  if new.program_id is not null then
    select s.name, 'Lớp ' || p.grade_number into new.subject, new.grade_label
    from public.exam_programs p join public.exam_subjects s on s.code = p.subject_code where p.id = new.program_id;
  end if;
  if new.status = 'ready' and (tg_op = 'INSERT' or old.status <> 'ready') then
    if not exists (select 1 from public.exam_questions q where q.exam_id = new.id and q.points > 0) then
      raise exception 'Đề chưa có câu hỏi nào có điểm';
    end if;
    if exists (select 1 from public.exam_questions q where q.exam_id = new.id
               and q.kind in ('single', 'multi', 'true_false', 'short')
               and (q.answer is null or q.answer in ('null'::jsonb, '[]'::jsonb, '""'::jsonb))) then
      raise exception 'Còn câu hỏi chấm tự động chưa có đáp án';
    end if;
  end if;
  return new;
end $$;
create trigger exams_guard before insert or update on public.exams for each row execute function app.guard_exam();

-- Câu hỏi: khóa nội dung khi đề đã có bài làm (vẫn sửa được đáp án, lời giải, yêu cầu cần đạt rồi chấm lại)
create or replace function app.guard_exam_question() returns trigger
language plpgsql security definer set search_path = '' as $$
declare r public.exam_questions := coalesce(new, old);
begin
  if exists (select 1 from public.exam_attempts a where a.exam_id = r.exam_id) then
    if tg_op <> 'UPDATE' or (new.exam_id, new.kind, new.prompt, new.options, new.points)
       is distinct from (old.exam_id, old.kind, old.prompt, old.options, old.points) then
      raise exception 'Đề đã có bài làm nên câu hỏi bị khóa. Hãy nhân bản đề để sửa.';
    end if;
  end if;
  if tg_op <> 'DELETE' then
    if new.section_id is not null and not exists (select 1 from public.exam_sections s where s.id = new.section_id and s.exam_id = new.exam_id) then
      raise exception 'Phần không thuộc đề này';
    end if;
    if new.outcome_id is not null and not exists (
      select 1 from public.exam_outcomes o join public.exams e on e.program_id = o.program_id
      where o.id = new.outcome_id and e.id = new.exam_id) then
      raise exception 'Yêu cầu cần đạt không thuộc chương trình của đề';
    end if;
  end if;
  return r;
end $$;
create trigger exam_questions_guard before insert or update or delete on public.exam_questions for each row execute function app.guard_exam_question();

-- Phần / đoạn văn dùng chung cũng khóa khi đề đã có bài làm
create or replace function app.guard_exam_section() returns trigger
language plpgsql security definer set search_path = '' as $$
declare r public.exam_sections := coalesce(new, old);
begin
  if exists (select 1 from public.exam_attempts a where a.exam_id = r.exam_id) then
    raise exception 'Đề đã có bài làm nên bị khóa. Hãy nhân bản đề để sửa.';
  end if;
  return r;
end $$;
create trigger exam_sections_guard before insert or update or delete on public.exam_sections for each row execute function app.guard_exam_section();

-- Kỳ thi: không đổi đề sau khi đã phát phiếu
create or replace function app.guard_exam_session() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'UPDATE' and (new.exam_id, new.audience, new.official) is distinct from (old.exam_id, old.audience, old.official)
     and exists (select 1 from public.exam_tickets t where t.session_id = new.id) then
    raise exception 'Kỳ thi đã phát phiếu, không đổi được đề, đối tượng hoặc cách tính KPI';
  end if;
  if new.status = 'open' and not exists (select 1 from public.exams e where e.id = new.exam_id and e.status = 'ready') then
    raise exception 'Đề chưa ở trạng thái sẵn sàng';
  end if;
  return new;
end $$;
create trigger exam_sessions_guard before insert or update on public.exam_sessions for each row execute function app.guard_exam_session();

-- ---------- 6. Chấm điểm ----------
create or replace function app.exam_norm(t text) returns text
language sql immutable set search_path = '' as $$
  select case when x ~ '^-?[0-9]+,[0-9]+$' then replace(x, ',', '.') else x end
  from (select lower(regexp_replace(btrim(coalesce(t, '')), '\s+', ' ', 'g')) x) s
$$;

create or replace function app.exam_is_correct(p_kind text, p_answer jsonb, p_response jsonb) returns boolean
language plpgsql immutable set search_path = '' as $$
begin
  if p_answer is null or p_response is null then return false; end if;
  if p_kind in ('single', 'true_false') then return p_response = p_answer; end if;
  if p_kind = 'multi' then
    if jsonb_typeof(p_answer) <> 'array' or jsonb_typeof(p_response) <> 'array' then return false; end if;
    return p_answer @> p_response and p_response @> p_answer;
  end if;
  if p_kind = 'short' then
    if jsonb_typeof(p_response) not in ('string', 'number') then return false; end if;
    return exists (
      select 1 from jsonb_array_elements_text(case when jsonb_typeof(p_answer) = 'array' then p_answer else jsonb_build_array(p_answer) end) x
      where app.exam_norm(x) = app.exam_norm(p_response #>> '{}') and app.exam_norm(x) <> '');
  end if;
  return false;
end $$;

-- Tính lại điểm một bài. Câu tự động do hệ thống chấm; câu tự luận / phiếu / bài giấy chờ người chấm.
create or replace function app.exam_finalize(p_attempt uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare a public.exam_attempts; v_auto numeric; v_manual numeric; v_max numeric; v_pending boolean; v_label text; v_pct numeric;
begin
  select * into a from public.exam_attempts where id = p_attempt for update;
  insert into public.exam_answers(attempt_id, question_id)
    select a.id, q.id from public.exam_questions q where q.exam_id = a.exam_id
    on conflict do nothing;
  if a.mode <> 'paper' then
    update public.exam_answers x set
      is_correct = app.exam_is_correct(q.kind, q.answer, x.response),
      score = case when app.exam_is_correct(q.kind, q.answer, x.response) then q.points else 0 end
    from public.exam_questions q
    where x.attempt_id = a.id and q.id = x.question_id and q.kind in ('single', 'multi', 'true_false', 'short');
    -- Tự luận bỏ trống = 0 điểm, không cần chấm
    update public.exam_answers x set score = 0
    from public.exam_questions q
    where x.attempt_id = a.id and q.id = x.question_id and q.kind = 'essay' and x.score is null
      and btrim(coalesce(x.response #>> '{}', '')) = '';
  end if;
  select coalesce(sum(x.score) filter (where a.mode <> 'paper' and q.kind in ('single', 'multi', 'true_false', 'short')), 0),
         coalesce(sum(x.score) filter (where a.mode = 'paper' or q.kind in ('essay', 'rubric')), 0),
         coalesce(sum(q.points), 0), bool_or(x.score is null)
    into v_auto, v_manual, v_max, v_pending
  from public.exam_answers x join public.exam_questions q on q.id = x.question_id where x.attempt_id = a.id;
  if not v_pending and v_max > 0 then
    v_pct := (v_auto + v_manual) / v_max * 100;
    select r ->> 'label' into v_label from public.exams e, jsonb_array_elements(e.level_rules) r
      where e.id = a.exam_id and (r ->> 'min_pct')::numeric <= v_pct order by (r ->> 'min_pct')::numeric desc limit 1;
  end if;
  update public.exam_attempts set
    auto_score = v_auto, manual_score = v_manual, max_score = v_max,
    total_score = case when v_pending then null else v_auto + v_manual end,
    result_label = v_label,
    status = case when v_pending then 'submitted' else 'graded' end,
    submitted_at = coalesce(submitted_at, now()),
    graded_at = case when v_pending then null else now() end,
    graded_by = case when v_pending then null else auth.uid() end
  where id = a.id;
end $$;

-- Người chấm nhập điểm: p_scores = [{"question_id": "...", "score": 1.5, "feedback": "..."}]
create or replace function public.exam_grade(p_attempt uuid, p_scores jsonb, p_comment text default null) returns void
language plpgsql security definer set search_path = '' as $$
declare a public.exam_attempts; r record;
begin
  if not app.can_exam_grade() then raise exception 'Bạn không có quyền chấm bài'; end if;
  select * into a from public.exam_attempts where id = p_attempt for update;
  if a.id is null then raise exception 'Không tìm thấy bài làm'; end if;
  if a.status = 'in_progress' then raise exception 'Thí sinh chưa nộp bài'; end if;
  for r in select s.question_id, s.score, left(s.feedback, 2000) feedback, q.points, q.kind, q.id qid
           from jsonb_to_recordset(p_scores) as s(question_id uuid, score numeric, feedback text)
           left join public.exam_questions q on q.id = s.question_id and q.exam_id = a.exam_id loop
    if r.qid is null then raise exception 'Câu hỏi không thuộc đề này'; end if;
    if a.mode <> 'paper' and r.kind not in ('essay', 'rubric') then raise exception 'Câu trắc nghiệm do hệ thống chấm'; end if;
    if r.score is not null and (r.score < 0 or r.score > r.points) then raise exception 'Điểm phải từ 0 đến %', r.points; end if;
    insert into public.exam_answers(attempt_id, question_id, score, feedback, updated_at)
      values (a.id, r.question_id, r.score, r.feedback, now())
      on conflict (attempt_id, question_id) do update set score = excluded.score, feedback = excluded.feedback, updated_at = now();
  end loop;
  update public.exam_attempts set comment = left(p_comment, 2000) where id = a.id;
  perform app.exam_finalize(a.id);
end $$;

-- Sửa đáp án xong thì chấm lại mọi bài đã nộp của đề
create or replace function public.exam_regrade(p_exam uuid) returns int
language plpgsql security definer set search_path = '' as $$
declare r record; n int := 0;
begin
  if not app.can_exam_manage() then raise exception 'Bạn không có quyền chấm lại'; end if;
  for r in select id from public.exam_attempts where exam_id = p_exam and status <> 'in_progress' loop
    perform app.exam_finalize(r.id); n := n + 1;
  end loop;
  return n;
end $$;

-- ---------- 7. Phát phiếu, nhập bài giấy, đóng kỳ thi ----------
create or replace function app.exam_new_code() returns text
language plpgsql volatile set search_path = '' as $$
declare b bytea := uuid_send(gen_random_uuid()); s text := ''; i int;
begin
  -- 10 ký tự × 5 bit = 50 bit ngẫu nhiên; bỏ byte 6 và 8 (chứa bit cố định của UUID v4)
  foreach i in array array[0,1,2,3,4,5,9,10,11,12] loop
    s := s || substr('23456789ABCDEFGHJKLMNPQRSTUVWXYZ', get_byte(b, i) % 32 + 1, 1);
  end loop;
  return s;
end $$;

create or replace function public.exam_issue_class_tickets(p_session uuid, p_class uuid) returns int
language plpgsql security definer set search_path = '' as $$
declare s public.exam_sessions; p public.exam_programs; n int;
begin
  if not app.can_exam_manage() then raise exception 'Bạn không có quyền phát phiếu dự thi'; end if;
  select * into s from public.exam_sessions where id = p_session;
  if s.id is null or s.status = 'closed' then raise exception 'Kỳ thi không tồn tại hoặc đã đóng'; end if;
  if s.audience <> 'student' then raise exception 'Kỳ thi này dành cho giáo viên'; end if;
  select pr.* into p from public.exams e join public.exam_programs pr on pr.id = e.program_id where e.id = s.exam_id;
  if p.id is not null and not exists (
    select 1 from public.classes c join public.grades g on g.id = c.grade_id
    where c.id = p_class and c.academic_year_id = p.academic_year_id and g.grade_number = p.grade_number) then
    raise exception 'Lớp không đúng khối hoặc năm học của đề';
  end if;
  insert into public.exam_tickets(session_id, code, student_id, class_id, candidate_name)
    select s.id, app.exam_new_code(), st.id, p_class, st.full_name
    from public.enrollments en join public.students st on st.id = en.student_id
    where en.class_id = p_class and en.status = 'active'
    on conflict (session_id, student_id) do nothing;
  get diagnostics n = row_count;
  return n;
end $$;

create or replace function public.exam_issue_staff_tickets(p_session uuid, p_staff uuid[]) returns int
language plpgsql security definer set search_path = '' as $$
declare n int;
begin
  if not app.can_exam_manage() then raise exception 'Bạn không có quyền phát phiếu dự thi'; end if;
  if not exists (select 1 from public.exam_sessions where id = p_session and audience = 'staff' and status <> 'closed') then
    raise exception 'Kỳ thi không dành cho giáo viên hoặc đã đóng';
  end if;
  insert into public.exam_tickets(session_id, code, staff_id, candidate_name)
    select p_session, app.exam_new_code(), st.id, st.full_name
    from public.staff st where st.id = any(p_staff) and st.status = 'working'
    on conflict (session_id, staff_id) do nothing;
  get diagnostics n = row_count;
  return n;
end $$;

-- Thi trên giấy: tạo bài làm trống để nhập điểm từng câu
create or replace function public.exam_start_paper(p_ticket uuid) returns uuid
language plpgsql security definer set search_path = '' as $$
declare t public.exam_tickets; s public.exam_sessions; v uuid;
begin
  if not app.can_exam_manage() then raise exception 'Bạn không có quyền nhập bài giấy'; end if;
  select * into t from public.exam_tickets where id = p_ticket;
  select * into s from public.exam_sessions where id = t.session_id;
  if s.id is null then raise exception 'Không tìm thấy phiếu dự thi'; end if;
  if s.status = 'draft' or s.opens_at > now() then raise exception 'Kỳ thi chưa mở'; end if;
  select id into v from public.exam_attempts where ticket_id = t.id;
  if v is not null then return v; end if;
  insert into public.exam_attempts(exam_id, session_id, ticket_id, class_id, candidate_type, student_id, staff_id, candidate_name, mode, status, official, started_at, submitted_at)
    values (s.exam_id, s.id, t.id, t.class_id, case when t.student_id is null then 'staff' else 'student' end, t.student_id, t.staff_id, t.candidate_name,
            'paper', 'submitted', s.official, s.opens_at, least(now(), s.closes_at))
    on conflict (ticket_id) do nothing returning id into v;
  if v is null then
    select id into v from public.exam_attempts where ticket_id = t.id;
  else
    perform app.exam_finalize(v);
  end if;
  return v;
end $$;

-- Đóng kỳ thi: nộp hộ các bài còn dở với phần đã lưu
create or replace function public.exam_close_session(p_session uuid) returns int
language plpgsql security definer set search_path = '' as $$
declare r record; n int := 0;
begin
  if not app.can_exam_manage() then raise exception 'Bạn không có quyền đóng kỳ thi'; end if;
  update public.exam_sessions set status = 'closed' where id = p_session;
  for r in select id from public.exam_attempts where session_id = p_session and status = 'in_progress' loop
    perform app.exam_finalize(r.id); n := n + 1;
  end loop;
  return n;
end $$;

-- ---------- 8. Phòng thi (gọi được khi chưa đăng nhập, chỉ bằng mã phiếu) ----------
create or replace function app.exam_ip_hash() returns text
language plpgsql stable set search_path = '' as $$
declare h jsonb;
begin
  h := coalesce(nullif(current_setting('request.headers', true), ''), '{}')::jsonb;
  return md5(coalesce(h ->> 'cf-connecting-ip', split_part(h ->> 'x-forwarded-for', ',', 1), 'unknown'));
exception when others then return md5('unknown');
end $$;

-- p_start = false: chỉ xem thông tin phiếu; true: bắt đầu / tiếp tục làm bài. Lỗi trả về {"error": "..."}.
create or replace function public.exam_ticket_open(p_code text, p_start boolean default false) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare t public.exam_tickets; s public.exam_sessions; e public.exams; a public.exam_attempts; v_ip text := app.exam_ip_hash(); info jsonb;
begin
  if char_length(coalesce(p_code, '')) > 40 then return jsonb_build_object('error', 'Mã dự thi không đúng.'); end if;
  if not (app.setting_bool('exam_room_open') or app.can_exam_manage()) then
    return jsonb_build_object('error', 'Phòng thi chưa mở.');
  end if;
  if (select count(*) from public.exam_ticket_failures f where f.ip_hash = v_ip and f.at > now() - interval '10 minutes') >= 30 then
    -- Bài đang làm dở vẫn tiếp tục được, chỉ chặn việc dò mã mới
    if not exists (select 1 from public.exam_tickets x join public.exam_attempts y on y.ticket_id = x.id
                   where x.code = upper(regexp_replace(p_code, '[^0-9A-Za-z]', '', 'g'))) then
      return jsonb_build_object('error', 'Nhập sai quá nhiều lần. Vui lòng thử lại sau 10 phút.');
    end if;
  end if;
  select * into t from public.exam_tickets where code = upper(regexp_replace(p_code, '[^0-9A-Za-z]', '', 'g'));
  if t.id is null then
    delete from public.exam_ticket_failures where at < now() - interval '1 day';
    insert into public.exam_ticket_failures(ip_hash) values (v_ip);
    return jsonb_build_object('error', 'Mã dự thi không đúng.');
  end if;
  select * into s from public.exam_sessions where id = t.session_id;
  select * into e from public.exams where id = s.exam_id;
  select * into a from public.exam_attempts where ticket_id = t.id;

  -- Hết giờ mà chưa nộp: nộp phần đã lưu
  if a.status = 'in_progress' and now() > a.deadline_at then
    perform app.exam_finalize(a.id);
    select * into a from public.exam_attempts where id = a.id;
  end if;

  info := jsonb_build_object('title', s.title, 'subject', e.subject, 'candidate', t.candidate_name, 'duration_min', e.duration_min,
    'instructions', e.instructions, 'official', s.official,
    'questions_count', (select count(*) from public.exam_questions q where q.exam_id = e.id));
  if a.status in ('submitted', 'graded') then
    return info || jsonb_build_object('state', 'done', 'result', case when s.show_result then
      case when a.status = 'graded' then jsonb_build_object('score', a.total_score, 'max', a.max_score,
        'pct', round(a.total_score / nullif(a.max_score, 0) * 100, 1), 'label', a.result_label)
      else jsonb_build_object('pending', true) end end);
  end if;
  if a.id is null then
    if s.status <> 'open' or e.status <> 'ready' or now() < s.opens_at then return info || jsonb_build_object('state', 'waiting', 'opens_at', s.opens_at); end if;
    if now() >= s.closes_at then return info || jsonb_build_object('state', 'closed'); end if;
    if not coalesce(p_start, false) then return info || jsonb_build_object('state', 'ready'); end if;
    insert into public.exam_attempts(exam_id, session_id, ticket_id, class_id, candidate_type, student_id, staff_id, candidate_name, mode, status, official, deadline_at)
      values (e.id, s.id, t.id, t.class_id, case when t.student_id is null then 'staff' else 'student' end, t.student_id, t.staff_id, t.candidate_name,
              'test', 'in_progress', s.official, least(s.closes_at, now() + make_interval(mins => coalesce(e.duration_min, 600))))
      on conflict (ticket_id) do nothing;
    select * into a from public.exam_attempts where ticket_id = t.id;
  elsif not coalesce(p_start, false) then
    return info || jsonb_build_object('state', 'resume', 'deadline_at', a.deadline_at, 'now', now());
  end if;
  -- Trả câu hỏi KHÔNG kèm đáp án, lời giải, thang điểm của lựa chọn
  return info || jsonb_build_object('state', 'working', 'deadline_at', a.deadline_at, 'now', now(),
    'sections', coalesce((select jsonb_agg(jsonb_build_object('id', x.id, 'title', x.title, 'passage', x.passage) order by x.position)
                          from public.exam_sections x where x.exam_id = e.id), '[]'::jsonb),
    'questions', coalesce((select jsonb_agg(jsonb_build_object('id', q.id, 'section_id', q.section_id, 'kind', q.kind, 'prompt', q.prompt, 'points', q.points,
                             'options', coalesce((select jsonb_agg(jsonb_build_object('key', o ->> 'key', 'text', o ->> 'text')) from jsonb_array_elements(q.options) o), '[]'::jsonb))
                             order by coalesce(sec.position, 0), q.position)
                           from public.exam_questions q left join public.exam_sections sec on sec.id = q.section_id where q.exam_id = e.id), '[]'::jsonb),
    'responses', coalesce((select jsonb_object_agg(x.question_id, x.response) from public.exam_answers x where x.attempt_id = a.id and x.response is not null), '{}'::jsonb));
end $$;

create or replace function public.exam_ticket_save(p_code text, p_question uuid, p_response jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare a public.exam_attempts;
begin
  if not (app.setting_bool('exam_room_open') or app.can_exam_manage()) then return jsonb_build_object('error', 'Phòng thi chưa mở.'); end if;
  if octet_length(coalesce(p_response::text, '')) > 30000 then return jsonb_build_object('error', 'Câu trả lời quá dài.'); end if;
  select x.* into a from public.exam_attempts x join public.exam_tickets t on t.id = x.ticket_id where t.code = upper(regexp_replace(left(p_code, 40), '[^0-9A-Za-z]', '', 'g')) for update of x;
  if a.id is null then return jsonb_build_object('error', 'Mã dự thi không đúng.'); end if;
  if a.status <> 'in_progress' then return jsonb_build_object('error', 'Bài đã nộp.'); end if;
  if now() > a.deadline_at + interval '10 seconds' then return jsonb_build_object('error', 'Đã hết giờ làm bài.'); end if;
  if a.save_count >= 5000 then return jsonb_build_object('error', 'Đã lưu quá nhiều lần, hãy báo giám thị.'); end if;
  if not exists (select 1 from public.exam_questions q where q.id = p_question and q.exam_id = a.exam_id) then
    return jsonb_build_object('error', 'Câu hỏi không thuộc đề này.');
  end if;
  insert into public.exam_answers(attempt_id, question_id, response, updated_at) values (a.id, p_question, p_response, now())
    on conflict (attempt_id, question_id) do update set response = excluded.response, updated_at = now();
  update public.exam_attempts set save_count = save_count + 1 where id = a.id;
  return jsonb_build_object('ok', true);
end $$;

create or replace function public.exam_ticket_submit(p_code text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare a public.exam_attempts;
begin
  if not (app.setting_bool('exam_room_open') or app.can_exam_manage()) then return jsonb_build_object('error', 'Phòng thi chưa mở.'); end if;
  select x.* into a from public.exam_attempts x join public.exam_tickets t on t.id = x.ticket_id where t.code = upper(regexp_replace(left(p_code, 40), '[^0-9A-Za-z]', '', 'g')) for update of x;
  if a.id is null then return jsonb_build_object('error', 'Mã dự thi không đúng.'); end if;
  if a.status = 'in_progress' then perform app.exam_finalize(a.id); end if;
  return public.exam_ticket_open(p_code, false);
end $$;

-- ---------- 9. Khởi tạo / chép chương trình theo năm, nhân bản đề ----------
create or replace function app.exam_seed_year(p_year uuid) returns int
language plpgsql security definer set search_path = '' as $$
declare r record; v uuid; n int := 0;
begin
  insert into public.exam_year_plans(academic_year_id) values (p_year) on conflict do nothing;
  for r in select s.code, g.grade_number, s.strands -> case when g.grade_number <= 5 then 'TH' when g.grade_number <= 9 then 'THCS' else 'THPT' end st
           from public.exam_subjects s join (
             select distinct gr.grade_number from public.grades gr join public.school_levels l on l.id = gr.level_id where l.is_active) g
             on g.grade_number between s.grade_from and s.grade_to
           where s.is_active loop
    v := null;
    insert into public.exam_programs(academic_year_id, subject_code, grade_number) values (p_year, r.code, r.grade_number)
      on conflict (academic_year_id, subject_code, grade_number) do nothing returning id into v;
    if v is not null then
      n := n + 1;
      insert into public.exam_outcomes(program_id, title, position)
        select v, x.title, x.ord from jsonb_array_elements_text(coalesce(r.st, '[]'::jsonb)) with ordinality x(title, ord);
    end if;
  end loop;
  return n;
end $$;

create or replace function public.exam_init_year(p_year uuid, p_from uuid default null) returns int
language plpgsql security definer set search_path = '' as $$
declare r record; v uuid; n int := 0;
begin
  if not app.can_exam_manage() then raise exception 'Bạn không có quyền tạo chương trình năm học'; end if;
  if p_from is null then return app.exam_seed_year(p_year); end if;
  if p_from = p_year then raise exception 'Hãy chọn năm nguồn khác năm đích'; end if;
  insert into public.exam_year_plans(academic_year_id, legal_basis, requirements, kpi_mastery_pct, kpi_pass_rate, kpi_avg_pct)
    select p_year, legal_basis, requirements, kpi_mastery_pct, kpi_pass_rate, kpi_avg_pct from public.exam_year_plans where academic_year_id = p_from
    on conflict do nothing;
  for r in select * from public.exam_programs where academic_year_id = p_from loop
    v := null;
    insert into public.exam_programs(academic_year_id, subject_code, grade_number, requirements, kpi_mastery_pct, kpi_pass_rate, kpi_avg_pct)
      values (p_year, r.subject_code, r.grade_number, r.requirements, r.kpi_mastery_pct, r.kpi_pass_rate, r.kpi_avg_pct)
      on conflict (academic_year_id, subject_code, grade_number) do nothing returning id into v;
    if v is not null then
      n := n + 1;
      insert into public.exam_outcomes(program_id, title, detail, weight, position)
        select v, o.title, o.detail, o.weight, o.position from public.exam_outcomes o where o.program_id = r.id;
    end if;
  end loop;
  return n;
end $$;

-- Nhân bản đề (sửa đề đã khóa, hoặc đưa đề năm cũ sang chương trình năm mới)
create or replace function public.exam_clone(p_exam uuid, p_program uuid default null) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v uuid; r record; s uuid; v_program uuid;
begin
  if not app.can_exam_manage() then raise exception 'Bạn không có quyền nhân bản đề'; end if;
  select coalesce(p_program, program_id) into v_program from public.exams where id = p_exam;
  insert into public.exams(framework_code, title, target, level_code, subject, grade_label, duration_min, pass_pct, level_rules, instructions, purpose, program_id, source_exam_id)
    select framework_code, left(regexp_replace(title, '^Mẫu – ', ''), 280) || ' (bản sao)', target, level_code, subject, grade_label, duration_min, pass_pct, level_rules, instructions, purpose, v_program, id
    from public.exams where id = p_exam returning id into v;
  if v is null then raise exception 'Không tìm thấy đề'; end if;
  for r in select id, title, skill, passage, position from public.exam_sections where exam_id = p_exam
           union all select null, null, null, null, null loop
    s := null;
    if r.id is not null then
      insert into public.exam_sections(exam_id, title, skill, passage, position) values (v, r.title, r.skill, r.passage, r.position) returning id into s;
    end if;
    insert into public.exam_questions(exam_id, section_id, position, kind, prompt, options, answer, points, criterion_code, explanation, cognitive, outcome_id)
      select v, s, q.position, q.kind, q.prompt, q.options, q.answer, q.points, q.criterion_code, q.explanation, q.cognitive,
        (select n.id from public.exam_outcomes o join public.exam_outcomes n on n.title = o.title and n.program_id = v_program where o.id = q.outcome_id)
      from public.exam_questions q where q.exam_id = p_exam and q.section_id is not distinct from r.id;
  end loop;
  return v;
end $$;

-- ---------- 10. View tổng hợp (security_invoker: RLS của người xem vẫn áp dụng) ----------
create or replace function app.exam_subject_code(p_name text) returns text
language sql stable security definer set search_path = '' as $$
  select s.code from public.exam_subjects s
  where lower(btrim(p_name)) = lower(s.name) or lower(btrim(p_name)) = any(select lower(x) from unnest(s.aliases) x)
  limit 1
$$;

create view public.exam_v_program with (security_invoker = true) as
select p.id, p.academic_year_id, p.subject_code, s.name subject_name, s.scored, s.sort_order, p.grade_number, p.requirements,
  coalesce(p.kpi_mastery_pct, y.kpi_mastery_pct) kpi_mastery_pct,
  coalesce(p.kpi_pass_rate, y.kpi_pass_rate) kpi_pass_rate,
  coalesce(p.kpi_avg_pct, y.kpi_avg_pct) kpi_avg_pct,
  (p.kpi_mastery_pct is not null or p.kpi_pass_rate is not null or p.kpi_avg_pct is not null) has_own_kpi,
  y.status plan_status,
  (select count(*) from public.exam_outcomes o where o.program_id = p.id)::int outcomes_count,
  (select count(*) from public.exams e where e.program_id = p.id and not e.is_sample and e.status = 'ready')::int ready_exams,
  (select count(*) from public.exams e where e.program_id = p.id and not e.is_sample and e.status <> 'archived')::int all_exams
from public.exam_programs p
join public.exam_subjects s on s.code = p.subject_code
join public.exam_year_plans y on y.academic_year_id = p.academic_year_id;

-- Kết quả mới nhất của từng học sinh ở từng yêu cầu cần đạt (chỉ bài chính thức đã chấm xong)
create view public.exam_v_outcome with (security_invoker = true) as
select distinct on (z.student_id, z.program_id, z.outcome_id) z.*, round(z.earned / z.possible * 100, 1) pct
from (
  select a.student_id, e.program_id, q.outcome_id, a.id attempt_id, a.submitted_at, sum(x.score) earned, sum(q.points) possible
  from public.exam_attempts a
  join public.exams e on e.id = a.exam_id
  join public.exam_answers x on x.attempt_id = a.id
  join public.exam_questions q on q.id = x.question_id
  where a.status = 'graded' and a.official and a.student_id is not null and e.program_id is not null and q.outcome_id is not null
  group by 1, 2, 3, 4, 5 having sum(q.points) > 0
) z order by z.student_id, z.program_id, z.outcome_id, z.submitted_at desc, z.attempt_id;

-- mastery_pct = % kiến thức nắm được: trung bình % từng yêu cầu cần đạt theo trọng số, lấy bằng chứng mới nhất.
-- Đề chưa gắn yêu cầu cần đạt thì dùng % điểm bài gần nhất. coverage_pct = phần chương trình đã được kiểm tra.
create view public.exam_v_student with (security_invoker = true) as
with att as (
  select a.id, a.student_id, a.class_id, e.program_id, e.purpose, a.submitted_at, a.total_score / a.max_score * 100 pct
  from public.exam_attempts a join public.exams e on e.id = a.exam_id
  where a.status = 'graded' and a.official and a.student_id is not null and e.program_id is not null and a.max_score > 0
), last_a as (
  select distinct on (student_id, program_id) * from att order by student_id, program_id, submitted_at desc, id
), base as (
  select distinct on (student_id, program_id) * from att where purpose = 'diagnostic' order by student_id, program_id, submitted_at, id
), cnt as (
  select student_id, program_id, count(*)::int n from att group by 1, 2
), oc as (
  select v.student_id, v.program_id, sum(o.weight * v.earned / v.possible) / sum(o.weight) * 100 mastery, sum(o.weight) w
  from public.exam_v_outcome v join public.exam_outcomes o on o.id = v.outcome_id group by 1, 2
)
select l.student_id, l.program_id, p.academic_year_id, p.subject_code, p.subject_name, p.grade_number,
  coalesce((select en.class_id from public.enrollments en where en.student_id = l.student_id and en.academic_year_id = p.academic_year_id and en.status = 'active' limit 1), l.class_id) class_id,
  round(coalesce(oc.mastery, l.pct), 1) mastery_pct,
  round(coalesce(oc.w, 0) / nullif((select sum(o.weight) from public.exam_outcomes o where o.program_id = l.program_id), 0) * 100, 1) coverage_pct,
  round(l.pct, 1) last_pct, l.submitted_at last_at, cnt.n attempts,
  round(b.pct, 1) baseline_pct,
  case when b.id is not null and b.id <> l.id then round(l.pct - b.pct, 1) end growth,
  p.kpi_mastery_pct, round(coalesce(oc.mastery, l.pct), 1) >= p.kpi_mastery_pct met
from last_a l
join public.exam_v_program p on p.id = l.program_id
join cnt on cnt.student_id = l.student_id and cnt.program_id = l.program_id
left join base b on b.student_id = l.student_id and b.program_id = l.program_id
left join oc on oc.student_id = l.student_id and oc.program_id = l.program_id;

create view public.exam_v_class with (security_invoker = true) as
select p.id program_id, p.academic_year_id, p.subject_code, p.subject_name, p.sort_order, p.grade_number, c.id class_id, c.name class_name,
  (select count(*) from public.enrollments en where en.class_id = c.id and en.status = 'active')::int enrolled,
  count(v.student_id)::int assessed,
  count(v.student_id) filter (where v.met)::int met_count,
  round(avg(v.mastery_pct), 1) avg_pct,
  round(count(v.student_id) filter (where v.met) * 100.0 / nullif(count(v.student_id), 0), 1) pass_rate,
  round(avg(v.growth), 1) avg_growth, count(v.growth)::int growth_n,
  p.kpi_mastery_pct, p.kpi_pass_rate, p.kpi_avg_pct, p.plan_status
from public.exam_v_program p
join public.classes c on c.academic_year_id = p.academic_year_id and c.status = 'active'
join public.grades g on g.id = c.grade_id and g.grade_number = p.grade_number
left join public.exam_v_student v on v.program_id = p.id and v.class_id = c.id
group by p.id, p.academic_year_id, p.subject_code, p.subject_name, p.sort_order, p.grade_number, c.id, c.name,
  p.kpi_mastery_pct, p.kpi_pass_rate, p.kpi_avg_pct, p.plan_status;

-- Ai dạy lớp nào, môn nào. Tiểu học: môn chưa phân công riêng thì tính cho giáo viên chủ nhiệm.
create view public.exam_v_teacher with (security_invoker = true) as
with ta as (
  select distinct t.staff_id, t.class_id, t.academic_year_id, app.exam_subject_code(t.subject) code
  from public.teaching_assignments t where t.subject is not null
), hr as (
  select c.id class_id, c.academic_year_id, coalesce(c.homeroom_staff_id,
    (select t.staff_id from public.teaching_assignments t where t.class_id = c.id and t.is_homeroom order by t.created_at limit 1)) staff_id
  from public.classes c
)
select ta.staff_id, p.id program_id, ta.class_id, 'subject'::text via
from ta join public.exam_v_program p on p.subject_code = ta.code and p.academic_year_id = ta.academic_year_id
join public.classes c on c.id = ta.class_id join public.grades g on g.id = c.grade_id and g.grade_number = p.grade_number
union all
select hr.staff_id, p.id, hr.class_id, 'homeroom'
from hr join public.classes c on c.id = hr.class_id join public.grades g on g.id = c.grade_id
join public.exam_v_program p on p.academic_year_id = hr.academic_year_id and p.grade_number = g.grade_number and p.grade_number <= 5
where hr.staff_id is not null and not exists (select 1 from ta where ta.class_id = hr.class_id and ta.code = p.subject_code);

-- ---------- 11. Quyền gọi hàm / view ----------
revoke all on public.exam_v_program, public.exam_v_outcome, public.exam_v_student, public.exam_v_class, public.exam_v_teacher from public, anon, authenticated;
grant select on public.exam_v_program, public.exam_v_outcome, public.exam_v_student, public.exam_v_class, public.exam_v_teacher to authenticated;

revoke all on function app.exam_finalize(uuid), app.exam_seed_year(uuid), app.exam_new_code(), app.exam_ip_hash(), app.exam_is_correct(text, jsonb, jsonb),
  app.exam_norm(text), app.exam_year_locked(uuid), app.exam_subject_code(text),
  app.guard_exam_plan(), app.guard_exam_program(), app.guard_exam_outcome(), app.guard_exam(), app.guard_exam_question(), app.guard_exam_section(), app.guard_exam_session() from public;
grant execute on function app.exam_subject_code(text) to authenticated;

revoke all on function public.exam_grade(uuid, jsonb, text), public.exam_regrade(uuid), public.exam_issue_class_tickets(uuid, uuid),
  public.exam_issue_staff_tickets(uuid, uuid[]), public.exam_start_paper(uuid), public.exam_close_session(uuid),
  public.exam_init_year(uuid, uuid), public.exam_clone(uuid, uuid) from public, anon;
grant execute on function public.exam_grade(uuid, jsonb, text), public.exam_regrade(uuid), public.exam_issue_class_tickets(uuid, uuid),
  public.exam_issue_staff_tickets(uuid, uuid[]), public.exam_start_paper(uuid), public.exam_close_session(uuid),
  public.exam_init_year(uuid, uuid), public.exam_clone(uuid, uuid) to authenticated;
revoke all on function public.exam_ticket_open(text, boolean), public.exam_ticket_save(text, uuid, jsonb), public.exam_ticket_submit(text) from public;
grant execute on function public.exam_ticket_open(text, boolean), public.exam_ticket_save(text, uuid, jsonb), public.exam_ticket_submit(text) to anon, authenticated;

-- ---------- 12. Dữ liệu ban đầu ----------
insert into public.exam_subjects(code, name, aliases, grade_from, grade_to, scored, strands, sort_order) values
('toan', 'Toán', '{}', 1, 9, true, '{"TH":["Số và Phép tính","Hình học và Đo lường","Một số yếu tố Thống kê và Xác suất"],"THCS":["Số và Đại số","Hình học và Đo lường","Thống kê và Xác suất"]}', 1),
('tieng_viet', 'Tiếng Việt', '{}', 1, 5, true, '{"TH":["Đọc","Viết","Nói và nghe"]}', 2),
('ngu_van', 'Ngữ văn', '{Văn}', 6, 9, true, '{"THCS":["Đọc","Viết","Nói và nghe"]}', 3),
('tieng_anh', 'Tiếng Anh', '{Ngoại ngữ,"Ngoại ngữ 1"}', 1, 9, true, '{"TH":["Nghe","Nói","Đọc","Viết"],"THCS":["Nghe","Nói","Đọc","Viết"]}', 4),
('tnxh', 'Tự nhiên và Xã hội', '{TNXH}', 1, 3, false, '{"TH":["Gia đình","Trường học","Cộng đồng địa phương","Thực vật và động vật","Con người và sức khỏe","Trái Đất và bầu trời"]}', 5),
('khoa_hoc', 'Khoa học', '{}', 4, 5, true, '{"TH":["Chất","Năng lượng","Thực vật và động vật","Nấm, vi khuẩn","Con người và sức khỏe","Sinh vật và môi trường"]}', 6),
('khtn', 'Khoa học tự nhiên', '{KHTN}', 6, 9, true, '{"THCS":["Chất và sự biến đổi của chất","Vật sống","Năng lượng và sự biến đổi","Trái Đất và bầu trời"]}', 7),
('lsdl', 'Lịch sử và Địa lí', '{"Lịch sử và Địa lý","Lịch sử - Địa lí","LS&ĐL"}', 4, 9, true, '{"TH":["Lịch sử","Địa lí"],"THCS":["Lịch sử","Địa lí"]}', 8),
('dao_duc', 'Đạo đức', '{}', 1, 5, false, '{"TH":["Giáo dục đạo đức","Giáo dục kĩ năng sống","Giáo dục kinh tế","Giáo dục pháp luật"]}', 9),
('gdcd', 'Giáo dục công dân', '{GDCD}', 6, 9, true, '{"THCS":["Giáo dục đạo đức","Giáo dục kĩ năng sống","Giáo dục kinh tế","Giáo dục pháp luật"]}', 10),
('tin_hoc', 'Tin học', '{}', 3, 9, true, '{"TH":["Máy tính và em","Mạng máy tính và Internet","Tổ chức lưu trữ, tìm kiếm và trao đổi thông tin","Đạo đức, pháp luật và văn hóa trong môi trường số","Ứng dụng tin học","Giải quyết vấn đề với sự trợ giúp của máy tính"],"THCS":["Máy tính và cộng đồng","Mạng máy tính và Internet","Tổ chức lưu trữ, tìm kiếm và trao đổi thông tin","Đạo đức, pháp luật và văn hóa trong môi trường số","Ứng dụng tin học","Giải quyết vấn đề với sự trợ giúp của máy tính"]}', 11),
('cong_nghe', 'Công nghệ', '{}', 3, 9, true, '{"TH":["Công nghệ và đời sống","Thủ công kĩ thuật"],"THCS":["Kiến thức công nghệ","Thực hành, vận dụng"]}', 12),
('gdtc', 'Giáo dục thể chất', '{GDTC,"Thể dục"}', 1, 9, false, '{"TH":["Vận động cơ bản","Thể thao tự chọn"],"THCS":["Vận động cơ bản","Thể thao tự chọn"]}', 13),
('am_nhac', 'Âm nhạc', '{}', 1, 9, false, '{"TH":["Hát, nghe nhạc","Đọc nhạc, nhạc cụ","Thường thức âm nhạc"],"THCS":["Hát, nghe nhạc","Đọc nhạc, nhạc cụ","Lí thuyết và thường thức âm nhạc"]}', 14),
('mi_thuat', 'Mĩ thuật', '{"Mỹ thuật"}', 1, 9, false, '{"TH":["Mĩ thuật tạo hình","Mĩ thuật ứng dụng"],"THCS":["Mĩ thuật tạo hình","Mĩ thuật ứng dụng"]}', 15),
('hdtn', 'Hoạt động trải nghiệm', '{HĐTN,"Hoạt động trải nghiệm, hướng nghiệp"}', 1, 9, false, '{"TH":["Hướng vào bản thân","Hướng đến xã hội","Hướng đến tự nhiên","Hướng nghiệp"],"THCS":["Hướng vào bản thân","Hướng đến xã hội","Hướng đến tự nhiên","Hướng nghiệp"]}', 16),
('gddp', 'Giáo dục địa phương', '{GDĐP,"Nội dung giáo dục của địa phương"}', 6, 9, false, '{"THCS":["Lịch sử, văn hóa địa phương","Địa lí, kinh tế, hướng nghiệp địa phương","Chính trị, xã hội, môi trường địa phương"]}', 17);

do $$
declare y uuid;
begin
  select id into y from public.academic_years where status = 'active';
  if y is null then return; end if;
  perform app.exam_seed_year(y);
  update public.exam_year_plans set
    legal_basis = 'BẢN NHÁP – chuyên môn đối chiếu văn bản gốc trước khi duyệt.' || E'\n'
      || '• Thông tư 32/2018/TT-BGDĐT: Chương trình giáo dục phổ thông 2018.' || E'\n'
      || '• Thông tư 17/2025/TT-BGDĐT: sửa đổi nội dung Lịch sử, Địa lí, Giáo dục công dân.' || E'\n'
      || '• Thông tư 101/2026/TT-BGDĐT: sửa đổi chương trình, hiệu lực 15/01/2027 (cần xác định phần áp dụng cho năm học này).' || E'\n'
      || '• Đánh giá học sinh: Thông tư 27/2020 (tiểu học), Thông tư 22/2021 (THCS), sửa đổi bởi Thông tư 89/2026/TT-BGDĐT.',
    requirements = 'KPI ban đầu là số ĐỀ XUẤT để chạy thử, chưa phải chỉ tiêu của trường. Ban Giám hiệu xem, sửa rồi bấm Duyệt.'
  where academic_year_id = y;
  -- Gắn đề mẫu một khối vào chương trình của năm đang học
  update public.exams e set program_id = p.id
  from public.exam_programs p
  where e.is_sample and e.program_id is null and e.target = 'student' and p.academic_year_id = y
    and p.subject_code = app.exam_subject_code(e.subject) and e.grade_label = 'Lớp ' || p.grade_number;
end $$;
