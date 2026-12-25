-- =====================================================================
-- 0028 — Mở hệ thống đến cấp THPT (lớp 10–12), chừa sẵn cấp Đại học
--  1. Tách hai công tắc của cấp học:
--       is_active         = dùng trong Cổng quản trị (lớp, học sinh, tài chính, khảo thí…)
--       public_admission  = hiện trên form đăng ký công khai (chỉ bật khi trường xác nhận được tuyển sinh)
--  2. Bật THPT trong Cổng quản trị, CHƯA hiện ra form công khai. Thêm tổ "Khối THPT".
--  3. Khai báo cấp Đại học ở trạng thái tắt, chưa có khối.
--  4. Khảo thí: môn học lớp 10–12 theo Chương trình GDPT 2018 (TT 32/2018, sửa đổi bởi TT 13/2022).
--     Mạch nội dung là BẢN NHÁP để chuyên môn đối chiếu; sửa được ở trang Chương trình.
-- Không xóa, không đổi dữ liệu học sinh, lớp hay chương trình đã có.
-- Rollback: supabase/rollback/0028_thpt_levels.down.sql
-- =====================================================================

-- ---------- 1. Hai công tắc ----------
alter table public.school_levels add column public_admission boolean not null default false;
comment on column public.school_levels.public_admission is 'Hiện khối của cấp này trên form đăng ký tuyển sinh công khai. Chỉ bật khi nhà trường xác nhận được phép tuyển sinh.';
-- Giữ nguyên những gì form công khai đang hiện
update public.school_levels set public_admission = is_active;

create or replace function public.admission_public_options()
returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'grades', coalesce((select jsonb_agg(jsonb_build_object('id', g.id, 'name', g.name, 'level', sl.name) order by sl.sort_order, g.grade_number)
                        from public.grades g join public.school_levels sl on sl.id = g.level_id where sl.is_active and sl.public_admission), '[]'::jsonb),
    'programs', coalesce((select jsonb_agg(jsonb_build_object('id', p.id, 'name', p.name, 'description', p.description, 'tuition_note', p.tuition_note) order by p.sort_order, p.name)
                          from public.admission_programs p where p.is_active), '[]'::jsonb)
  )
$$;

-- ---------- 2. THPT và 3. Đại học ----------
update public.school_levels set is_active = true where code = 'THPT';
insert into public.departments(code, name, level_id)
  select 'THPT', 'Khối THPT', id from public.school_levels where code = 'THPT'
  on conflict (code) do nothing;
insert into public.school_levels(code, name, is_active, sort_order) values ('DH', 'Đại học', false, 4)
  on conflict (code) do nothing;

alter table public.staff_private add column periods_high int;
comment on column public.staff_private.periods_high is 'Số tiết dạy cấp THPT';

-- ---------- 4. Khảo thí ----------
comment on column public.exam_subjects.strands is 'Mạch nội dung theo cấp {"TH":[],"THCS":[],"THPT":[]} hoặc riêng từng khối {"10":[],"11":[],"12":[]}; khối được ưu tiên';

update public.exam_subjects s set grade_to = 12, strands = s.strands || x.st
from (values
  ('toan', '{"THPT":["Đại số và một số yếu tố Giải tích","Hình học và Đo lường","Thống kê và Xác suất"]}'::jsonb),
  ('ngu_van', '{"THPT":["Đọc","Viết","Nói và nghe"]}'),
  ('tieng_anh', '{"THPT":["Nghe","Nói","Đọc","Viết"]}'),
  ('tin_hoc', '{"THPT":["Máy tính và xã hội tri thức","Mạng máy tính và Internet","Tổ chức lưu trữ, tìm kiếm và trao đổi thông tin","Đạo đức, pháp luật và văn hóa trong môi trường số","Ứng dụng tin học","Giải quyết vấn đề với sự trợ giúp của máy tính","Hướng nghiệp với tin học"]}'),
  ('cong_nghe', '{"THPT":["Kiến thức công nghệ","Thực hành, vận dụng"]}'),
  ('gdtc', '{"THPT":["Vận động cơ bản","Thể thao tự chọn"]}'),
  ('am_nhac', '{"THPT":["Hát, nghe nhạc","Đọc nhạc, nhạc cụ","Lí thuyết và thường thức âm nhạc"]}'),
  ('mi_thuat', '{"THPT":["Mĩ thuật tạo hình","Mĩ thuật ứng dụng"]}'),
  ('hdtn', '{"THPT":["Hướng vào bản thân","Hướng đến xã hội","Hướng đến tự nhiên","Hướng nghiệp"]}'),
  ('gddp', '{"THPT":["Lịch sử, văn hóa địa phương","Địa lí, kinh tế, hướng nghiệp địa phương","Chính trị, xã hội, môi trường địa phương"]}')
) x(code, st) where s.code = x.code;

