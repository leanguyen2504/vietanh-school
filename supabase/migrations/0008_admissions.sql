-- =====================================================================
-- Tuyển sinh: chương trình & chỉ tiêu, hồ sơ tuyển sinh, nhật ký chăm sóc,
-- ghi công người giới thiệu / tư vấn (chia theo %), thưởng tuyển sinh,
-- form đăng ký công khai (link giới thiệu riêng), kế hoạch đăng bài website trường.
-- Chạy sau 0007. Chỉ thêm bảng/hàm mới, không sửa dữ liệu cũ.
-- =====================================================================

create type public.admission_stage as enum ('new', 'consulting', 'visit', 'reserved', 'enrolled', 'lost');
create type public.credit_role as enum ('referrer', 'consultant');
create type public.web_post_status as enum ('idea', 'drafting', 'review', 'published');

-- Mã giới thiệu riêng của mỗi cán bộ (dùng trong link đăng ký công khai)
alter table public.staff add column if not exists referral_code text;
update public.staff set referral_code = lower(substr(md5(random()::text || id::text), 1, 6)) where referral_code is null;
alter table public.staff alter column referral_code set default lower(substr(md5(random()::text), 1, 6));
create unique index if not exists staff_referral_code_idx on public.staff(referral_code);

-- ---------- Chương trình học & chỉ tiêu ----------
create table public.admission_programs (
  id uuid primary key default gen_random_uuid(),
  name text not null unique check (char_length(name) <= 120),
  level_id uuid references public.school_levels(id),
  description text check (char_length(description) <= 2000),
  tuition_note text check (char_length(tuition_note) <= 300),   -- học phí tham khảo, dạng chữ
  is_active boolean not null default true,
  sort_order int not null default 0,
  created_at timestamptz not null default now()
);

create table public.admission_targets (
  id uuid primary key default gen_random_uuid(),
  academic_year_id uuid not null references public.academic_years(id) on delete cascade,
  grade_id uuid not null references public.grades(id),
  target int not null check (target >= 0 and target < 10000),
  unique (academic_year_id, grade_id)
);

