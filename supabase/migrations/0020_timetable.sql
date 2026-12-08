-- =====================================================================
-- 0020 · Thời khóa biểu theo lớp
-- Mỗi dòng là một tiết: lớp, thứ (2–7), buổi (sáng/chiều), tiết, giờ, môn, giáo viên.
-- Một tiết học ghép nhóm nhiều lớp (Global English, Pre-IELTS…) ghi một dòng cho mỗi lớp, cột note ghi rõ ghép lớp nào.
-- Một bản TKB có ngày áp dụng (effective_from); bản mới nhất có hiệu lực.
-- Mọi cán bộ xem; Quản trị, BGH (và Chủ đầu tư), Văn phòng nhập / sửa.
-- Chạy lại an toàn.
-- =====================================================================

create table if not exists public.timetable_entries (
  id uuid primary key default gen_random_uuid(),
  academic_year_id uuid not null references public.academic_years(id),
  class_id uuid not null references public.classes(id) on delete cascade,
  effective_from date not null,
  day smallint not null check (day between 2 and 7),
  session text not null check (session in ('sang', 'chieu')),
  period smallint not null check (period between 1 and 6),
  start_time text check (start_time ~ '^[0-9]{1,2}h[0-9]{2}$'),
  end_time text check (end_time ~ '^[0-9]{1,2}h[0-9]{2}$'),
  subject text not null check (char_length(subject) <= 80),
  detail text check (char_length(detail) <= 80),
  staff_id uuid references public.staff(id) on delete set null,
  teacher_label text check (char_length(teacher_label) <= 80),
  note text check (char_length(note) <= 200),
  created_by uuid default auth.uid() references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists timetable_class_idx on public.timetable_entries (class_id, effective_from desc);
create index if not exists timetable_staff_idx on public.timetable_entries (staff_id, effective_from desc);

alter table public.timetable_entries enable row level security;
grant select, insert, update, delete on public.timetable_entries to authenticated;
revoke all on public.timetable_entries from anon;

drop policy if exists timetable_read on public.timetable_entries;
create policy timetable_read on public.timetable_entries for select to authenticated using (app.is_staff());
drop policy if exists timetable_write on public.timetable_entries;
create policy timetable_write on public.timetable_entries for all to authenticated
  using (app.is_role('admin', 'principal', 'office')) with check (app.is_role('admin', 'principal', 'office'));
