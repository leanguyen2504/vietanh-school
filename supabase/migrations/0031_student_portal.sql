-- =====================================================================
-- 0031 · Cổng học sinh (02/01/2027)
-- Học sinh đăng nhập xem lớp, thời khóa biểu của mình, đăng ký lớp học thêm / câu lạc bộ, nhắn tin với giáo viên đang dạy mình.
--
-- Nguyên tắc an toàn:
--  * Tài khoản học sinh KHÔNG có vai trò (profiles.role = null) nên app.is_staff() và mọi chính sách của cán bộ đều đóng.
--    Không thêm giá trị 'student' vào app_role: app.is_staff() coi mọi vai trò khác 'parent' là cán bộ.
--  * Học sinh không được cấp quyền đọc bảng nào ở đây; chỉ gọi các hàm student_* trả đúng dữ liệu của chính mình.
--  * Tin nhắn: giáo viên trong cuộc trò chuyện và Ban giám đốc / Ban Giám hiệu xem được. Không sửa, không xóa.
--  * Mặc định TẮT (student_portal_enabled = false). Chạy migration này chưa mở cổng cho ai.
-- Chạy lại an toàn.
-- =====================================================================

insert into public.app_settings(key, value) values ('student_portal_enabled', 'false'::jsonb) on conflict (key) do nothing;

-- ---------- Bảng ----------
create table if not exists public.student_accounts (
  profile_id uuid primary key references public.profiles(id) on delete cascade,
  student_id uuid not null unique references public.students(id),
  created_by uuid default auth.uid() references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists public.study_offerings (
  id uuid primary key default gen_random_uuid(),
  academic_year_id uuid not null references public.academic_years(id),
  title text not null check (char_length(title) between 2 and 120),
  description text check (char_length(description) <= 1000),
  schedule text check (char_length(schedule) <= 200),
  staff_id uuid references public.staff(id) on delete set null,
  grade_ids uuid[] not null default '{}',                -- rỗng = mọi khối
  capacity int check (capacity is null or capacity between 1 and 500),
  closes_on date,
  status text not null default 'draft' check (status in ('draft', 'open', 'closed')),
  created_by uuid default auth.uid() references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists study_offerings_year_idx on public.study_offerings(academic_year_id, status);

create table if not exists public.study_registrations (
  id uuid primary key default gen_random_uuid(),
  offering_id uuid not null references public.study_offerings(id),
  student_id uuid not null references public.students(id),
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected', 'cancelled')),
  created_at timestamptz not null default now(),
  decided_by uuid references public.profiles(id) on delete set null,
  decided_at timestamptz,
  unique (offering_id, student_id)
);
create index if not exists study_registrations_student_idx on public.study_registrations(student_id);

create table if not exists public.student_messages (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students(id),
  staff_id uuid not null references public.staff(id),
  from_student boolean not null,
  author_id uuid references public.profiles(id) on delete set null,
  body text not null check (char_length(btrim(body)) between 1 and 1000),
  created_at timestamptz not null default now(),
  read_at timestamptz
);
create index if not exists student_messages_thread_idx on public.student_messages(staff_id, student_id, created_at);
create index if not exists student_messages_student_idx on public.student_messages(student_id, created_at);

-- ---------- Hàm quyền ----------
-- Học sinh của phiên đăng nhập hiện tại; null nếu cổng đang tắt, tài khoản khóa, chưa đổi mật khẩu tạm, đã thôi học, hoặc tài khoản có vai trò cán bộ
create or replace function app.my_student_id() returns uuid
language sql stable security definer set search_path = '' as $$
  select a.student_id
  from public.student_accounts a
  join public.profiles p on p.id = a.profile_id
  join public.students s on s.id = a.student_id
  where a.profile_id = auth.uid() and p.is_active and not p.must_change_password and p.role is null
    and s.status = 'studying' and app.setting_bool('student_portal_enabled')
$$;

-- Giáo viên đang dạy / chủ nhiệm lớp của học sinh trong năm học hiện tại
create or replace function app.staff_teaches_student(p_staff uuid, p_student uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.enrollments e
    join public.academic_years y on y.id = e.academic_year_id and y.status = 'active'
    join public.classes c on c.id = e.class_id
    join public.staff st on st.id = p_staff and st.status = 'working'
    where e.student_id = p_student and e.status = 'active'
      and (c.homeroom_staff_id = p_staff
        or exists (select 1 from public.teaching_assignments t where t.class_id = c.id and t.staff_id = p_staff))
  )
$$;

revoke all on function app.my_student_id(), app.staff_teaches_student(uuid, uuid) from public, anon;
grant execute on function app.my_student_id(), app.staff_teaches_student(uuid, uuid) to authenticated;

-- ---------- RLS: chỉ cán bộ đọc bảng trực tiếp ----------
alter table public.student_accounts enable row level security;
alter table public.study_offerings enable row level security;
alter table public.study_registrations enable row level security;
alter table public.student_messages enable row level security;
revoke all on public.student_accounts, public.study_offerings, public.study_registrations, public.student_messages from anon, authenticated;
grant select, insert, delete on public.student_accounts to authenticated;
grant select, insert, update on public.study_offerings to authenticated;
grant select on public.study_registrations, public.student_messages to authenticated;

do $$ begin
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'student_accounts') then
    create policy student_accounts_staff on public.student_accounts for all to authenticated
      using (app.can_manage_students()) with check (app.can_manage_students());
  end if;
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'study_offerings') then
    create policy study_offerings_read on public.study_offerings for select to authenticated using (app.is_staff());
    create policy study_offerings_insert on public.study_offerings for insert to authenticated with check (app.can_manage_students());
    create policy study_offerings_update on public.study_offerings for update to authenticated
      using (app.can_manage_students()) with check (app.can_manage_students());
  end if;
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'study_registrations') then
    create policy study_registrations_read on public.study_registrations for select to authenticated
      using (app.can_manage_students() or (app.is_staff() and exists (
        select 1 from public.study_offerings o where o.id = offering_id and o.staff_id = app.my_staff_id())));
  end if;
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'student_messages') then
    create policy student_messages_read on public.student_messages for select to authenticated
      using (app.is_leadership() or (app.is_staff() and staff_id = app.my_staff_id()));
  end if;