insert into public.exam_subjects(code, name, aliases, grade_from, grade_to, scored, strands, sort_order) values
('vat_li', 'Vật lí', '{"Vật lý",Lý,Lí}', 10, 12, true, '{"10":["Động học","Động lực học","Công, năng lượng, công suất","Động lượng","Chuyển động tròn","Biến dạng của vật rắn"],"11":["Trường hấp dẫn","Dao động","Sóng","Trường điện","Dòng điện, mạch điện"],"12":["Vật lí nhiệt","Khí lí tưởng","Trường từ","Vật lí hạt nhân và phóng xạ"]}', 18),
('hoa_hoc', 'Hóa học', '{"Hoá học",Hóa,Hoá}', 10, 12, true, '{"10":["Cấu tạo nguyên tử","Bảng tuần hoàn các nguyên tố hóa học","Liên kết hóa học","Phản ứng oxi hóa – khử","Năng lượng hóa học","Tốc độ phản ứng hóa học","Nguyên tố nhóm VIIA"],"11":["Cân bằng hóa học","Nitrogen và sulfur","Đại cương về hóa học hữu cơ","Hydrocarbon","Dẫn xuất halogen – Alcohol – Phenol","Hợp chất carbonyl – Carboxylic acid"],"12":["Ester – Lipid","Carbohydrate","Hợp chất chứa nitrogen","Polymer","Pin điện và điện phân","Đại cương về kim loại","Nguyên tố nhóm IA và nhóm IIA","Kim loại chuyển tiếp dãy thứ nhất và phức chất"]}', 19),
('sinh_hoc', 'Sinh học', '{Sinh}', 10, 12, true, '{"10":["Các cấp độ tổ chức của thế giới sống","Sinh học tế bào","Sinh học vi sinh vật và virus"],"11":["Trao đổi chất và chuyển hóa năng lượng ở sinh vật","Cảm ứng ở sinh vật","Sinh trưởng và phát triển ở sinh vật","Sinh sản ở sinh vật"],"12":["Di truyền học","Tiến hóa","Sinh thái học và môi trường"]}', 20),
('lich_su', 'Lịch sử', '{Sử}', 10, 12, true, '{"10":["Lịch sử và Sử học","Vai trò của Sử học","Một số nền văn minh thế giới thời cổ – trung đại","Các cuộc cách mạng công nghiệp trong lịch sử thế giới","Văn minh Đông Nam Á thời cổ – trung đại","Một số nền văn minh trên đất nước Việt Nam (trước năm 1858)","Cộng đồng các dân tộc Việt Nam"],"11":["Cách mạng tư sản và sự phát triển của chủ nghĩa tư bản","Chủ nghĩa xã hội từ năm 1917 đến nay","Quá trình giành độc lập dân tộc của các quốc gia Đông Nam Á","Chiến tranh bảo vệ Tổ quốc và chiến tranh giải phóng dân tộc (trước Cách mạng tháng Tám năm 1945)","Một số cuộc cải cách lớn trong lịch sử Việt Nam (trước năm 1858)","Lịch sử bảo vệ chủ quyền, các quyền và lợi ích hợp pháp của Việt Nam ở Biển Đông"],"12":["Thế giới trong và sau Chiến tranh lạnh","ASEAN: Những chặng đường lịch sử","Cách mạng tháng Tám năm 1945 và các cuộc chiến tranh giải phóng, bảo vệ Tổ quốc","Công cuộc Đổi mới ở Việt Nam từ năm 1986 đến nay","Lịch sử đối ngoại của Việt Nam thời cận – hiện đại","Hồ Chí Minh trong lịch sử Việt Nam"]}', 21),
('dia_li', 'Địa lí', '{"Địa lý",Địa}', 10, 12, true, '{"10":["Địa lí tự nhiên","Địa lí kinh tế – xã hội"],"11":["Một số vấn đề về kinh tế – xã hội thế giới","Địa lí khu vực và quốc gia"],"12":["Địa lí tự nhiên Việt Nam","Địa lí dân cư Việt Nam","Địa lí các ngành kinh tế Việt Nam","Địa lí các vùng kinh tế Việt Nam"]}', 22),
('gdktpl', 'Giáo dục kinh tế và pháp luật', '{GDKTPL,"GDKT&PL","Kinh tế và pháp luật"}', 10, 12, true, '{"THPT":["Giáo dục kinh tế","Giáo dục pháp luật"]}', 23),
('gdqpan', 'Giáo dục quốc phòng và an ninh', '{GDQPAN,"GDQP&AN","Quốc phòng và an ninh"}', 10, 12, true, '{"THPT":["Kiến thức chung về quốc phòng và an ninh","Kĩ năng quân sự"]}', 24)
on conflict (code) do nothing;

