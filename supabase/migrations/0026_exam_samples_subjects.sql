-- =====================================================================
-- 0026 — Đề mẫu các môn (bản đã chạy trên production ngày 20/12/2026,
-- tên trên production: 0025_exam_samples_subjects; chỉ bỏ email cá nhân). KHÔNG cần chạy lại trên production.
-- Rollback: supabase/rollback/0025_exam_center.down.sql (đề mẫu nằm trong bảng exams)
-- =====================================================================

do $$
declare e uuid; s uuid; owner_id uuid;
  pf jsonb := '[{"key":"A","text":"Chưa đạt","score":0},{"key":"B","text":"Đạt","score":1}]'::jsonb;
  thcs_rules jsonb := '[{"min_pct":80,"label":"Tốt"},{"min_pct":65,"label":"Khá"},{"min_pct":50,"label":"Đạt"},{"min_pct":0,"label":"Chưa đạt"}]'::jsonb;
begin
  owner_id := null; -- bản production gán cho người quản trị khảo thí

  if not exists (select 1 from public.exams where title = 'Mẫu – Kiểm tra Ngữ văn 9 (đọc hiểu + nghị luận)') then
    insert into public.exams(framework_code, title, target, level_code, subject, grade_label, duration_min, pass_pct, level_rules, instructions, status, is_sample, created_by)
    values ('moet_periodic', 'Mẫu – Kiểm tra Ngữ văn 9 (đọc hiểu + nghị luận)', 'student', 'THCS', 'Ngữ văn', 'Lớp 9', 90, 50, thcs_rules,
      'Đề minh hoạ cấu trúc (đọc hiểu trắc nghiệm + viết). Thay bằng đề của tổ Ngữ văn trước khi dùng.', 'draft', true, owner_id) returning id into e;
    insert into public.exam_sections(exam_id, title, skill, position) values (e, 'Phần I – Đọc hiểu', 'Đọc hiểu', 1) returning id into s;
    insert into public.exam_questions(exam_id, section_id, position, kind, prompt, options, answer, points, explanation) values
    (e, s, 1, 'single', 'Câu thơ "Mặt trời xuống biển như hòn lửa" (Huy Cận) sử dụng biện pháp tu từ chủ yếu nào?', '[{"key":"A","text":"So sánh"},{"key":"B","text":"Nhân hoá"},{"key":"C","text":"Hoán dụ"},{"key":"D","text":"Điệp ngữ"}]', '"A"', 1, 'Từ so sánh "như".'),
    (e, s, 2, 'single', 'Từ nào sau đây là từ láy?', '[{"key":"A","text":"xinh xắn"},{"key":"B","text":"bàn ghế"},{"key":"C","text":"sách vở"},{"key":"D","text":"nhà cửa"}]', '"A"', 1, 'Các từ còn lại là từ ghép.');
    insert into public.exam_sections(exam_id, title, skill, position) values (e, 'Phần II – Viết', 'Viết', 2) returning id into s;
    insert into public.exam_questions(exam_id, section_id, position, kind, prompt, points, explanation) values
    (e, s, 3, 'essay', 'Viết đoạn văn nghị luận (khoảng 200 chữ) trình bày suy nghĩ của em về ý nghĩa của tinh thần tự học.', 4,
     'Chấm tay: đúng hình thức đoạn văn (0,5); nêu vấn đề (0,5); giải thích, bàn luận có lí lẽ, dẫn chứng (2); bài học liên hệ (0,5); diễn đạt, chính tả (0,5).');
  end if;

  if not exists (select 1 from public.exams where title = 'Mẫu – Kiểm tra Khoa học tự nhiên (THCS)') then
    insert into public.exams(framework_code, title, target, level_code, subject, grade_label, duration_min, pass_pct, level_rules, instructions, status, is_sample, created_by)
    values ('moet_periodic', 'Mẫu – Kiểm tra Khoa học tự nhiên (THCS)', 'student', 'THCS', 'Khoa học tự nhiên', 'Lớp 8', 45, 50, thcs_rules,
      'Đề minh hoạ gồm câu Vật lí, Hoá học, Sinh học. Thay bằng đề của tổ KHTN trước khi dùng.', 'draft', true, owner_id) returning id into e;
    insert into public.exam_sections(exam_id, title, skill, position) values (e, 'Trắc nghiệm', 'Trắc nghiệm', 1) returning id into s;
    insert into public.exam_questions(exam_id, section_id, position, kind, prompt, options, answer, points) values
    (e, s, 1, 'single', 'Công thức hoá học của nước là:', '[{"key":"A","text":"H2O"},{"key":"B","text":"CO2"},{"key":"C","text":"O2"},{"key":"D","text":"H2O2"}]', '"A"', 1),
    (e, s, 2, 'single', 'Đơn vị đo khối lượng riêng trong hệ SI là:', '[{"key":"A","text":"kg/m³"},{"key":"B","text":"N/m²"},{"key":"C","text":"kg"},{"key":"D","text":"m³"}]', '"A"', 1),
    (e, s, 3, 'true_false', 'Ở người, sự trao đổi khí O2 và CO2 giữa máu và không khí diễn ra ở phổi.', '[]', 'true', 1),
    (e, s, 4, 'short', '1 km bằng bao nhiêu mét? (chỉ ghi số)', '[]', '["1000","1.000","1 000"]', 1);
  end if;

  if not exists (select 1 from public.exams where title = 'Mẫu – Kiểm tra Lịch sử và Địa lí 6') then
    insert into public.exams(framework_code, title, target, level_code, subject, grade_label, duration_min, pass_pct, level_rules, instructions, status, is_sample, created_by)
    values ('moet_periodic', 'Mẫu – Kiểm tra Lịch sử và Địa lí 6', 'student', 'THCS', 'Lịch sử và Địa lí', 'Lớp 6', 45, 50, thcs_rules,
      'Đề minh hoạ. Thay bằng đề của tổ Xã hội trước khi dùng.', 'draft', true, owner_id) returning id into e;
    insert into public.exam_sections(exam_id, title, skill, position) values (e, 'Phân môn Lịch sử', 'Lịch sử', 1) returning id into s;
    insert into public.exam_questions(exam_id, section_id, position, kind, prompt, options, answer, points) values
    (e, s, 1, 'single', 'Nhà nước đầu tiên trong lịch sử Việt Nam là:', '[{"key":"A","text":"Văn Lang"},{"key":"B","text":"Âu Lạc"},{"key":"C","text":"Vạn Xuân"},{"key":"D","text":"Đại Việt"}]', '"A"', 1);
    insert into public.exam_sections(exam_id, title, skill, position) values (e, 'Phân môn Địa lí', 'Địa lí', 2) returning id into s;
    insert into public.exam_questions(exam_id, section_id, position, kind, prompt, options, answer, points) values
    (e, s, 2, 'single', 'Trái Đất tự quay quanh trục theo hướng:', '[{"key":"A","text":"Từ Tây sang Đông"},{"key":"B","text":"Từ Đông sang Tây"},{"key":"C","text":"Từ Bắc xuống Nam"},{"key":"D","text":"Từ Nam lên Bắc"}]', '"A"', 1),
    (e, s, 3, 'true_false', 'Kinh tuyến gốc (0°) đi qua đài thiên văn Grin-uých ở nước Anh.', '[]', 'true', 1);
  end if;

  if not exists (select 1 from public.exams where title = 'Mẫu – Kiểm tra Tiếng Việt 5') then
    insert into public.exams(framework_code, title, target, level_code, subject, grade_label, duration_min, instructions, status, is_sample, created_by)
    values ('moet_periodic', 'Mẫu – Kiểm tra Tiếng Việt 5', 'student', 'TH', 'Tiếng Việt', 'Lớp 5', 40,
      'Tiểu học: bài kiểm tra định kỳ cho điểm thang 10; mức Hoàn thành tốt / Hoàn thành / Chưa hoàn thành của môn do giáo viên kết luận theo TT 27/2020. Đề minh hoạ, thay bằng đề của khối 5.', 'draft', true, owner_id) returning id into e;
    insert into public.exam_sections(exam_id, title, skill, position) values (e, 'Đọc hiểu, luyện từ và câu', 'Đọc', 1) returning id into s;
    insert into public.exam_questions(exam_id, section_id, position, kind, prompt, options, answer, points) values
    (e, s, 1, 'single', 'Từ nào đồng nghĩa với "chăm chỉ"?', '[{"key":"A","text":"siêng năng"},{"key":"B","text":"lười biếng"},{"key":"C","text":"nhanh nhẹn"},{"key":"D","text":"thông minh"}]', '"A"', 1),
    (e, s, 2, 'single', 'Câu "Hoa phượng nở đỏ rực cả sân trường." thuộc kiểu câu nào?', '[{"key":"A","text":"Câu kể"},{"key":"B","text":"Câu hỏi"},{"key":"C","text":"Câu cảm"},{"key":"D","text":"Câu khiến"}]', '"A"', 1);
    insert into public.exam_sections(exam_id, title, skill, position) values (e, 'Viết', 'Viết', 2) returning id into s;
    insert into public.exam_questions(exam_id, section_id, position, kind, prompt, points, explanation) values
    (e, s, 3, 'essay', 'Viết đoạn văn (5–7 câu) tả một cảnh đẹp ở quê hương em.', 3, 'Chấm tay: đủ số câu, đúng chủ đề (1); dùng từ ngữ gợi tả, hình ảnh (1); chính tả, trình bày (1).');
  end if;

  if not exists (select 1 from public.exams where title = 'Mẫu – Kiểm tra Tin học 6') then
    insert into public.exams(framework_code, title, target, level_code, subject, grade_label, duration_min, pass_pct, level_rules, instructions, status, is_sample, created_by)
    values ('moet_periodic', 'Mẫu – Kiểm tra Tin học 6', 'student', 'THCS', 'Tin học', 'Lớp 6', 45, 50, thcs_rules,
      'Đề minh hoạ. Thay bằng đề của tổ Tin học trước khi dùng.', 'draft', true, owner_id) returning id into e;
    insert into public.exam_questions(exam_id, position, kind, prompt, options, answer, points) values
    (e, 1, 'single', '1 byte bằng bao nhiêu bit?', '[{"key":"A","text":"8"},{"key":"B","text":"2"},{"key":"C","text":"10"},{"key":"D","text":"1024"}]', '"A"', 1),
    (e, 2, 'true_false', 'Trình duyệt web là phần mềm dùng để truy cập và xem các trang web.', '[]', 'true', 1);
  end if;

  if not exists (select 1 from public.exams where title = 'Mẫu – Đánh giá Giáo dục thể chất 8 (nhận xét)') then
    insert into public.exams(framework_code, title, target, level_code, subject, grade_label, level_rules, instructions, status, is_sample, created_by)
    values ('moet_periodic', 'Mẫu – Đánh giá Giáo dục thể chất 8 (nhận xét)', 'student', 'THCS', 'Giáo dục thể chất', 'Lớp 8',
      '[{"min_pct":100,"label":"Đạt"},{"min_pct":0,"label":"Chưa đạt"}]'::jsonb,
      'Môn đánh giá bằng nhận xét: giáo viên chọn Đạt / Chưa đạt cho từng yêu cầu và ghi nhận xét. Kết quả "Đạt" khi mọi yêu cầu đều Đạt (sửa ngưỡng ở Thông tin đề nếu tổ quy định khác).', 'draft', true, owner_id) returning id into e;
    insert into public.exam_questions(exam_id, position, kind, prompt, options, points) values
    (e, 1, 'rubric', 'Thực hiện đúng kĩ thuật nội dung kiểm tra (ví dụ: chạy cự li ngắn)', pf, 1),
    (e, 2, 'rubric', 'Ý thức, thái độ tập luyện và tham gia hoạt động', pf, 1);
  end if;
end $$;
