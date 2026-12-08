-- =====================================================================
-- 0018 · Tuyển dụng theo năm học + định hướng mở THPT năm học 2027-2028
-- - Tin tuyển dụng có cột Năm học (ví dụ 2027-2028), website lọc được theo năm học.
-- - Mở thêm năm học 2025-2026 (đã qua, lưu trữ) và 2027-2028 (chuẩn bị) trong danh sách năm học.
-- - Đăng tuyển giáo viên THPT 2027-2028: Tiếng Anh, Mỹ thuật, Âm nhạc, Thể dục, nhận hồ sơ đến 31/12/2026
--   (chỉ đạo của anh Nguyễn Hải Phòng, nhóm NEW VAS ngày 07/12/2026).
-- - Các vị trí THPT khác để "Bản nháp" chờ Ban Giám hiệu / Chủ đầu tư duyệt rồi mới đăng.
-- Chạy lại an toàn.
-- =====================================================================

alter table public.job_postings
  add column if not exists academic_year text;
do $$ begin
  alter table public.job_postings add constraint job_postings_academic_year_check
    check (academic_year is null or academic_year ~ '^[0-9]{4}-[0-9]{4}$');
exception when duplicate_object then null; end $$;

-- Tin đăng trước đây là cho năm học 2026-2027
update public.job_postings set academic_year = '2026-2027' where academic_year is null and slug is not null and slug not like '%thpt%';

-- ---------- Năm học ----------
insert into public.academic_years (name, start_date, end_date, status)
select v.name, v.s::date, v.e::date, v.st::public.year_status
from (values
  ('2025-2026', '2025-08-01', '2026-05-31', 'archived'),
  ('2027-2028', '2027-08-01', '2028-05-31', 'draft')
) as v(name, s, e, st)
where not exists (select 1 from public.academic_years y where y.name = v.name);

