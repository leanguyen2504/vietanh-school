-- Hoàn tác 0025 + 0026: đóng mọi quyền truy cập khảo thí. KHÔNG xóa bảng, dữ liệu. Chạy sau 0027_exam_quality.down.sql.
revoke all on public.exam_access, public.exam_frameworks, public.exams, public.exam_sections, public.exam_questions, public.exam_attempts, public.exam_answers from authenticated;
