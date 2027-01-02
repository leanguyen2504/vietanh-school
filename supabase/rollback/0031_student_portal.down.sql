-- Hoàn tác 0031. Cách nhẹ nhất là tắt cổng: update public.app_settings set value = 'false' where key = 'student_portal_enabled';
-- Tệp này chỉ gỡ hàm, GIỮ LẠI 4 bảng và dữ liệu (tài khoản, đăng ký, tin nhắn của học sinh); RLS vẫn đóng với học sinh.
update public.app_settings set value = 'false'::jsonb where key = 'student_portal_enabled';
drop function if exists public.student_me(), public.student_offerings(), public.student_register(uuid), public.student_cancel(uuid),
  public.student_thread(uuid), public.student_unread(), public.student_send(uuid, text),
  public.study_registration_decide(uuid, text), public.staff_reply_student(uuid, text);
drop function if exists app.require_student(), app.my_student_id(), app.staff_teaches_student(uuid, uuid);
