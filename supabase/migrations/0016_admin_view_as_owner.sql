-- =====================================================================
-- Quản trị hệ thống xem được mọi thứ Chủ đầu tư xem (CHỈ XEM)
-- Chỉ thêm chính sách SELECT. Không đổi chính sách ghi, trigger hay hàm duyệt,
-- nên Quản trị hệ thống không ghi / sửa / duyệt thu chi, không duyệt văn bản cấp Chủ đầu tư,
-- không quản lý đội tuyển sinh.
-- =====================================================================

create or replace function app.is_admin_viewer() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(app.my_role() = 'admin', false)
$$;

-- Các bảng Chủ đầu tư đọc toàn bộ (owner_read) + tài chính, tuyển sinh, trình duyệt văn bản
do $$
declare t text;
begin
  foreach t in array array['school_levels','academic_years','departments','grades','staff','profiles','classes',
    'teaching_assignments','students','student_notes','guardians','student_guardians','enrollments',
    'attendance_sessions','attendance_records','announcements','events','tasks','task_updates','documents',
    'menus','audit_logs','app_settings',
    'finance_categories','finance_entries',
    'admission_leads','admission_activities','admission_credits',
    'doc_approvals','doc_approval_steps']
  loop
    execute format('drop policy if exists admin_view_read on public.%I', t);
    execute format('create policy admin_view_read on public.%I for select to authenticated using (app.is_admin_viewer())', t);
  end loop;
end $$;

-- Tệp tài liệu và tệp đính kèm văn bản trình duyệt
drop policy if exists documents_admin_view_read on storage.objects;
create policy documents_admin_view_read on storage.objects for select to authenticated
  using (bucket_id = 'documents' and app.is_admin_viewer());