end $$;

-- Không gắn học sinh vào tài khoản cán bộ
create or replace function app.guard_student_account() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from public.profiles p where p.id = new.profile_id and (p.role is not null or p.staff_id is not null)) then
    raise exception 'Tài khoản này là của cán bộ, không dùng làm tài khoản học sinh được';
  end if;
  return new;
end $$;
drop trigger if exists student_accounts_guard on public.student_accounts;
create trigger student_accounts_guard before insert or update on public.student_accounts for each row execute function app.guard_student_account();

drop trigger if exists student_accounts_audit on public.student_accounts;
create trigger student_accounts_audit after insert or update or delete on public.student_accounts for each row execute function app.audit_row();
drop trigger if exists study_offerings_audit on public.study_offerings;
create trigger study_offerings_audit after insert or update or delete on public.study_offerings for each row execute function app.audit_row();

-- ---------- Hàm dành cho học sinh ----------
create or replace function app.require_student() returns uuid
language plpgsql stable security definer set search_path = '' as $$
declare s uuid := app.my_student_id();
begin
  if s is null then raise exception 'Cổng học sinh chưa mở với tài khoản này.' using errcode = '42501'; end if;
  return s;
end $$;
revoke all on function app.require_student() from public, anon, authenticated;

-- Trả null nếu không phải học sinh (dùng để điều hướng sau đăng nhập)
create or replace function public.student_me() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'id', s.id, 'code', s.code, 'full_name', s.full_name, 'year', y.name, 'class_id', c.id, 'class_name', c.name, 'room', c.room,
    'teachers', coalesce((
      select jsonb_agg(jsonb_build_object('staff_id', t.id, 'name', t.full_name, 'homeroom', t.homeroom, 'subjects', t.subjects) order by t.homeroom desc, t.full_name)
      from (
        select st.id, st.full_name, st.id is not distinct from c.homeroom_staff_id as homeroom,
          (select string_agg(distinct ta.subject, ', ') from public.teaching_assignments ta where ta.class_id = c.id and ta.staff_id = st.id) as subjects
        from public.staff st where app.staff_teaches_student(st.id, s.id)
      ) t), '[]'::jsonb),
    'timetable', coalesce((
      select jsonb_agg(jsonb_build_object('day', e.day, 'session', e.session, 'period', e.period, 'start', e.start_time, 'end', e.end_time, 'subject', e.subject, 'detail', e.detail)
        order by e.day, e.session desc, e.period)
      from public.timetable_entries e
      where e.class_id = c.id and e.effective_from = (
        select max(x.effective_from) from public.timetable_entries x
        where x.class_id = c.id and x.effective_from <= (now() at time zone 'Asia/Ho_Chi_Minh')::date)), '[]'::jsonb))
  from public.students s
  left join public.academic_years y on y.status = 'active'
  left join public.enrollments en on en.student_id = s.id and en.academic_year_id = y.id and en.status = 'active'
  left join public.classes c on c.id = en.class_id
  where s.id = app.my_student_id()
  limit 1
