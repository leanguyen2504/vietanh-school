-- =====================================================================
-- 0025 — Khảo thí: ngân hàng đề, bài làm, chấm bài (bản đã chạy trên production ngày 20/12/2026,
-- tên trên production: 0024_exam_center; chỉ bỏ email cá nhân). KHÔNG cần chạy lại trên production; tệp này để dựng DB mới và chạy CI.
-- Chạy lại nhiều lần không lỗi. Rollback: supabase/rollback/0025_exam_center.down.sql
-- =====================================================================

create table if not exists public.exam_access (
  profile_id uuid primary key references public.profiles(id) on delete cascade,
  role text not null default 'viewer' check (role in ('owner', 'manager', 'grader', 'viewer')),
  added_by uuid default auth.uid() references public.profiles(id) on delete set null,
  added_at timestamptz not null default now()
);

create or replace function app.exam_role() returns text
language sql stable security definer set search_path = '' as $$
  select a.role from public.exam_access a
  join public.profiles p on p.id = a.profile_id
  where a.profile_id = auth.uid() and p.is_active
$$;

create or replace function app.can_exam() returns boolean
language sql stable security definer set search_path = '' as $$
  select app.exam_role() is not null
$$;

create or replace function app.can_exam_manage() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(app.exam_role() in ('owner', 'manager'), false)
$$;

create or replace function app.can_exam_grade() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(app.exam_role() in ('owner', 'manager', 'grader'), false)
$$;

