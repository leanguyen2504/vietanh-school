-- =====================================================================
-- Quản trị hệ thống có quyền NGANG Chủ đầu tư (14/12/2026, theo yêu cầu của Chủ đầu tư)
-- Thay cho chế độ "chỉ xem" của migration 0016.
-- Mọi chỗ kiểm tra app.is_owner() / app.is_role('owner', ...) giờ cũng nhận Quản trị hệ thống:
-- ghi, duyệt thu chi; duyệt văn bản cấp Chủ đầu tư; quản lý đội tuyển sinh, chương trình, chỉ tiêu, mức thưởng;
-- sửa giá nguyên liệu, mức thu suất ăn.
-- =====================================================================

-- Quản trị hệ thống được coi như Chủ đầu tư; Chủ đầu tư và Quản trị hệ thống được coi như Ban Giám hiệu
create or replace function app.is_role(variadic roles public.app_role[]) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(
    app.my_role() = any(roles)
    or (app.my_role() in ('owner', 'admin') and 'principal'::public.app_role = any(roles))
    or (app.my_role() = 'admin' and 'owner'::public.app_role = any(roles)),
  false)
$$;

create or replace function app.is_owner() returns boolean
language sql stable security definer set search_path = '' as $$
  select app.is_role('owner')
$$;

-- Trình duyệt văn bản: Quản trị hệ thống duyệt được cấp BGH và cấp Chủ đầu tư
create or replace function app.doc_can_act_level(p_level text, p_dept uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(case p_level
    when 'head' then app.my_role() = 'head' and p_dept is not null and app.my_department_id() = p_dept
    when 'principal' then app.my_role() in ('principal', 'owner', 'admin')
    when 'owner' then app.my_role() in ('owner', 'admin')
    else false end, false)
$$;

create or replace function app.can_view_doc_approval(p_submitter uuid, p_dept uuid, p_chain text[]) returns boolean
language sql stable security definer set search_path = '' as $$
  select app.is_staff() and (
    p_submitter = auth.uid()
    or app.my_role() in ('principal', 'owner', 'admin')
    or ('head' = any(p_chain) and app.doc_can_act_level('head', p_dept))
  )
$$;

-- Giá nguyên liệu, mức thu suất ăn: Quản trị hệ thống sửa được như Chủ đầu tư
create or replace function app.can_edit_food_cost() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(app.my_role() in ('owner', 'admin', 'accountant', 'health')
    or (app.is_staff() and app.my_department_code() in ('BTB', 'KT')), false)
$$;