$$;

create or replace function public.student_offerings() returns table (
  id uuid, title text, description text, schedule text, teacher text, capacity int, taken int, closes_on date, can_register boolean, my_status text)
language plpgsql stable security definer set search_path = '' as $$
declare me uuid := app.require_student();
begin
  return query
  select o.id, o.title, o.description, o.schedule, st.full_name, o.capacity, n.taken, o.closes_on,
    o.status = 'open' and (o.closes_on is null or o.closes_on >= (now() at time zone 'Asia/Ho_Chi_Minh')::date)
      and (o.capacity is null or n.taken < o.capacity),
    r.status
  from public.study_offerings o
  join public.academic_years y on y.id = o.academic_year_id and y.status = 'active'
  left join public.staff st on st.id = o.staff_id
  left join public.study_registrations r on r.offering_id = o.id and r.student_id = me
  cross join lateral (select count(*)::int as taken from public.study_registrations x where x.offering_id = o.id and x.status in ('pending', 'approved')) n
  where (o.status = 'open' and (o.grade_ids = '{}' or exists (
          select 1 from public.enrollments e join public.classes c on c.id = e.class_id
          where e.student_id = me and e.status = 'active' and e.academic_year_id = o.academic_year_id and c.grade_id = any(o.grade_ids))))
     or (o.status <> 'draft' and r.status in ('pending', 'approved', 'rejected'))
  order by o.created_at;
end $$;