create table if not exists public.exam_frameworks (
  code text primary key,
  kind text not null check (kind in ('student_english', 'periodic_moet', 'teacher_english', 'teacher_standard')),
  name text not null,
  short_name text,
  basis text,
  description text,
  levels jsonb not null default '[]'::jsonb,
  sort_order int not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.exams (
  id uuid primary key default gen_random_uuid(),
  framework_code text not null references public.exam_frameworks(code) on update cascade,
  title text not null,
  target text not null default 'student' check (target in ('student', 'teacher')),
  level_code text,
  subject text,
  grade_label text,
  duration_min int check (duration_min is null or duration_min between 1 and 600),
  pass_pct numeric(5,2) check (pass_pct is null or pass_pct between 0 and 100),
  level_rules jsonb not null default '[]'::jsonb,
  instructions text,
  status text not null default 'draft' check (status in ('draft', 'ready', 'archived')),
  is_sample boolean not null default false,
  created_by uuid default auth.uid() references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.exam_sections (
  id uuid primary key default gen_random_uuid(),
  exam_id uuid not null references public.exams(id) on delete cascade,
  title text not null,
  skill text,
  passage text,
  position int not null default 0
);

create table if not exists public.exam_questions (
  id uuid primary key default gen_random_uuid(),
  exam_id uuid not null references public.exams(id) on delete cascade,
  section_id uuid references public.exam_sections(id) on delete set null,
  position int not null default 0,
  kind text not null check (kind in ('single', 'multi', 'true_false', 'short', 'essay', 'rubric')),
  prompt text not null,
  options jsonb not null default '[]'::jsonb,
  answer jsonb,
  points numeric(6,2) not null default 1 check (points >= 0),
  criterion_code text,
  explanation text,
  created_at timestamptz not null default now()
);
create index if not exists exam_questions_exam_idx on public.exam_questions(exam_id, position);

create table if not exists public.exam_attempts (
  id uuid primary key default gen_random_uuid(),
  exam_id uuid not null references public.exams(id) on delete cascade,
  candidate_type text not null check (candidate_type in ('student', 'staff', 'other')),
  student_id uuid references public.students(id) on delete set null,
  staff_id uuid references public.staff(id) on delete set null,
  candidate_name text not null,
  candidate_note text,
  mode text not null default 'test' check (mode in ('test', 'self', 'review')),
  status text not null default 'in_progress' check (status in ('in_progress', 'submitted', 'graded')),
  started_at timestamptz not null default now(),
  submitted_at timestamptz,
  graded_at timestamptz,
  graded_by uuid references public.profiles(id) on delete set null,
  auto_score numeric(8,2),
  manual_score numeric(8,2),
  total_score numeric(8,2),
  max_score numeric(8,2),
  result_label text,
  comment text,
  created_by uuid default auth.uid() references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists exam_attempts_exam_idx on public.exam_attempts(exam_id, created_at desc);

create table if not exists public.exam_answers (
  attempt_id uuid not null references public.exam_attempts(id) on delete cascade,
  question_id uuid not null references public.exam_questions(id) on delete cascade,
  response jsonb,
  is_correct boolean,
  score numeric(6,2),
  feedback text,
  updated_at timestamptz not null default now(),
  primary key (attempt_id, question_id)
);

do $$
declare t text;
begin
  foreach t in array array['exam_access','exam_frameworks','exams','exam_sections','exam_questions','exam_attempts','exam_answers'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
  end loop;
end $$;

do $$
begin
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'exam_access' and policyname = 'exam_access_read') then
    create policy exam_access_read on public.exam_access for select to authenticated using (app.can_exam());
  end if;
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'exam_access' and policyname = 'exam_access_write') then
    create policy exam_access_write on public.exam_access for all to authenticated
      using (app.exam_role() = 'owner') with check (app.exam_role() = 'owner');
  end if;
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'exam_frameworks' and policyname = 'exam_frameworks_read') then
    create policy exam_frameworks_read on public.exam_frameworks for select to authenticated using (app.can_exam());
    create policy exam_frameworks_write on public.exam_frameworks for all to authenticated using (app.can_exam_manage()) with check (app.can_exam_manage());
  end if;
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'exams' and policyname = 'exams_read') then
    create policy exams_read on public.exams for select to authenticated using (app.can_exam());
    create policy exams_write on public.exams for all to authenticated using (app.can_exam_manage()) with check (app.can_exam_manage());
  end if;
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'exam_sections' and policyname = 'exam_sections_read') then
    create policy exam_sections_read on public.exam_sections for select to authenticated using (app.can_exam());
    create policy exam_sections_write on public.exam_sections for all to authenticated using (app.can_exam_manage()) with check (app.can_exam_manage());
  end if;
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'exam_questions' and policyname = 'exam_questions_read') then
    create policy exam_questions_read on public.exam_questions for select to authenticated using (app.can_exam());
    create policy exam_questions_write on public.exam_questions for all to authenticated using (app.can_exam_manage()) with check (app.can_exam_manage());
  end if;
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'exam_attempts' and policyname = 'exam_attempts_read') then
    create policy exam_attempts_read on public.exam_attempts for select to authenticated using (app.can_exam());
    create policy exam_attempts_write on public.exam_attempts for all to authenticated using (app.can_exam_grade()) with check (app.can_exam_grade());
  end if;
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'exam_answers' and policyname = 'exam_answers_read') then
    create policy exam_answers_read on public.exam_answers for select to authenticated using (app.can_exam());
    create policy exam_answers_write on public.exam_answers for all to authenticated using (app.can_exam_grade()) with check (app.can_exam_grade());
  end if;
end $$;

do $$
declare t text;
begin
  foreach t in array array['exam_access','exams','exam_attempts'] loop
    if not exists (select 1 from pg_trigger where tgname = t || '_audit') then
      execute format('create trigger %I_audit after insert or update or delete on public.%I for each row execute function app.audit_row()', t, t);
    end if;
  end loop;
  if not exists (select 1 from pg_trigger where tgname = 'exams_touch') then
    create trigger exams_touch before update on public.exams for each row execute function app.touch_updated_at();
  end if;
end $$;

-- Người được cấp quyền đầu tiên đã có trên production; không ghi email vào Git. DB mới: chèn tay một dòng role 'owner' vào public.exam_access.

