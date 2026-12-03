-- =====================================================================
-- Đội tuyển sinh: chỉ Chủ đầu tư và những cán bộ được Chủ đầu tư thêm vào đội
-- mới vào được mục Tuyển sinh (giống Tài chính chỉ dành cho Kế toán và Chủ đầu tư).
--   member   = làm tuyển sinh: xem mọi hồ sơ, nhập, chăm sóc, phân công, nhập học, sửa % ghi công
--   approver = như member + duyệt (xác nhận) ghi công, đặt chỉ tiêu
-- Cán bộ khác vẫn có link giới thiệu riêng và xem kết quả của chính mình.
-- Chạy sau 0008 (và 0009).
-- =====================================================================

create table public.admission_team (
  profile_id uuid primary key references public.profiles(id) on delete cascade,
  role text not null default 'member' check (role in ('member', 'approver')),
  added_by uuid default auth.uid() references public.profiles(id) on delete set null,
  added_at timestamptz not null default now()
);
alter table public.admission_team enable row level security;
revoke all on public.admission_team from anon;
create policy admission_team_read on public.admission_team for select to authenticated using (app.is_staff());
create policy admission_team_write on public.admission_team for all to authenticated
  using (app.is_owner()) with check (app.is_owner());
create trigger admission_team_audit after insert or update or delete on public.admission_team
  for each row execute function app.audit_row();

-- Ai làm tuyển sinh: Chủ đầu tư + thành viên đội (tài khoản đang hoạt động)
create or replace function app.can_manage_admissions() returns boolean
language sql stable security definer set search_path = '' as $$
  select app.is_owner() or exists (
    select 1 from public.admission_team t join public.profiles p on p.id = t.profile_id
    where t.profile_id = auth.uid() and p.is_active
  )
$$;

-- Ai duyệt ghi công / đặt chỉ tiêu: Chủ đầu tư + thành viên đội có quyền duyệt
create or replace function app.can_approve_admissions() returns boolean
language sql stable security definer set search_path = '' as $$
  select app.is_owner() or exists (
    select 1 from public.admission_team t join public.profiles p on p.id = t.profile_id
    where t.profile_id = auth.uid() and t.role = 'approver' and p.is_active
  )
$$;
grant execute on function app.can_approve_admissions() to authenticated;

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
    if not app.can_approve_admissions() then new.confirmed_by := null; new.confirmed_at := null; end if;
    return new;
  end if;
  if new.finance_entry_id is distinct from old.finance_entry_id then raise exception 'Không được sửa trực tiếp khoản chi thưởng'; end if;
  if old.finance_entry_id is not null and (new.percent is distinct from old.percent or new.staff_id is distinct from old.staff_id) then
    raise exception 'Đã chi thưởng, không sửa được %% ghi công';
  end if;
  if new.confirmed_at is distinct from old.confirmed_at or new.confirmed_by is distinct from old.confirmed_by then
    if not app.can_approve_admissions() then raise exception 'Chỉ người duyệt tuyển sinh / Chủ đầu tư xác nhận ghi công'; end if;
    if new.confirmed_at is not null then new.confirmed_by := auth.uid(); end if;
  end if;
  if (new.percent is distinct from old.percent or new.staff_id is distinct from old.staff_id) and not app.can_approve_admissions() then
    new.confirmed_at := null; new.confirmed_by := null;
  end if;
  return new;
end $$;

drop policy if exists admission_targets_write on public.admission_targets;
create policy admission_targets_write on public.admission_targets for all to authenticated
  using (app.can_approve_admissions()) with check (app.can_approve_admissions());

-- Chỉ đội tuyển sinh tự thêm hồ sơ; cán bộ khác giới thiệu bằng link riêng
drop policy if exists admission_leads_insert on public.admission_leads;
create policy admission_leads_insert on public.admission_leads for insert to authenticated
  with check (app.can_manage_admissions());

create or replace function public.admission_summary(p_year uuid)
returns table (grade_id uuid, source text, stage public.admission_stage, n bigint)
language sql stable security definer set search_path = '' as $$
  select l.grade_id, l.source, l.stage, count(*)
  from public.admission_leads l
  where app.can_manage_admissions()
    and (p_year is null or l.academic_year_id = p_year)
  group by 1, 2, 3
$$;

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
    and (app.can_manage_admissions() or app.is_role('accountant') or s.id = app.my_staff_id())
  order by 5 desc, 7 desc
$$;

create or replace function public.admission_payouts(p_year uuid)
returns table (credit_id uuid, lead_id uuid, student_name text, staff_id uuid, staff_name text, role public.credit_role,
               percent numeric, confirmed_at timestamptz, finance_entry_id uuid, finance_status public.finance_status, amount bigint)
language sql stable security definer set search_path = '' as $$
  select c.id, l.id, l.student_name, s.id, s.full_name, c.role, c.percent, c.confirmed_at, c.finance_entry_id, f.status, f.amount
  from public.admission_credits c
  join public.admission_leads l on l.id = c.lead_id and l.stage = 'enrolled'
  join public.staff s on s.id = c.staff_id
  left join public.finance_entries f on f.id = c.finance_entry_id
  where (app.can_approve_admissions() or app.is_role('accountant'))
    and (p_year is null or l.academic_year_id = p_year)
  order by c.confirmed_at desc nulls last
$$;

-- Đăng ký công khai: báo cho Chủ đầu tư, đội tuyển sinh và người giới thiệu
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
  if exists (select 1 from public.admission_leads where parent_phone = phone and lower(student_name) = lower(trim(p_student_name))
             and created_at > now() - interval '1 day') then
    return true;
  end if;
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
         case when p.role = 'owner' or exists (select 1 from public.admission_team t where t.profile_id = p.id)
              then '/admissions/leads/' || lid else '/account' end,
         'admission_leads', lid::text
  from public.profiles p
  where p.is_active and (p.role = 'owner'
                         or exists (select 1 from public.admission_team t where t.profile_id = p.id)
                         or (ref_staff is not null and p.staff_id = ref_staff));
  return true;
end $$;