-- ---------- Hồ sơ tuyển sinh ----------
create table public.admission_leads (
  id uuid primary key default gen_random_uuid(),
  academic_year_id uuid references public.academic_years(id),       -- năm học dự kiến vào
  student_name text not null check (char_length(student_name) between 2 and 120),
  date_of_birth date,
  gender text check (gender in ('male', 'female', 'other')),
  grade_id uuid references public.grades(id),
  program_id uuid references public.admission_programs(id) on delete set null,
  previous_school text check (char_length(previous_school) <= 200),
  parent_name text check (char_length(parent_name) <= 120),
  parent_relationship text check (char_length(parent_relationship) <= 40),
  parent_phone text check (char_length(parent_phone) <= 20),
  parent_email text check (char_length(parent_email) <= 120),
  address text check (char_length(address) <= 300),
  source text not null default 'other'
    check (source in ('website', 'referral', 'facebook', 'walk_in', 'event', 'phone', 'other')),
  stage public.admission_stage not null default 'new',
  lost_reason text check (char_length(lost_reason) <= 500),
  owner_id uuid references public.profiles(id) on delete set null,     -- người phụ trách tư vấn
  referrer_staff_id uuid references public.staff(id) on delete set null,
  referrer_name text check (char_length(referrer_name) <= 120),       -- người giới thiệu ngoài trường
  referrer_phone text check (char_length(referrer_phone) <= 20),
  next_follow_up date,
  last_contact_at timestamptz,
  note text check (char_length(note) <= 2000),
  student_id uuid references public.students(id) on delete set null,  -- sau khi nhập học
  enrolled_at date,
  is_demo boolean not null default false,
  created_by uuid default auth.uid() references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index admission_leads_stage_idx on public.admission_leads(stage);
create index admission_leads_owner_idx on public.admission_leads(owner_id);
create index admission_leads_referrer_idx on public.admission_leads(referrer_staff_id);
create index admission_leads_year_idx on public.admission_leads(academic_year_id);

create table public.admission_activities (
  id uuid primary key default gen_random_uuid(),
  lead_id uuid not null references public.admission_leads(id) on delete cascade,
  kind text not null default 'note' check (kind in ('call', 'zalo', 'meeting', 'visit', 'test', 'note', 'stage')),
  content text not null check (char_length(content) between 1 and 2000),
  created_by uuid default auth.uid() references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);
create index admission_activities_lead_idx on public.admission_activities(lead_id, created_at desc);

-- Ghi công: mỗi hồ sơ có thể có nhiều người, chia theo %
create table public.admission_credits (
  id uuid primary key default gen_random_uuid(),
  lead_id uuid not null references public.admission_leads(id) on delete cascade,
  staff_id uuid not null references public.staff(id) on delete cascade,
  role public.credit_role not null,
  percent numeric(5,2) not null default 100 check (percent > 0 and percent <= 100),
  confirmed_by uuid references public.profiles(id) on delete set null,
  confirmed_at timestamptz,
  finance_entry_id uuid references public.finance_entries(id) on delete set null,  -- khoản chi thưởng
  created_at timestamptz not null default now(),
  unique (lead_id, staff_id, role)
);
create index admission_credits_staff_idx on public.admission_credits(staff_id);

-- ---------- Kế hoạch đăng bài website trường ----------
create table public.web_posts (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 3 and 200),
  category text not null default 'Tin tức - Sự kiện' check (char_length(category) <= 60),
  content text check (char_length(content) <= 20000),
  status public.web_post_status not null default 'idea',
  planned_date date,
  assignee_id uuid references public.profiles(id) on delete set null,
  published_url text check (published_url is null or published_url ~ '^https?://'),
  created_by uuid default auth.uid() references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------- Cấu hình ----------
insert into public.app_settings(key, value) values
  ('admission_bonus_per_student', '0'::jsonb),          -- VNĐ cho 100% công một học sinh nhập học
  ('admission_default_split', '{"referrer": 50, "consultant": 50}'::jsonb),
  ('admission_followup_days', '3'::jsonb)
on conflict (key) do nothing;

insert into public.finance_categories(kind, name, sort_order)
values ('expense', 'Thưởng tuyển sinh', 90)
on conflict (kind, name) do nothing;

-- ---------- Hàm phân quyền ----------
-- Quản lý tuyển sinh: Quản trị, BGH (và Chủ đầu tư), Văn phòng
create or replace function app.can_manage_admissions() returns boolean
language sql stable security definer set search_path = '' as $$
  select app.is_role('admin', 'principal', 'office')
$$;

create or replace function app.can_view_lead(p_lead uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select app.can_manage_admissions() or exists (
    select 1 from public.admission_leads l
    where l.id = p_lead and (
      l.owner_id = auth.uid() or l.created_by = auth.uid()
      or (l.referrer_staff_id is not null and l.referrer_staff_id = app.my_staff_id())
    )
  )
$$;

-- Cán bộ thường (không quản lý) chỉ được sửa nội dung chăm sóc, không đổi người phụ trách / ghi công / nhập học
create or replace function app.guard_admission_lead() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then return new; end if;
  if tg_op = 'INSERT' then
    new.created_by := auth.uid();
    if not app.can_manage_admissions() then
      new.referrer_staff_id := coalesce(new.referrer_staff_id, app.my_staff_id());
      if new.referrer_staff_id is distinct from app.my_staff_id() then new.referrer_staff_id := app.my_staff_id(); end if;
      if new.stage in ('enrolled') then new.stage := 'new'; end if;
      new.student_id := null; new.enrolled_at := null;
    end if;
    return new;
  end if;
  if not app.can_manage_admissions() then
    if new.owner_id is distinct from old.owner_id or new.referrer_staff_id is distinct from old.referrer_staff_id
       or new.referrer_name is distinct from old.referrer_name or new.student_id is distinct from old.student_id
       or new.enrolled_at is distinct from old.enrolled_at or new.created_by is distinct from old.created_by
       or (new.stage = 'enrolled' and old.stage <> 'enrolled') or (old.stage = 'enrolled' and new.stage <> 'enrolled') then
      raise exception 'Chỉ Văn phòng / Ban Giám hiệu được đổi người phụ trách, người giới thiệu hoặc xác nhận nhập học';
    end if;
  end if;
  return new;
end $$;
create trigger admission_leads_guard before insert or update on public.admission_leads
  for each row execute function app.guard_admission_lead();
create trigger admission_leads_touch before update on public.admission_leads
  for each row execute function app.touch_updated_at();
create trigger admission_leads_audit after insert or update or delete on public.admission_leads
  for each row execute function app.audit_row();

-- Xác nhận ghi công chỉ do BGH / Chủ đầu tư; khoản chi thưởng chỉ gắn qua hàm create_admission_payout
create or replace function app.guard_admission_credit() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or current_setting('app.payout', true) = 'on' then return coalesce(new, old); end if;
  if tg_op = 'DELETE' then
    if old.finance_entry_id is not null then raise exception 'Đã tạo khoản chi thưởng, không xóa được ghi công này'; end if;
    return old;
  end if;
  if tg_op = 'INSERT' then
    new.finance_entry_id := null;
    if not app.is_role('principal') then new.confirmed_by := null; new.confirmed_at := null; end if;
    return new;
  end if;
  if new.finance_entry_id is distinct from old.finance_entry_id then raise exception 'Không được sửa trực tiếp khoản chi thưởng'; end if;
  if old.finance_entry_id is not null and (new.percent is distinct from old.percent or new.staff_id is distinct from old.staff_id) then
    raise exception 'Đã chi thưởng, không sửa được %% ghi công';
  end if;
  if new.confirmed_at is distinct from old.confirmed_at or new.confirmed_by is distinct from old.confirmed_by then
    if not app.is_role('principal') then raise exception 'Chỉ Ban Giám hiệu / Chủ đầu tư xác nhận ghi công'; end if;
    if new.confirmed_at is not null then new.confirmed_by := auth.uid(); end if;
  end if;
  -- Sửa người / % thì phải xác nhận lại
  if (new.percent is distinct from old.percent or new.staff_id is distinct from old.staff_id) and not app.is_role('principal') then
    new.confirmed_at := null; new.confirmed_by := null;
  end if;
  return new;
end $$;
create trigger admission_credits_guard before insert or update or delete on public.admission_credits
  for each row execute function app.guard_admission_credit();
create trigger admission_credits_audit after insert or update or delete on public.admission_credits
  for each row execute function app.audit_row();
create trigger admission_programs_audit after insert or update or delete on public.admission_programs
  for each row execute function app.audit_row();
create trigger web_posts_touch before update on public.web_posts
  for each row execute function app.touch_updated_at();

-- Cập nhật "lần liên hệ gần nhất" khi ghi nhật ký chăm sóc
create or replace function app.touch_lead_contact() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.kind <> 'stage' then
    update public.admission_leads set last_contact_at = new.created_at where id = new.lead_id;
  end if;
  return new;
end $$;
create trigger admission_activities_contact after insert on public.admission_activities
  for each row execute function app.touch_lead_contact();

-- Báo cho người phụ trách khi được giao hồ sơ
create or replace function app.notify_lead_owner() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.owner_id is not null and new.owner_id is distinct from auth.uid()
     and (tg_op = 'INSERT' or new.owner_id is distinct from old.owner_id) then
    insert into public.notifications(recipient_id, actor_id, title, body, link, entity, entity_id)
    values (new.owner_id, auth.uid(), 'Bạn được giao hồ sơ tuyển sinh',
            'Hồ sơ ' || new.student_name || coalesce(' (phụ huynh ' || new.parent_name || ')', '') || ' cần bạn tư vấn, chăm sóc.',
            '/admissions/leads/' || new.id, 'admission_leads', new.id::text);
  end if;
  return new;
end $$;
create trigger admission_leads_notify after insert or update on public.admission_leads
  for each row execute function app.notify_lead_owner();

-- ---------- RLS ----------
alter table public.admission_programs enable row level security;
alter table public.admission_targets enable row level security;
alter table public.admission_leads enable row level security;
alter table public.admission_activities enable row level security;
alter table public.admission_credits enable row level security;
alter table public.web_posts enable row level security;
revoke all on public.admission_leads, public.admission_activities, public.admission_credits, public.web_posts from anon;

create policy admission_programs_read on public.admission_programs for select to authenticated using (app.is_staff());
create policy admission_programs_write on public.admission_programs for all to authenticated
  using (app.can_manage_admissions()) with check (app.can_manage_admissions());
create policy admission_targets_read on public.admission_targets for select to authenticated using (app.is_staff());
create policy admission_targets_write on public.admission_targets for all to authenticated
  using (app.is_role('admin', 'principal')) with check (app.is_role('admin', 'principal'));

-- Điều kiện viết trực tiếp (không qua hàm) để INSERT ... RETURNING thấy được dòng vừa thêm
create policy admission_leads_read on public.admission_leads for select to authenticated
  using (app.can_manage_admissions() or owner_id = auth.uid() or created_by = auth.uid()
         or (referrer_staff_id is not null and referrer_staff_id = app.my_staff_id()));
create policy admission_leads_insert on public.admission_leads for insert to authenticated
  with check (app.is_staff() and app.my_role() <> 'board');
create policy admission_leads_update on public.admission_leads for update to authenticated
  using (app.can_manage_admissions() or owner_id = auth.uid() or created_by = auth.uid())
  with check (app.can_manage_admissions() or owner_id = auth.uid() or created_by = auth.uid());
create policy admission_leads_delete on public.admission_leads for delete to authenticated
  using (app.can_manage_admissions() and stage <> 'enrolled');

create policy admission_activities_read on public.admission_activities for select to authenticated using (app.can_view_lead(lead_id));
create policy admission_activities_insert on public.admission_activities for insert to authenticated
  with check (app.can_view_lead(lead_id) and created_by = auth.uid());
create policy admission_activities_delete on public.admission_activities for delete to authenticated
  using (created_by = auth.uid() or app.can_manage_admissions());

create policy admission_credits_read on public.admission_credits for select to authenticated
  using (app.can_manage_admissions() or app.is_role('accountant') or staff_id = app.my_staff_id());
create policy admission_credits_write on public.admission_credits for insert to authenticated
  with check (app.can_manage_admissions());
create policy admission_credits_update on public.admission_credits for update to authenticated
  using (app.can_manage_admissions()) with check (app.can_manage_admissions());
create policy admission_credits_delete on public.admission_credits for delete to authenticated
  using (app.can_manage_admissions());

create policy web_posts_read on public.web_posts for select to authenticated
  using (app.is_role('admin', 'principal', 'office', 'head') or created_by = auth.uid() or assignee_id = auth.uid());
create policy web_posts_insert on public.web_posts for insert to authenticated
  with check (app.is_staff() and created_by = auth.uid());
create policy web_posts_update on public.web_posts for update to authenticated
  using (app.is_role('admin', 'principal', 'office') or created_by = auth.uid() or assignee_id = auth.uid())
  with check (app.is_role('admin', 'principal', 'office') or created_by = auth.uid() or assignee_id = auth.uid());
create policy web_posts_delete on public.web_posts for delete to authenticated
  using (app.is_role('admin', 'principal', 'office') or created_by = auth.uid());

-- ---------- Số liệu tổng hợp (không có thông tin cá nhân) ----------
-- Dành cho BGH, Chủ đầu tư, Quản trị, Văn phòng, Hội đồng trường
create or replace function public.admission_summary(p_year uuid)
returns table (grade_id uuid, source text, stage public.admission_stage, n bigint)
language sql stable security definer set search_path = '' as $$
  select l.grade_id, l.source, l.stage, count(*)
  from public.admission_leads l
  where app.is_role('admin', 'principal', 'office', 'board')
    and (p_year is null or l.academic_year_id = p_year)
  group by 1, 2, 3
$$;

-- Bảng kết quả ghi công theo cán bộ (chỉ tính hồ sơ đã nhập học)
create or replace function public.admission_leaderboard(p_year uuid)
returns table (staff_id uuid, full_name text, referred numeric, consulted numeric, credit numeric, confirmed numeric, leads_total bigint)
language sql stable security definer set search_path = '' as $$
  with base as (
    select c.staff_id,
           sum(case when c.role = 'referrer' then c.percent / 100 else 0 end) as referred,
           sum(case when c.role = 'consultant' then c.percent / 100 else 0 end) as consulted,
           sum(c.percent / 100) as credit,
           sum(case when c.confirmed_at is not null then c.percent / 100 else 0 end) as confirmed
    from public.admission_credits c
    join public.admission_leads l on l.id = c.lead_id and l.stage = 'enrolled'
    where (p_year is null or l.academic_year_id = p_year)
    group by c.staff_id
  ), totals as (
    select s.id as staff_id, count(distinct l.id) as leads_total
    from public.staff s
    join public.admission_leads l on (l.referrer_staff_id = s.id or l.owner_id in (select p.id from public.profiles p where p.staff_id = s.id))
    where (p_year is null or l.academic_year_id = p_year)
    group by s.id
  )
  select s.id, s.full_name, coalesce(b.referred, 0), coalesce(b.consulted, 0), coalesce(b.credit, 0), coalesce(b.confirmed, 0), coalesce(t.leads_total, 0)
  from public.staff s
  left join base b on b.staff_id = s.id
  left join totals t on t.staff_id = s.id
  where (b.staff_id is not null or t.staff_id is not null)
    and (app.is_role('admin', 'principal', 'office', 'board', 'accountant') or s.id = app.my_staff_id())
  order by 5 desc, 7 desc
$$;

-- Danh sách ghi công đã xác nhận để Kế toán / Chủ đầu tư chi thưởng
create or replace function public.admission_payouts(p_year uuid)
returns table (credit_id uuid, lead_id uuid, student_name text, staff_id uuid, staff_name text, role public.credit_role,
               percent numeric, confirmed_at timestamptz, finance_entry_id uuid, finance_status public.finance_status, amount bigint)
language sql stable security definer set search_path = '' as $$
  select c.id, l.id, l.student_name, s.id, s.full_name, c.role, c.percent, c.confirmed_at, c.finance_entry_id, f.status, f.amount
  from public.admission_credits c
  join public.admission_leads l on l.id = c.lead_id and l.stage = 'enrolled'
  join public.staff s on s.id = c.staff_id
  left join public.finance_entries f on f.id = c.finance_entry_id
  where app.is_role('principal', 'accountant')
    and (p_year is null or l.academic_year_id = p_year)
  order by c.confirmed_at desc nulls last
$$;

-- Tạo khoản chi "Thưởng tuyển sinh" cho một ghi công đã xác nhận.
-- Kế toán tạo → chờ duyệt; Chủ đầu tư tạo → tự duyệt (theo quy trình tài chính có sẵn).
create or replace function public.create_admission_payout(p_credit uuid, p_amount bigint)
returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  c record;
  cat uuid;
  fid uuid;
begin
  if not (app.is_owner() or app.is_role('accountant')) then raise exception 'Chỉ Kế toán hoặc Chủ đầu tư tạo khoản chi thưởng'; end if;
  if p_amount is null or p_amount <= 0 then raise exception 'Số tiền thưởng phải lớn hơn 0'; end if;
  select cr.*, l.student_name, s.full_name as staff_name into c
  from public.admission_credits cr
  join public.admission_leads l on l.id = cr.lead_id
  join public.staff s on s.id = cr.staff_id
  where cr.id = p_credit;
  if not found then raise exception 'Không tìm thấy ghi công'; end if;
  if c.confirmed_at is null then raise exception 'Ghi công chưa được Ban Giám hiệu xác nhận'; end if;
  if c.finance_entry_id is not null then raise exception 'Đã tạo khoản chi thưởng cho ghi công này'; end if;
  select id into cat from public.finance_categories where kind = 'expense' and name = 'Thưởng tuyển sinh';
  insert into public.finance_entries(entry_date, kind, category_id, amount, description)
  values ((now() at time zone 'Asia/Ho_Chi_Minh')::date, 'expense', cat, p_amount,
          left('Thưởng tuyển sinh: ' || c.staff_name || ' (' || case c.role when 'referrer' then 'giới thiệu' else 'tư vấn' end
               || ' ' || trim(to_char(c.percent, 'FM990.##')) || '%) - HS ' || c.student_name, 500))
  returning id into fid;
  perform set_config('app.payout', 'on', true);
  update public.admission_credits set finance_entry_id = fid where id = p_credit;
  perform set_config('app.payout', 'off', true);
  return fid;
end $$;

-- ---------- Đăng ký công khai (không cần đăng nhập) ----------
-- Phụ huynh gửi form trên trang /dang-ky (link từ website trường hoặc link giới thiệu của cán bộ).
create or replace function public.submit_admission_lead(
  p_student_name text, p_date_of_birth date, p_grade_id uuid, p_program_id uuid,
  p_parent_name text, p_parent_phone text, p_parent_email text, p_note text, p_ref text, p_source text
) returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  ref_staff uuid;
  ref_name text;
  yr uuid;
  phone text := regexp_replace(coalesce(p_parent_phone, ''), '[^0-9+]', '', 'g');
  lid uuid;
begin
  if char_length(trim(coalesce(p_student_name, ''))) < 2 or char_length(p_student_name) > 120 then raise exception 'Cần họ tên học sinh'; end if;
  if char_length(trim(coalesce(p_parent_name, ''))) < 2 or char_length(p_parent_name) > 120 then raise exception 'Cần họ tên phụ huynh'; end if;
  if phone !~ '^\+?[0-9]{9,12}$' then raise exception 'Số điện thoại không hợp lệ'; end if;
  if char_length(coalesce(p_parent_email, '')) > 120 or char_length(coalesce(p_note, '')) > 1000 then raise exception 'Nội dung quá dài'; end if;
  -- Chống gửi trùng: cùng số điện thoại + tên học sinh trong 1 ngày
  if exists (select 1 from public.admission_leads where parent_phone = phone and lower(student_name) = lower(trim(p_student_name))
             and created_at > now() - interval '1 day') then
    return true;
  end if;
  -- Giới hạn số lượng: tối đa 200 đăng ký công khai mỗi giờ
  if (select count(*) from public.admission_leads where created_by is null and created_at > now() - interval '1 hour') > 200 then
    raise exception 'Hệ thống đang bận, vui lòng thử lại sau';
  end if;
  if p_ref is not null and p_ref <> '' then
    select id, full_name into ref_staff, ref_name from public.staff where referral_code = lower(left(p_ref, 20)) and status = 'working';
  end if;
  select id into yr from public.academic_years where status in ('draft', 'active') order by start_date desc limit 1;

  insert into public.admission_leads(academic_year_id, student_name, date_of_birth, grade_id, program_id, parent_name, parent_phone,
                                     parent_email, note, source, referrer_staff_id, created_by)
  values (yr, trim(p_student_name), p_date_of_birth,
          (select id from public.grades where id = p_grade_id),
          (select id from public.admission_programs where id = p_program_id and is_active),
          trim(p_parent_name), phone, nullif(trim(coalesce(p_parent_email, '')), ''), nullif(trim(coalesce(p_note, '')), ''),
          case when ref_staff is not null then 'referral'
               when p_source in ('website', 'facebook', 'event') then p_source else 'website' end,
          ref_staff, null)
  returning id into lid;

  insert into public.notifications(recipient_id, title, body, link, entity, entity_id)
  select p.id, 'Có đăng ký tuyển sinh mới',
         'Phụ huynh ' || trim(p_parent_name) || ' đăng ký cho ' || trim(p_student_name)
           || coalesce(' (giới thiệu: ' || ref_name || ')', '') || '.',
         '/admissions/leads/' || lid, 'admission_leads', lid::text
  from public.profiles p
  where p.is_active and (p.role in ('office', 'principal', 'owner') or (ref_staff is not null and p.staff_id = ref_staff));
  return true;
end $$;

-- Danh sách khối / chương trình cho form công khai
create or replace function public.admission_public_options()
returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'grades', coalesce((select jsonb_agg(jsonb_build_object('id', g.id, 'name', g.name, 'level', sl.name) order by sl.sort_order, g.grade_number)
                        from public.grades g join public.school_levels sl on sl.id = g.level_id where sl.is_active), '[]'::jsonb),
    'programs', coalesce((select jsonb_agg(jsonb_build_object('id', p.id, 'name', p.name, 'description', p.description, 'tuition_note', p.tuition_note) order by p.sort_order, p.name)
                          from public.admission_programs p where p.is_active), '[]'::jsonb)
  )
$$;

-- Tên người giới thiệu từ mã (chỉ trả họ tên, để form hiển thị "Giới thiệu bởi ...")
create or replace function public.referrer_name(p_ref text)
returns text
language sql stable security definer set search_path = '' as $$
  select full_name from public.staff where referral_code = lower(left(coalesce(p_ref, ''), 20)) and status = 'working'
$$;

revoke all on function public.submit_admission_lead(text, date, uuid, uuid, text, text, text, text, text, text) from public;
grant execute on function public.submit_admission_lead(text, date, uuid, uuid, text, text, text, text, text, text) to anon, authenticated;
grant execute on function public.admission_public_options() to anon, authenticated;
grant execute on function public.referrer_name(text) to anon, authenticated;
revoke all on function public.create_admission_payout(uuid, bigint) from public, anon;
grant execute on function public.create_admission_payout(uuid, bigint) to authenticated;
revoke all on function public.admission_summary(uuid) from public, anon;
revoke all on function public.admission_leaderboard(uuid) from public, anon;
revoke all on function public.admission_payouts(uuid) from public, anon;
grant execute on function public.admission_summary(uuid) to authenticated;
grant execute on function public.admission_leaderboard(uuid) to authenticated;
grant execute on function public.admission_payouts(uuid) to authenticated;
grant execute on all functions in schema app to authenticated;

-- Chủ đầu tư được chỉnh cấu hình thưởng tuyển sinh (các khóa admission_*)
create policy settings_admission_write on public.app_settings for update to authenticated
  using (app.is_owner() and key like 'admission\_%') with check (app.is_owner() and key like 'admission\_%');