insert into public.exam_frameworks(code, kind, name, short_name, basis, description, levels, sort_order) values
('cambridge_yle_cefr', 'student_english', 'Tiếng Anh học sinh theo CEFR / Cambridge English', 'Tiếng Anh HS',
 'Khung tham chiếu chung châu Âu (CEFR); các bài thi Cambridge English: Young Learners (Starters, Movers, Flyers), A2 Key, B1 Preliminary',
 'Đánh giá năng lực tiếng Anh học sinh tiểu học, THCS theo cấp độ quốc tế. Đề trên hệ thống là đề luyện / khảo sát nội bộ theo định dạng tham khảo, không thay thế kỳ thi chính thức của Cambridge.',
 '[{"code":"PreA1","name":"Pre A1 Starters","note":"Khoảng lớp 1–2"},
   {"code":"A1","name":"A1 Movers","note":"Khoảng lớp 3–4"},
   {"code":"A2YL","name":"A2 Flyers","note":"Khoảng lớp 5"},
   {"code":"A2","name":"A2 Key (KET)","note":"Khoảng lớp 6–7"},
   {"code":"B1","name":"B1 Preliminary (PET)","note":"Khoảng lớp 8–9"}]'::jsonb, 1),
('moet_periodic', 'periodic_moet', 'Kiểm tra, đánh giá định kỳ theo Bộ GD&ĐT', 'Kiểm tra định kỳ',
 'Thông tư 27/2020/TT-BGDĐT (đánh giá học sinh tiểu học); Thông tư 22/2021/TT-BGDĐT (đánh giá học sinh THCS, THPT)',
 'Đề kiểm tra giữa kỳ, cuối kỳ các môn theo chương trình GDPT 2018; điểm thang 10; mức đạt theo quy định của từng cấp.',
 '[{"code":"TH","name":"Tiểu học","note":"TT 27/2020: Hoàn thành tốt / Hoàn thành / Chưa hoàn thành"},
   {"code":"THCS","name":"THCS","note":"TT 22/2021: điểm 10, mức Tốt / Khá / Đạt / Chưa đạt"},
   {"code":"THPT","name":"THPT","note":"TT 22/2021"}]'::jsonb, 2),
('vstep_6_levels', 'teacher_english', 'Năng lực tiếng Anh giáo viên theo Khung 6 bậc', 'Tiếng Anh GV',
 'Khung năng lực ngoại ngữ 6 bậc dùng cho Việt Nam (Thông tư 01/2014/TT-BGDĐT), tương đương CEFR A1–C2; yêu cầu tham khảo: Công văn 792/BGDĐT-NGCBQLGD (2014) – GV tiếng Anh tiểu học, THCS bậc 4/6; THPT bậc 5/6. Đối chiếu văn bản mới nhất trước khi dùng để xét chuẩn.',
 'Khảo sát năng lực tiếng Anh của giáo viên (giáo viên tiếng Anh và giáo viên dạy song ngữ / Cambridge), báo cáo theo bậc và tham chiếu IELTS.',
 '[{"code":"B3","name":"Bậc 3 (B1)","note":"IELTS tham khảo khoảng 4.0–5.0"},
   {"code":"B4","name":"Bậc 4 (B2)","note":"IELTS tham khảo khoảng 5.5–6.5; GV tiếng Anh TH, THCS"},
   {"code":"B5","name":"Bậc 5 (C1)","note":"IELTS tham khảo khoảng 7.0–8.0; GV tiếng Anh THPT"},
   {"code":"B6","name":"Bậc 6 (C2)","note":"IELTS tham khảo 8.5–9.0"}]'::jsonb, 3),
