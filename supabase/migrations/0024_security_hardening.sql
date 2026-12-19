-- =====================================================================
-- 0024 — Gia cố bảo mật (kiểm toán 12/2026). Rollback: supabase/rollback/0024_security_hardening.down.sql
--  1. Storage: tệp đính kèm thông báo chỉ đọc được khi người dùng thấy được thông báo tương ứng
--  2. Storage: kho ảnh công khai chỉ cho nhóm quản trị nội dung tải lên
--  3. Thông báo đã duyệt bị sửa nội dung => tự về trạng thái "chờ duyệt"
--  4. Bắt buộc đổi mật khẩu tạm được cưỡng chế ở máy chủ/RLS (cờ trong bảng profiles, không tin user_metadata)
--  5. Form công khai: giới hạn theo số điện thoại, chống tràn
-- =====================================================================

-- ---------- 1. Storage: tệp thông báo ----------
drop policy if exists "docs_storage_read" on storage.objects;
create policy "docs_storage_read" on storage.objects for select to authenticated
using (
  bucket_id = 'documents' and (
    exists (select 1 from public.documents d where d.storage_path = storage.objects.name
            and app.can_view_document(d.access_level, d.department_id, d.uploaded_by))
    -- Quyền xem tệp = quyền xem thông báo (RLS ann_read của bảng announcements áp dụng trong truy vấn con)
    or (name like 'announcements/%' and exists (
        select 1 from public.announcements a where a.attachment_path = storage.objects.name))
  )
);

-- ---------- 2. Storage: site-media ----------
drop policy if exists site_media_insert on storage.objects;
create policy site_media_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'site-media' and app.is_role('admin', 'principal', 'office'));
drop policy if exists site_media_delete on storage.objects;
create policy site_media_delete on storage.objects for delete to authenticated
  using (bucket_id = 'site-media' and app.is_role('admin', 'principal', 'office'));

-- ---------- 3. Thông báo: sửa nội dung đã duyệt phải duyệt lại ----------
create or replace function app.guard_announcement() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  can_publish boolean := app.is_leadership() or not app.setting_bool('announcement_requires_approval');
begin
  if auth.uid() is null then return new; end if;
  if tg_op = 'INSERT' then
    new.created_by := auth.uid();
    new.approved_by := null; new.approved_at := null;
    new.published_by := null; new.published_at := null;
  end if;
  if new.status in ('scheduled', 'published') and (tg_op = 'INSERT' or old.status is distinct from new.status) then
    if not can_publish then
      raise exception 'Bạn không có quyền phát hành thông báo; hãy gửi duyệt';
    end if;
    new.approved_by := auth.uid(); new.approved_at := now();
    new.published_by := auth.uid();
    new.published_at := coalesce(new.publish_at, now());
    new.return_reason := null;
  elsif tg_op = 'UPDATE' and old.status in ('scheduled', 'published') and new.status = old.status and not can_publish
        and (new.title is distinct from old.title or new.body is distinct from old.body
             or new.audience_type is distinct from old.audience_type or new.audience_ids is distinct from old.audience_ids
             or new.audience_roles is distinct from old.audience_roles or new.attachment_path is distinct from old.attachment_path
             or new.publish_at is distinct from old.publish_at or new.priority is distinct from old.priority) then
    -- Người không có quyền phát hành sửa nội dung đã duyệt => mất hiệu lực duyệt, chờ duyệt lại
    new.status := 'pending';
    new.approved_by := null; new.approved_at := null;
    new.published_by := null; new.published_at := null;
  end if;
  if tg_op = 'UPDATE' and new.status = 'archived' and old.status is distinct from 'archived'
     and not (can_publish or old.created_by = auth.uid()) then
    raise exception 'Không có quyền thu hồi thông báo';
  end if;
  return new;
end $$;

