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
-- guard_announcement / guard_profile: chạy lại định nghĩa trong 0002_rls.sql