('tt20_2018_teacher', 'teacher_standard', 'Chuẩn nghề nghiệp giáo viên cơ sở giáo dục phổ thông', 'Chuẩn nghề nghiệp GV',
 'Thông tư 20/2018/TT-BGDĐT: 5 tiêu chuẩn, 15 tiêu chí; mỗi tiêu chí xếp mức Chưa đạt / Đạt / Khá / Tốt; kết quả chung xếp Tốt / Khá / Đạt / Chưa đạt.',
 'Giáo viên tự đánh giá, tổ chuyên môn và Ban Giám hiệu đánh giá theo 15 tiêu chí, kèm minh chứng.',
 '[{"code":"CD","name":"Chưa đạt"},{"code":"D","name":"Đạt"},{"code":"K","name":"Khá"},{"code":"T","name":"Tốt"}]'::jsonb, 4)
on conflict (code) do update set
  kind = excluded.kind, name = excluded.name, short_name = excluded.short_name, basis = excluded.basis,
  description = excluded.description, levels = excluded.levels, sort_order = excluded.sort_order;

do $$
declare e uuid; s uuid; owner_id uuid;
  rubric jsonb := '[{"key":"CD","text":"Chưa đạt","score":0},{"key":"D","text":"Đạt","score":1},{"key":"K","text":"Khá","score":2},{"key":"T","text":"Tốt","score":3}]'::jsonb;
