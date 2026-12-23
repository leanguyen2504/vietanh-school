-- Hoàn tác 0024 (không xóa dữ liệu; cột must_change_password được giữ lại, vô hại)
drop trigger if exists admission_leads_throttle on public.admission_leads;
drop trigger if exists job_applications_throttle on public.job_applications;
drop function if exists app.public_form_throttle();
drop function if exists public.complete_password_change();
create or replace function app.my_role() returns public.app_role
language sql stable security definer set search_path = '' as $$
  select p.role from public.profiles p where p.id = auth.uid() and p.is_active
$$;
-- Khôi phục policy storage và trigger thông báo/ profiles về bản 0002/0012 theo các tệp gốc
drop policy if exists "docs_storage_read" on storage.objects;
create policy "docs_storage_read" on storage.objects for select to authenticated
using (bucket_id = 'documents' and (
  exists (select 1 from public.documents d where d.storage_path = storage.objects.name
          and app.can_view_document(d.access_level, d.department_id, d.uploaded_by))
  or (name like 'announcements/%' and app.is_staff())));
drop policy if exists site_media_insert on storage.objects;
create policy site_media_insert on storage.objects for insert to authenticated with check (bucket_id = 'site-media' and app.is_staff());
drop policy if exists site_media_delete on storage.objects;
create policy site_media_delete on storage.objects for delete to authenticated
  using (bucket_id = 'site-media' and (owner = auth.uid() or app.is_role('admin', 'principal', 'office')));
-- Khôi phục guard_profile, guard_announcement, handle_new_user về bản gốc (đã chụp từ production trước khi áp dụng 0024)
create or replace function app.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles(id, email, full_name)
  values (new.id, new.email, coalesce(new.raw_user_meta_data ->> 'full_name', split_part(new.email, '@', 1)))
  on conflict (id) do nothing;
  return new;
end $$;
create or replace function app.guard_profile() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then return new; end if;
  if not app.is_role('admin') then
    if new.role is distinct from old.role or new.is_active is distinct from old.is_active
       or new.staff_id is distinct from old.staff_id or new.email is distinct from old.email then
      raise exception 'Chỉ quản trị viên được thay đổi vai trò hoặc trạng thái tài khoản';
    end if;
  elsif new.id = auth.uid() and (new.role is distinct from 'admin' or not new.is_active) then
    raise exception 'Quản trị viên không thể tự hạ quyền hoặc khóa tài khoản của chính mình';
  end if;
  return new;
end $$;
-- guard_announcement: chạy lại định nghĩa trong 0002_rls.sql (dòng 208-233)
-- LƯU Ý: sau rollback, code hiện hành vẫn đọc cột must_change_password (giữ cột) nhưng cờ không còn được cưỡng chế ở RLS.