-- ---------- Hàm công khai cho website: thêm Năm học ----------
drop function if exists public.site_jobs();
create function public.site_jobs()
returns table (slug text, title text, category text, quantity int, employment_type text, salary text, work_location text,
               subject text, school_level text, work_mode text, academic_year text, deadline date, published_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select j.slug, j.title, j.category, j.quantity, j.employment_type, j.salary, j.work_location,
         j.subject, j.school_level, j.work_mode, j.academic_year, j.deadline, j.published_at
  from public.job_postings j
  where j.status = 'open' and j.slug is not null
    and (j.deadline is null or j.deadline >= (now() at time zone 'Asia/Ho_Chi_Minh')::date)
  order by j.academic_year desc nulls last, j.published_at desc
  limit 100
$$;

drop function if exists public.site_job(text);
create function public.site_job(p_slug text)
returns table (slug text, title text, category text, quantity int, employment_type text, salary text, work_location text,
               subject text, school_level text, work_mode text, academic_year text,
               description text, requirements text, benefits text, how_to_apply text, deadline date, published_at timestamptz, is_open boolean)
language sql stable security definer set search_path = '' as $$
  select j.slug, j.title, j.category, j.quantity, j.employment_type, j.salary, j.work_location,
         j.subject, j.school_level, j.work_mode, j.academic_year,
         j.description, j.requirements, j.benefits, j.how_to_apply, j.deadline, j.published_at,
         j.status = 'open' and (j.deadline is null or j.deadline >= (now() at time zone 'Asia/Ho_Chi_Minh')::date)
  from public.job_postings j
  where j.slug = left(coalesce(p_slug, ''), 120) and j.status in ('open', 'closed')
$$;

revoke all on function public.site_jobs(), public.site_job(text) from public;
grant execute on function public.site_jobs(), public.site_job(text) to anon, authenticated;

-- ---------- Tin THPT năm học 2027-2028 ----------
-- Đang tuyển (hiện trên website): 4 môn theo chỉ đạo.
-- Bản nháp (chờ duyệt, chưa hiện trên website): các môn THPT còn lại và vị trí quản lý chuyên môn.
insert into public.job_postings
  (slug, title, category, subject, school_level, academic_year, employment_type, salary, work_location, work_mode,
   description, requirements, benefits, how_to_apply, deadline, status, published_at)
select
  case when v.open then v.slug end,
  v.title, v.category, v.subject, 'THPT', '2027-2028', 'Toàn thời gian', 'Thỏa thuận',
  'Hệ thống Giáo dục Việt-Anh, 751 Nguyễn Văn Linh, Hải Phòng', 'Trực tiếp',
  '- Nhà trường định hướng mở cấp Trung học phổ thông từ năm học 2027-2028 và tuyển trước đội ngũ giáo viên' || E'\n' || v.duty,
  v.req,
  '- Mức lương và chế độ cụ thể trao đổi trực tiếp khi phỏng vấn' || E'\n' ||
  '- Được tham gia xây dựng chương trình THPT ngay từ năm đầu tiên' || E'\n' ||
  '- Môi trường làm việc thân thiện, được bồi dưỡng chuyên môn thường xuyên',
  '- Điền form ứng tuyển ngay trên trang này, nhà trường sẽ liên hệ lại' || E'\n' ||
  '- Hoặc gửi CV về email hethonggiaoducvas@gmail.com' || E'\n' ||
  '- Hotline: 0904 399 929',
  case when v.open then date '2026-12-31' end,
  (case when v.open then 'open' else 'draft' end)::public.job_status,
  case when v.open then now() end
from (values
  (true,  'giao-vien-tieng-anh-thpt-2027-2028', 'Giáo viên Tiếng Anh THPT (năm học 2027-2028)', 'Giáo viên', 'Tiếng Anh',
   '- Giảng dạy Tiếng Anh cho học sinh THPT theo chương trình GDPT 2018 và chương trình tăng cường của nhà trường' || E'\n' || '- Bồi dưỡng học sinh thi chứng chỉ quốc tế (IELTS, Cambridge) và học sinh giỏi',
   '- Tốt nghiệp đại học sư phạm Tiếng Anh hoặc ngôn ngữ Anh kèm chứng chỉ bồi dưỡng nghiệp vụ sư phạm' || E'\n' || '- Ưu tiên có IELTS 7.0 trở lên hoặc tương đương, có kinh nghiệm dạy THPT'),
  (true,  'giao-vien-my-thuat-thpt-2027-2028', 'Giáo viên Mỹ thuật THPT (năm học 2027-2028)', 'Giáo viên', 'Mỹ thuật',
   '- Giảng dạy Mỹ thuật cho học sinh THPT' || E'\n' || '- Phụ trách câu lạc bộ mỹ thuật, trang trí sự kiện và triển lãm của nhà trường',
   '- Tốt nghiệp đại học sư phạm Mỹ thuật hoặc chuyên ngành mỹ thuật kèm chứng chỉ bồi dưỡng nghiệp vụ sư phạm' || E'\n' || '- Sáng tạo, yêu trẻ'),
  (true,  'giao-vien-am-nhac-thpt-2027-2028', 'Giáo viên Âm nhạc THPT (năm học 2027-2028)', 'Giáo viên', 'Âm nhạc',
   '- Giảng dạy Âm nhạc cho học sinh THPT' || E'\n' || '- Phụ trách câu lạc bộ âm nhạc, văn nghệ và các chương trình biểu diễn của nhà trường',
   '- Tốt nghiệp đại học sư phạm Âm nhạc hoặc chuyên ngành âm nhạc kèm chứng chỉ bồi dưỡng nghiệp vụ sư phạm' || E'\n' || '- Sử dụng thành thạo ít nhất một nhạc cụ'),
  (true,  'giao-vien-the-duc-thpt-2027-2028', 'Giáo viên Thể dục THPT (năm học 2027-2028)', 'Giáo viên', 'Giáo dục thể chất',
   '- Giảng dạy Giáo dục thể chất cho học sinh THPT' || E'\n' || '- Phụ trách câu lạc bộ thể thao, hội khỏe Phù Đổng và các giải đấu',
   '- Tốt nghiệp đại học sư phạm Giáo dục thể chất hoặc chuyên ngành phù hợp kèm chứng chỉ bồi dưỡng nghiệp vụ sư phạm' || E'\n' || '- Sức khỏe tốt, năng động'),
  (false, null, 'Giáo viên Toán THPT (năm học 2027-2028)', 'Giáo viên', 'Toán',
   '- Giảng dạy Toán THPT, ôn thi tốt nghiệp THPT và bồi dưỡng học sinh giỏi',
   '- Tốt nghiệp đại học sư phạm Toán hoặc chuyên ngành phù hợp kèm chứng chỉ bồi dưỡng nghiệp vụ sư phạm'),
  (false, null, 'Giáo viên Ngữ văn THPT (năm học 2027-2028)', 'Giáo viên', 'Ngữ văn',
   '- Giảng dạy Ngữ văn THPT, ôn thi tốt nghiệp THPT và bồi dưỡng học sinh giỏi',
   '- Tốt nghiệp đại học sư phạm Ngữ văn hoặc chuyên ngành phù hợp kèm chứng chỉ bồi dưỡng nghiệp vụ sư phạm'),
  (false, null, 'Giáo viên Vật lý THPT (năm học 2027-2028)', 'Giáo viên', 'Vật lý',
   '- Giảng dạy Vật lý THPT', '- Tốt nghiệp đại học sư phạm Vật lý hoặc chuyên ngành phù hợp'),
  (false, null, 'Giáo viên Hóa học THPT (năm học 2027-2028)', 'Giáo viên', 'Hóa học',
   '- Giảng dạy Hóa học THPT', '- Tốt nghiệp đại học sư phạm Hóa học hoặc chuyên ngành phù hợp'),
  (false, null, 'Giáo viên Sinh học THPT (năm học 2027-2028)', 'Giáo viên', 'Sinh học',
   '- Giảng dạy Sinh học THPT', '- Tốt nghiệp đại học sư phạm Sinh học hoặc chuyên ngành phù hợp'),
  (false, null, 'Giáo viên Lịch sử THPT (năm học 2027-2028)', 'Giáo viên', 'Lịch sử',
   '- Giảng dạy Lịch sử THPT', '- Tốt nghiệp đại học sư phạm Lịch sử hoặc chuyên ngành phù hợp'),
  (false, null, 'Giáo viên Địa lý THPT (năm học 2027-2028)', 'Giáo viên', 'Địa lý',
   '- Giảng dạy Địa lý THPT', '- Tốt nghiệp đại học sư phạm Địa lý hoặc chuyên ngành phù hợp'),
  (false, null, 'Giáo viên Giáo dục kinh tế và pháp luật THPT (năm học 2027-2028)', 'Giáo viên', 'Giáo dục kinh tế và pháp luật',
   '- Giảng dạy Giáo dục kinh tế và pháp luật THPT', '- Tốt nghiệp đại học sư phạm Giáo dục chính trị, Giáo dục công dân hoặc chuyên ngành phù hợp'),
  (false, null, 'Giáo viên Tin học THPT (năm học 2027-2028)', 'Giáo viên', 'Tin học',
   '- Giảng dạy Tin học THPT, phụ trách phòng máy', '- Tốt nghiệp đại học sư phạm Tin học hoặc công nghệ thông tin kèm chứng chỉ nghiệp vụ sư phạm'),
  (false, null, 'Giáo viên Giáo dục quốc phòng và an ninh THPT (năm học 2027-2028)', 'Giáo viên', 'Giáo dục quốc phòng và an ninh',
   '- Giảng dạy Giáo dục quốc phòng và an ninh THPT', '- Tốt nghiệp đại học sư phạm Giáo dục quốc phòng và an ninh hoặc chuyên ngành phù hợp'),
  (false, null, 'Tổ trưởng chuyên môn THPT (năm học 2027-2028)', 'Giáo viên', 'Quản lý chuyên môn',
   '- Xây dựng kế hoạch giáo dục, phân phối chương trình THPT' || E'\n' || '- Dẫn dắt tổ chuyên môn, dự giờ, bồi dưỡng giáo viên',
   '- Tối thiểu 5 năm dạy THPT, từng làm tổ trưởng hoặc tổ phó chuyên môn'),
  (false, null, 'Cán bộ tư vấn tuyển sinh THPT (năm học 2027-2028)', 'Nhân viên văn phòng', null,
   '- Tư vấn phụ huynh, học sinh lớp 9 về chương trình THPT của nhà trường' || E'\n' || '- Tổ chức ngày hội tuyển sinh, chăm sóc hồ sơ đăng ký',
   '- Tốt nghiệp cao đẳng trở lên, giao tiếp tốt, ưu tiên có kinh nghiệm tuyển sinh hoặc chăm sóc khách hàng')
) as v(open, slug, title, category, subject, duty, req)
where not exists (select 1 from public.job_postings j where j.title = v.title);