-- p_new_grades_only = true: chỉ thêm các khối mà năm đó chưa có chương trình nào
create or replace function app.exam_seed_year(p_year uuid, p_new_grades_only boolean) returns int
language plpgsql security definer set search_path = '' as $$
declare r record; v uuid; n int := 0;
begin
  insert into public.exam_year_plans(academic_year_id) values (p_year) on conflict do nothing;
  for r in select s.code, g.grade_number,
             coalesce(s.strands -> g.grade_number::text, s.strands -> g.level_code) st
           from public.exam_subjects s join (
             select distinct gr.grade_number, l.code level_code from public.grades gr join public.school_levels l on l.id = gr.level_id
             where l.is_active and (not p_new_grades_only or not exists (
               select 1 from public.exam_programs p where p.academic_year_id = p_year and p.grade_number = gr.grade_number))) g
             on g.grade_number between s.grade_from and s.grade_to
           where s.is_active loop
    v := null;
    insert into public.exam_programs(academic_year_id, subject_code, grade_number) values (p_year, r.code, r.grade_number)
      on conflict (academic_year_id, subject_code, grade_number) do nothing returning id into v;
    if v is not null then
      n := n + 1;
      insert into public.exam_outcomes(program_id, title, position)
        select v, x.title, x.ord from jsonb_array_elements_text(coalesce(r.st, '[]'::jsonb)) with ordinality x(title, ord);
    end if;
  end loop;
  return n;
end $$;
revoke all on function app.exam_seed_year(uuid, boolean) from public, anon, authenticated;

create or replace function app.exam_seed_year(p_year uuid) returns int
language sql security definer set search_path = '' as $$ select app.exam_seed_year(p_year, false) $$;

-- Chép từ năm trước: khối mới mở (năm trước chưa có) được thêm từ bộ môn học chuẩn
create or replace function public.exam_init_year(p_year uuid, p_from uuid default null) returns int
language plpgsql security definer set search_path = '' as $$
declare r record; v uuid; n int := 0;
begin
  if not app.can_exam_manage() then raise exception 'Bạn không có quyền tạo chương trình năm học'; end if;
  if p_from is null then return app.exam_seed_year(p_year); end if;
  if p_from = p_year then raise exception 'Hãy chọn năm nguồn khác năm đích'; end if;
  insert into public.exam_year_plans(academic_year_id, legal_basis, requirements, kpi_mastery_pct, kpi_pass_rate, kpi_avg_pct)
    select p_year, legal_basis, requirements, kpi_mastery_pct, kpi_pass_rate, kpi_avg_pct from public.exam_year_plans where academic_year_id = p_from
    on conflict do nothing;
  for r in select * from public.exam_programs where academic_year_id = p_from loop
    v := null;
    insert into public.exam_programs(academic_year_id, subject_code, grade_number, requirements, kpi_mastery_pct, kpi_pass_rate, kpi_avg_pct)
      values (p_year, r.subject_code, r.grade_number, r.requirements, r.kpi_mastery_pct, r.kpi_pass_rate, r.kpi_avg_pct)
      on conflict (academic_year_id, subject_code, grade_number) do nothing returning id into v;
    if v is not null then
      n := n + 1;
      insert into public.exam_outcomes(program_id, title, detail, weight, position)
        select v, o.title, o.detail, o.weight, o.position from public.exam_outcomes o where o.program_id = r.id;
    end if;
  end loop;
  return n + app.exam_seed_year(p_year, true);
end $$;
