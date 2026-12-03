-- Hồ sơ cá nhân nhạy cảm của cán bộ (CCCD, BHXH, ngân hàng, HĐLĐ, số tiết).
-- Tách riêng khỏi bảng staff vì mọi cán bộ đều đọc được bảng staff.
-- Chỉ Chủ đầu tư, Quản trị, BGH, Văn phòng, Kế toán và chính người đó xem được.
create table if not exists public.staff_private (
  staff_id uuid primary key references public.staff(id) on delete cascade,
  date_of_birth date,
  gender text,
  social_insurance_no text,
  id_number text,
  id_issue_date date,
  id_issue_place text,
  permanent_address text,
  education_level text,
  employment_type text,
  bank_account_no text,
  bank_name text,
  bank_branch text,
  bank_code text,
  contract_no text,
  contract_sign_date date,
  contract_type text,
  contract_end_date date,
  periods_primary int,
  periods_secondary int,
  periods_cambridge int,
  note text,
  updated_at timestamptz not null default now()
);
alter table public.staff_private enable row level security;
revoke all on public.staff_private from anon;
create policy staff_private_read on public.staff_private for select to authenticated
  using (app.is_owner() or app.is_role(variadic array['admin','principal','office','accountant']::app_role[])
         or staff_id in (select p.staff_id from public.profiles p where p.id = auth.uid()));
create policy staff_private_insert on public.staff_private for insert to authenticated
  with check (app.is_role(variadic array['admin','principal','office']::app_role[]));
create policy staff_private_update on public.staff_private for update to authenticated
  using (app.is_role(variadic array['admin','principal','office']::app_role[]))
  with check (app.is_role(variadic array['admin','principal','office']::app_role[]));
create policy staff_private_delete on public.staff_private for delete to authenticated
  using (app.is_role(variadic array['admin']::app_role[]));
