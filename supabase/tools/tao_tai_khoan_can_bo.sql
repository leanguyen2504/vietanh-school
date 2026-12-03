-- Tạo tài khoản đăng nhập cho cán bộ đã có email công việc (staff.work_email)
-- Chạy trong Supabase > SQL Editor. Chạy lại nhiều lần cũng an toàn:
-- chỉ tạo cho người có work_email, chưa có tài khoản liên kết và email chưa được dùng.
-- Mỗi người nhận một mật khẩu tạm ngẫu nhiên; lần đăng nhập đầu hệ thống buộc tự đổi mật khẩu.
-- Kết quả cuối là bảng mật khẩu tạm: chỉ hiển thị MỘT LẦN, hãy lưu lại và gửi riêng cho từng người.
-- Vai trò gán theo chức vụ (đổi lại được trong Cấu hình > Tài khoản).

create temp table if not exists _tai_khoan_moi (ma text, ho_ten text, email text, vai_tro text, mat_khau_tam text);
truncate _tai_khoan_moi;

do $$
declare
  s record;
  uid uuid;
  pw text;
  r public.app_role;
  alphabet text := 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKMNPQRSTUVWXYZ23456789';
begin
  for s in
    select st.id, st.code, st.full_name, lower(trim(st.work_email)) as email, coalesce(st.position, '') as position,
           coalesce(d.name, '') as dept
    from public.staff st
    left join public.departments d on d.id = st.department_id
    where not st.is_demo and st.status = 'working'
      and nullif(trim(st.work_email), '') is not null
      and not exists (select 1 from public.profiles p where p.staff_id = st.id)
      and not exists (select 1 from auth.users u where lower(u.email) = lower(trim(st.work_email)))
    order by st.code
  loop
    r := case
      when s.position ilike '%đầu tư%' then 'owner'
      when s.position ilike '%hiệu trưởng%' or s.position ilike '%phó ht%' or s.dept = 'Ban Giám hiệu' then 'principal'
      when s.position ilike '%kế toán%' then 'accountant'
      when s.position ilike 'GV%' or s.position ilike '%giáo viên%' or s.position ilike '%chủ nhiệm%' then 'teacher'
      when s.dept ilike '%bếp%' then 'health'
      else 'office'
    end;
    pw := (select string_agg(substr(alphabet, 1 + (get_byte(b, i) % length(alphabet)), 1), '')
           from (select extensions.gen_random_bytes(10) as b) x, generate_series(0, 9) i);
    uid := gen_random_uuid();
    insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
      raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
      confirmation_token, email_change, email_change_token_new, recovery_token)
    values ('00000000-0000-0000-0000-000000000000', uid, 'authenticated', 'authenticated', s.email,
      extensions.crypt(pw, extensions.gen_salt('bf')), now(),
      '{"provider":"email","providers":["email"]}',
      jsonb_build_object('full_name', s.full_name, 'must_change_password', true), now(), now(),
      '', '', '', '');
    insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
    values (gen_random_uuid(), uid, uid::text,
      jsonb_build_object('sub', uid::text, 'email', s.email, 'email_verified', true), 'email', now(), now(), now());
    update public.profiles set role = r, is_active = true, staff_id = s.id, full_name = s.full_name, email = s.email
    where id = uid;
    insert into _tai_khoan_moi values (s.code, s.full_name, s.email, r::text, pw);
  end loop;
end $$;

select * from _tai_khoan_moi order by ma;