begin
  if exists (select 1 from public.exams where is_sample) then return; end if;
  owner_id := null; -- bản production gán cho người quản trị khảo thí

  insert into public.exams(framework_code, title, target, level_code, subject, grade_label, duration_min, pass_pct, level_rules, instructions, status, is_sample, created_by)
  values ('cambridge_yle_cefr', 'Mẫu – Khảo sát Tiếng Anh A2 (Reading & Grammar)', 'student', 'A2', 'Tiếng Anh', 'Lớp 6–7', 30, 70,
    '[{"min_pct":85,"label":"Vững A2 – có thể luyện B1"},{"min_pct":70,"label":"Đạt A2"},{"min_pct":50,"label":"Đang tiến tới A2"},{"min_pct":0,"label":"Dưới A2 – cần củng cố A1"}]'::jsonb,
    'Đề minh hoạ do nhà trường soạn để khảo sát nội bộ, không phải đề Cambridge chính thức. Sửa hoặc thay câu hỏi trước khi dùng.', 'draft', true, owner_id)
  returning id into e;
  insert into public.exam_sections(exam_id, title, skill, position) values (e, 'Part 1 – Grammar & Vocabulary', 'Use of English', 1) returning id into s;
  insert into public.exam_questions(exam_id, section_id, position, kind, prompt, options, answer, points, explanation) values
  (e, s, 1, 'single', 'My sister ___ to school by bike every day.', '[{"key":"A","text":"go"},{"key":"B","text":"goes"},{"key":"C","text":"going"},{"key":"D","text":"gone"}]', '"B"', 1, 'Chủ ngữ số ít, thì hiện tại đơn: goes.'),
  (e, s, 2, 'single', 'There aren''t ___ apples in the fridge.', '[{"key":"A","text":"some"},{"key":"B","text":"any"},{"key":"C","text":"a"},{"key":"D","text":"much"}]', '"B"', 1, 'Câu phủ định với danh từ đếm được số nhiều: any.'),
  (e, s, 3, 'single', 'I ___ my homework yesterday evening.', '[{"key":"A","text":"do"},{"key":"B","text":"did"},{"key":"C","text":"done"},{"key":"D","text":"doing"}]', '"B"', 1, 'Có "yesterday" → quá khứ đơn.'),
  (e, s, 4, 'single', 'This book is ___ than that one.', '[{"key":"A","text":"interesting"},{"key":"B","text":"more interesting"},{"key":"C","text":"most interesting"},{"key":"D","text":"interestinger"}]', '"B"', 1, 'So sánh hơn của tính từ dài: more + adj.'),
  (e, s, 5, 'single', 'We usually have lunch ___ 12 o''clock.', '[{"key":"A","text":"in"},{"key":"B","text":"on"},{"key":"C","text":"at"},{"key":"D","text":"by"}]', '"C"', 1, 'at + giờ.'),
  (e, s, 6, 'short', 'Write the plural form of "child".', '[]', '["children"]', 1, 'child → children.');
  insert into public.exam_sections(exam_id, title, skill, passage, position) values (e, 'Part 2 – Reading', 'Reading',
    'Tom lives in a small town near the sea. Every Saturday he goes swimming with his father. He doesn''t like football, but he loves basketball and plays it after school on Wednesdays.', 2) returning id into s;
  insert into public.exam_questions(exam_id, section_id, position, kind, prompt, options, answer, points) values
  (e, s, 7, 'true_false', 'Tom lives in a big city.', '[]', 'false', 1),
  (e, s, 8, 'true_false', 'Tom goes swimming on Saturdays.', '[]', 'true', 1),
  (e, s, 9, 'true_false', 'Tom loves football.', '[]', 'false', 1);
  insert into public.exam_sections(exam_id, title, skill, position) values (e, 'Part 3 – Writing', 'Writing', 3) returning id into s;
  insert into public.exam_questions(exam_id, section_id, position, kind, prompt, points, explanation) values
  (e, s, 10, 'essay', 'Write 25–35 words about your favourite place in your town. Say where it is, what you do there and why you like it.', 5,
   'Chấm tay: nội dung đủ 3 ý (2 điểm), từ vựng – ngữ pháp phù hợp A2 (2 điểm), độ dài và chính tả (1 điểm).');

  insert into public.exams(framework_code, title, target, level_code, subject, grade_label, duration_min, pass_pct, level_rules, instructions, status, is_sample, created_by)
  values ('moet_periodic', 'Mẫu – Kiểm tra Toán 9 (minh hoạ cấu trúc)', 'student', 'THCS', 'Toán', 'Lớp 9', 45, 50,
    '[{"min_pct":80,"label":"Tốt"},{"min_pct":65,"label":"Khá"},{"min_pct":50,"label":"Đạt"},{"min_pct":0,"label":"Chưa đạt"}]'::jsonb,
    'Đề minh hoạ cách dựng đề (trắc nghiệm + tự luận). Điểm quy về thang 10 khi xem kết quả. Thay bằng đề thật của tổ chuyên môn.', 'draft', true, owner_id)
  returning id into e;
  insert into public.exam_sections(exam_id, title, skill, position) values (e, 'Phần I – Trắc nghiệm', 'Trắc nghiệm', 1) returning id into s;
  insert into public.exam_questions(exam_id, section_id, position, kind, prompt, options, answer, points) values
  (e, s, 1, 'single', 'Giá trị của √49 là:', '[{"key":"A","text":"7"},{"key":"B","text":"−7"},{"key":"C","text":"±7"},{"key":"D","text":"49"}]', '"A"', 1),
  (e, s, 2, 'single', 'Nghiệm của phương trình 2x − 6 = 0 là:', '[{"key":"A","text":"x = −3"},{"key":"B","text":"x = 3"},{"key":"C","text":"x = 6"},{"key":"D","text":"x = 12"}]', '"B"', 1),
  (e, s, 3, 'single', 'Đồ thị hàm số y = 2x + 1 đi qua điểm nào?', '[{"key":"A","text":"(0; 2)"},{"key":"B","text":"(1; 2)"},{"key":"C","text":"(1; 3)"},{"key":"D","text":"(2; 3)"}]', '"C"', 1);
  insert into public.exam_sections(exam_id, title, skill, position) values (e, 'Phần II – Tự luận', 'Tự luận', 2) returning id into s;
  insert into public.exam_questions(exam_id, section_id, position, kind, prompt, points, explanation) values
  (e, s, 4, 'essay', 'Giải hệ phương trình: x + y = 5 và x − y = 1.', 3, 'Đáp án: x = 3, y = 2. Chấm theo bước: cộng hai phương trình (1 điểm), tìm x (1 điểm), tìm y và kết luận (1 điểm).');

  insert into public.exams(framework_code, title, target, level_code, subject, duration_min, pass_pct, level_rules, instructions, status, is_sample, created_by)
  values ('vstep_6_levels', 'Mẫu – Khảo sát tiếng Anh giáo viên (mục tiêu Bậc 4/B2)', 'teacher', 'B4', 'Tiếng Anh', 30, 70,
    '[{"min_pct":85,"label":"Có thể đạt Bậc 5 – nên thi chứng chỉ để xác nhận"},{"min_pct":70,"label":"Tương đương Bậc 4 (khảo sát nội bộ)"},{"min_pct":50,"label":"Tương đương Bậc 3 (khảo sát nội bộ)"},{"min_pct":0,"label":"Dưới Bậc 3 – cần bồi dưỡng"}]'::jsonb,
    'Khảo sát nội bộ, kết quả chỉ để lập kế hoạch bồi dưỡng; không thay thế chứng chỉ VSTEP/IELTS.', 'draft', true, owner_id)
  returning id into e;
  insert into public.exam_sections(exam_id, title, skill, position) values (e, 'Part 1 – Grammar & Vocabulary', 'Use of English', 1) returning id into s;
  insert into public.exam_questions(exam_id, section_id, position, kind, prompt, options, answer, points) values
  (e, s, 1, 'single', 'Had I known about the traffic, I ___ earlier.', '[{"key":"A","text":"would have left"},{"key":"B","text":"would leave"},{"key":"C","text":"will leave"},{"key":"D","text":"had left"}]', '"A"', 1),
  (e, s, 2, 'single', 'The new policy, ___ was introduced last year, has improved attendance.', '[{"key":"A","text":"that"},{"key":"B","text":"which"},{"key":"C","text":"what"},{"key":"D","text":"who"}]', '"B"', 1),
  (e, s, 3, 'single', 'She is responsible ___ coordinating the school''s English club.', '[{"key":"A","text":"of"},{"key":"B","text":"to"},{"key":"C","text":"for"},{"key":"D","text":"with"}]', '"C"', 1);
  insert into public.exam_sections(exam_id, title, skill, position) values (e, 'Part 2 – Writing', 'Writing', 2) returning id into s;
  insert into public.exam_questions(exam_id, section_id, position, kind, prompt, points, explanation) values
  (e, s, 4, 'essay', 'Write a short email (120–150 words) to parents explaining a new homework policy for your class.', 6,
   'Chấm tay theo 4 tiêu chí kiểu VSTEP/IELTS: hoàn thành nhiệm vụ, tổ chức bài, từ vựng, ngữ pháp (mỗi tiêu chí 1,5 điểm).');

  insert into public.exams(framework_code, title, target, level_code, duration_min, instructions, status, is_sample, created_by)
  values ('tt20_2018_teacher', 'Phiếu đánh giá theo Chuẩn nghề nghiệp GV (TT 20/2018)', 'teacher', null, null,
    'Mỗi tiêu chí chọn một mức và ghi minh chứng. Kết quả chung xếp theo quy tắc của Thông tư 20/2018/TT-BGDĐT (tính tự động khi nộp).', 'ready', true, owner_id)
  returning id into e;
  insert into public.exam_sections(exam_id, title, skill, position) values (e, 'Tiêu chuẩn 1 – Phẩm chất nhà giáo', 'TC1', 1) returning id into s;
  insert into public.exam_questions(exam_id, section_id, position, kind, prompt, options, points, criterion_code) values
  (e, s, 1, 'rubric', 'Tiêu chí 1. Đạo đức nhà giáo', rubric, 3, 'TC01'),
  (e, s, 2, 'rubric', 'Tiêu chí 2. Phong cách nhà giáo', rubric, 3, 'TC02');
  insert into public.exam_sections(exam_id, title, skill, position) values (e, 'Tiêu chuẩn 2 – Phát triển chuyên môn, nghiệp vụ', 'TC2', 2) returning id into s;
  insert into public.exam_questions(exam_id, section_id, position, kind, prompt, options, points, criterion_code) values
  (e, s, 3, 'rubric', 'Tiêu chí 3. Phát triển chuyên môn bản thân', rubric, 3, 'TC03'),
  (e, s, 4, 'rubric', 'Tiêu chí 4. Xây dựng kế hoạch dạy học và giáo dục theo hướng phát triển phẩm chất, năng lực học sinh', rubric, 3, 'TC04'),
  (e, s, 5, 'rubric', 'Tiêu chí 5. Sử dụng phương pháp dạy học và giáo dục theo hướng phát triển phẩm chất, năng lực học sinh', rubric, 3, 'TC05'),
  (e, s, 6, 'rubric', 'Tiêu chí 6. Kiểm tra, đánh giá theo hướng phát triển phẩm chất, năng lực học sinh', rubric, 3, 'TC06'),
  (e, s, 7, 'rubric', 'Tiêu chí 7. Tư vấn và hỗ trợ học sinh', rubric, 3, 'TC07');
  insert into public.exam_sections(exam_id, title, skill, position) values (e, 'Tiêu chuẩn 3 – Xây dựng môi trường giáo dục', 'TC3', 3) returning id into s;
  insert into public.exam_questions(exam_id, section_id, position, kind, prompt, options, points, criterion_code) values
  (e, s, 8, 'rubric', 'Tiêu chí 8. Xây dựng văn hóa nhà trường', rubric, 3, 'TC08'),
  (e, s, 9, 'rubric', 'Tiêu chí 9. Thực hiện quyền dân chủ trong nhà trường', rubric, 3, 'TC09'),
  (e, s, 10, 'rubric', 'Tiêu chí 10. Thực hiện và xây dựng trường học an toàn, phòng chống bạo lực học đường', rubric, 3, 'TC10');
  insert into public.exam_sections(exam_id, title, skill, position) values (e, 'Tiêu chuẩn 4 – Phát triển mối quan hệ giữa nhà trường, gia đình và xã hội', 'TC4', 4) returning id into s;
  insert into public.exam_questions(exam_id, section_id, position, kind, prompt, options, points, criterion_code) values
  (e, s, 11, 'rubric', 'Tiêu chí 11. Tạo dựng mối quan hệ hợp tác với cha mẹ hoặc người giám hộ của học sinh và các bên liên quan', rubric, 3, 'TC11'),
  (e, s, 12, 'rubric', 'Tiêu chí 12. Phối hợp giữa nhà trường, gia đình, xã hội để thực hiện hoạt động dạy học cho học sinh', rubric, 3, 'TC12'),
  (e, s, 13, 'rubric', 'Tiêu chí 13. Phối hợp giữa nhà trường, gia đình, xã hội để thực hiện giáo dục đạo đức, lối sống cho học sinh', rubric, 3, 'TC13');
  insert into public.exam_sections(exam_id, title, skill, position) values (e, 'Tiêu chuẩn 5 – Sử dụng ngoại ngữ hoặc tiếng dân tộc, ứng dụng công nghệ thông tin', 'TC5', 5) returning id into s;
  insert into public.exam_questions(exam_id, section_id, position, kind, prompt, options, points, criterion_code) values
  (e, s, 14, 'rubric', 'Tiêu chí 14. Sử dụng ngoại ngữ hoặc tiếng dân tộc', rubric, 3, 'TC14'),
  (e, s, 15, 'rubric', 'Tiêu chí 15. Ứng dụng công nghệ thông tin, khai thác và sử dụng thiết bị công nghệ trong dạy học, giáo dục', rubric, 3, 'TC15');
end $$;
