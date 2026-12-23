-- Hoàn tác 0027: đóng phòng thi, gỡ hàm / view / trigger và mọi quyền truy cập. KHÔNG xóa bảng, cột, dữ liệu.
update public.app_settings set value = 'false'::jsonb where key = 'exam_room_open';
drop view if exists public.exam_v_teacher, public.exam_v_class, public.exam_v_student, public.exam_v_outcome, public.exam_v_program;
drop function if exists public.exam_ticket_submit(text), public.exam_ticket_save(text, uuid, jsonb), public.exam_ticket_open(text, boolean),
  public.exam_grade(uuid, jsonb, text), public.exam_regrade(uuid), public.exam_issue_class_tickets(uuid, uuid), public.exam_issue_staff_tickets(uuid, uuid[]),
  public.exam_start_paper(uuid), public.exam_close_session(uuid), public.exam_init_year(uuid, uuid), public.exam_clone(uuid, uuid);
drop trigger if exists exam_year_plans_guard on public.exam_year_plans;
drop trigger if exists exam_programs_guard on public.exam_programs;
drop trigger if exists exam_outcomes_guard on public.exam_outcomes;
drop trigger if exists exams_guard on public.exams;
drop trigger if exists exam_questions_guard on public.exam_questions;
drop trigger if exists exam_sections_guard on public.exam_sections;
drop trigger if exists exam_sessions_guard on public.exam_sessions;
drop function if exists app.guard_exam_plan(), app.guard_exam_program(), app.guard_exam_outcome(), app.guard_exam(), app.guard_exam_question(), app.guard_exam_section(), app.guard_exam_session(),
  app.exam_finalize(uuid), app.exam_seed_year(uuid), app.exam_new_code(), app.exam_ip_hash(), app.exam_is_correct(text, jsonb, jsonb), app.exam_norm(text),
  app.exam_year_locked(uuid), app.exam_subject_code(text);
revoke all on public.exam_subjects, public.exam_year_plans, public.exam_programs, public.exam_outcomes, public.exam_sessions, public.exam_tickets, public.exam_ticket_failures from authenticated;
-- Trả lại quyền ghi bài làm của bản 0025 (RLS exam_attempts_write / exam_answers_write vẫn giới hạn người chấm).
-- app.exam_role() giữ bản mới vì chặt hơn bản cũ.
grant insert, update, delete on public.exam_attempts, public.exam_answers to authenticated;