create or replace function public.student_register(p_offering uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := app.require_student(); o public.study_offerings; cur text;
begin
  select * into o from public.study_offerings where id = p_offering for update; -- khóa dòng để không vượt số chỗ
  if o.id is null or o.status <> 'open' or (o.closes_on is not null and o.closes_on < (now() at time zone 'Asia/Ho_Chi_Minh')::date) then
    raise exception 'Lớp này không nhận đăng ký.';
  end if;
  if not exists (
    select 1 from public.enrollments e
    join public.academic_years y on y.id = e.academic_year_id and y.status = 'active'
    join public.classes c on c.id = e.class_id
    where e.student_id = me and e.status = 'active' and e.academic_year_id = o.academic_year_id
      and (o.grade_ids = '{}' or c.grade_id = any(o.grade_ids))) then
    raise exception 'Lớp này không dành cho khối của em.';
  end if;
  select status into cur from public.study_registrations where offering_id = o.id and student_id = me;
  if cur in ('pending', 'approved') then return; end if;
  if cur = 'rejected' then raise exception 'Nhà trường đã từ chối đăng ký này. Em hỏi giáo viên chủ nhiệm nhé.'; end if;
  if o.capacity is not null and (select count(*) from public.study_registrations where offering_id = o.id and status in ('pending', 'approved')) >= o.capacity then
    raise exception 'Lớp đã đủ chỗ.';
  end if;
  insert into public.study_registrations(offering_id, student_id) values (o.id, me)
  on conflict (offering_id, student_id) do update set status = 'pending', created_at = now(), decided_by = null, decided_at = null;
end $$;

create or replace function public.student_cancel(p_offering uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := app.require_student();
begin
  update public.study_registrations set status = 'cancelled' where offering_id = p_offering and student_id = me and status = 'pending';
  if not found then raise exception 'Chỉ hủy được đăng ký đang chờ duyệt.'; end if;
end $$;

create or replace function public.student_thread(p_staff uuid) returns table (id uuid, from_student boolean, body text, created_at timestamptz)
language plpgsql security definer set search_path = '' as $$
declare me uuid := app.require_student();
begin
  update public.student_messages m set read_at = now() where m.student_id = me and m.staff_id = p_staff and not m.from_student and m.read_at is null;
  return query select t.id, t.from_student, t.body, t.created_at from (
    select m.id, m.from_student, m.body, m.created_at from public.student_messages m
    where m.student_id = me and m.staff_id = p_staff order by m.created_at desc limit 200) t order by t.created_at;
end $$;

create or replace function public.student_unread() returns table (staff_id uuid, unread int)
language plpgsql stable security definer set search_path = '' as $$
declare me uuid := app.require_student();
begin
  return query select m.staff_id, count(*)::int from public.student_messages m
    where m.student_id = me and not m.from_student and m.read_at is null group by m.staff_id;
end $$;

create or replace function public.student_send(p_staff uuid, p_body text) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := app.require_student();
begin
  if not app.staff_teaches_student(p_staff, me) then raise exception 'Em chỉ nhắn được cho giáo viên đang dạy mình.'; end if;
  perform pg_advisory_xact_lock(hashtext('student_send:' || me::text));
  if (select count(*) from public.student_messages where student_id = me and from_student and created_at > now() - interval '1 hour') >= 30 then
    raise exception 'Em nhắn hơi nhiều rồi. Một lát nữa thử lại nhé.';
  end if;
  insert into public.student_messages(student_id, staff_id, from_student, author_id, body) values (me, p_staff, true, auth.uid(), btrim(p_body));
end $$;

-- ---------- Hàm dành cho cán bộ ----------
create or replace function public.study_registration_decide(p_id uuid, p_status text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not app.can_manage_students() then raise exception 'Bạn không có quyền duyệt đăng ký.' using errcode = '42501'; end if;
  if p_status not in ('approved', 'rejected') or p_status is null then raise exception 'Trạng thái không hợp lệ.'; end if;
  update public.study_registrations set status = p_status, decided_by = auth.uid(), decided_at = now() where id = p_id and status <> 'cancelled';
  if not found then raise exception 'Đăng ký không còn hiệu lực.'; end if;
end $$;

-- Giáo viên trả lời học sinh mình đang dạy, hoặc học sinh đã nhắn cho mình
create or replace function public.staff_reply_student(p_student uuid, p_body text) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := app.my_staff_id();
begin
  if not app.is_staff() or me is null or not (app.staff_teaches_student(me, p_student)
     or exists (select 1 from public.student_messages m where m.student_id = p_student and m.staff_id = me)) then
    raise exception 'Bạn chỉ nhắn được cho học sinh mình đang dạy.' using errcode = '42501';
  end if;
  insert into public.student_messages(student_id, staff_id, from_student, author_id, body) values (p_student, me, false, auth.uid(), btrim(p_body));
  update public.student_messages set read_at = now() where student_id = p_student and staff_id = me and from_student and read_at is null;
end $$;

do $$ declare f text; begin
  foreach f in array array['student_me()', 'student_offerings()', 'student_register(uuid)', 'student_cancel(uuid)', 'student_thread(uuid)',
    'student_unread()', 'student_send(uuid, text)', 'study_registration_decide(uuid, text)', 'staff_reply_student(uuid, text)'] loop
    execute 'revoke all on function public.' || f || ' from public, anon';
    execute 'grant execute on function public.' || f || ' to authenticated';
  end loop;
end $$;