-- ---------- 4. Đổi mật khẩu tạm: cờ ở bảng profiles ----------
alter table public.profiles add column if not exists must_change_password boolean not null default false;
-- Chuyển cờ cũ (user_metadata) sang cột mới để không ai bị bỏ sót
update public.profiles p set must_change_password = true
from auth.users u
where u.id = p.id and coalesce((u.raw_user_meta_data ->> 'must_change_password')::boolean, false);

create or replace function app.guard_profile() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then return new; end if; -- service role / SQL editor
  if not app.is_role('admin') then
    if new.role is distinct from old.role or new.is_active is distinct from old.is_active
       or new.staff_id is distinct from old.staff_id or new.email is distinct from old.email then
      raise exception 'Chỉ quản trị viên được thay đổi vai trò hoặc trạng thái tài khoản';
    end if;
  elsif new.id = auth.uid() and (new.role is distinct from 'admin' or not new.is_active) then
    raise exception 'Quản trị viên không thể tự hạ quyền hoặc khóa tài khoản của chính mình';
  end if;
  -- Không ai tự bật/tắt cờ qua UPDATE trực tiếp; chỉ đổi qua public.complete_password_change()
  if new.must_change_password is distinct from old.must_change_password
     and coalesce(current_setting('app.allow_pwd_flag', true), '') <> '1' then
    raise exception 'Không được tự thay đổi cờ bắt buộc đổi mật khẩu';
  end if;
  return new;
end $$;

-- Tài khoản mới tạo kèm cờ trong metadata (script tạo tài khoản cán bộ) => ghi vào cột an toàn
create or replace function app.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles(id, email, full_name, must_change_password)
  values (new.id, new.email, coalesce(new.raw_user_meta_data ->> 'full_name', split_part(new.email, '@', 1)),
          coalesce((new.raw_user_meta_data ->> 'must_change_password')::boolean, false))
  on conflict (id) do nothing;
  return new;
end $$;

-- Người đang bị buộc đổi mật khẩu thì không có vai trò nào cho tới khi đổi xong (RLS đóng toàn bộ)
create or replace function app.my_role() returns public.app_role
language sql stable security definer set search_path = '' as $$
  select p.role from public.profiles p where p.id = auth.uid() and p.is_active and not p.must_change_password
$$;

-- Gọi sau khi đổi mật khẩu thành công (xác thực bởi Supabase Auth). Chỉ hạ cờ của chính người gọi.
create or replace function public.complete_password_change() returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'Chưa đăng nhập'; end if;
  perform set_config('app.allow_pwd_flag', '1', true);
  update public.profiles set must_change_password = false where id = auth.uid() and must_change_password;
end $$;
revoke all on function public.complete_password_change() from public, anon;
grant execute on function public.complete_password_change() to authenticated;

-- ---------- 5. Form công khai: giới hạn theo số điện thoại ----------
-- (bổ sung vào hai hàm hiện có bằng hàm kiểm tra dùng chung, gọi từ trigger BEFORE INSERT)
create or replace function app.public_form_throttle() returns trigger
language plpgsql security definer set search_path = '' as $$
declare n int;
begin
  if tg_table_name = 'admission_leads' then
    if new.created_by is not null then return new; end if;
    select count(*) into n from public.admission_leads where created_by is null and parent_phone = new.parent_phone and created_at > now() - interval '1 hour';
  else
    select count(*) into n from public.job_applications where phone = new.phone and created_at > now() - interval '1 hour';
  end if;
  if n >= 5 then raise exception 'Bạn đã gửi quá nhiều lần, vui lòng thử lại sau'; end if;
  return new;
end $$;
drop trigger if exists admission_leads_throttle on public.admission_leads;
create trigger admission_leads_throttle before insert on public.admission_leads for each row execute function app.public_form_throttle();
drop trigger if exists job_applications_throttle on public.job_applications;
create trigger job_applications_throttle before insert on public.job_applications for each row execute function app.public_form_throttle();
