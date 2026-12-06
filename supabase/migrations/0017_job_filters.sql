-- Tìm kiếm và lọc tin tuyển dụng trên website: thêm Môn dạy, Cấp học, Hình thức làm việc (trực tiếp / online / kết hợp).
-- Chạy lại an toàn.

alter table public.job_postings
  add column if not exists subject text check (char_length(subject) <= 80),
  add column if not exists school_level text check (char_length(school_level) <= 60),
  add column if not exists work_mode text check (char_length(work_mode) <= 30);

-- Đổi kiểu trả về nên phải xóa rồi tạo lại hàm
drop function if exists public.site_jobs();
create function public.site_jobs()
returns table (slug text, title text, category text, quantity int, employment_type text, salary text, work_location text,
               subject text, school_level text, work_mode text, deadline date, published_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select j.slug, j.title, j.category, j.quantity, j.employment_type, j.salary, j.work_location,
         j.subject, j.school_level, j.work_mode, j.deadline, j.published_at
  from public.job_postings j
  where j.status = 'open' and j.slug is not null
    and (j.deadline is null or j.deadline >= (now() at time zone 'Asia/Ho_Chi_Minh')::date)
  order by j.published_at desc
  limit 100
$$;

drop function if exists public.site_job(text);
create function public.site_job(p_slug text)
returns table (slug text, title text, category text, quantity int, employment_type text, salary text, work_location text,
               subject text, school_level text, work_mode text,
               description text, requirements text, benefits text, how_to_apply text, deadline date, published_at timestamptz, is_open boolean)
language sql stable security definer set search_path = '' as $$
  select j.slug, j.title, j.category, j.quantity, j.employment_type, j.salary, j.work_location,
         j.subject, j.school_level, j.work_mode,
         j.description, j.requirements, j.benefits, j.how_to_apply, j.deadline, j.published_at,
         j.status = 'open' and (j.deadline is null or j.deadline >= (now() at time zone 'Asia/Ho_Chi_Minh')::date)
  from public.job_postings j
  where j.slug = left(coalesce(p_slug, ''), 120) and j.status in ('open', 'closed')
$$;

revoke all on function public.site_jobs(), public.site_job(text) from public;
grant execute on function public.site_jobs(), public.site_job(text) to anon, authenticated;

-- Điền sẵn cho các tin đã đăng ngày 05/12/2026 (chỉ điền ô còn trống)
update public.job_postings j set
  subject = coalesce(j.subject, v.subject),
  school_level = coalesce(j.school_level, v.school_level),
  work_mode = coalesce(j.work_mode, 'Trực tiếp')
from (values
  ('giao-vien-tieu-hoc', 'Chủ nhiệm, văn hóa Tiểu học', 'Tiểu học'),
  ('giao-vien-toan-thcs', 'Toán', 'THCS'),
  ('giao-vien-ngu-van-thcs', 'Ngữ văn', 'THCS'),
  ('giao-vien-tieng-anh', 'Tiếng Anh', 'Tiểu học và THCS'),
  ('giao-vien-khoa-hoc-tu-nhien-thcs', 'Khoa học tự nhiên', 'THCS'),
  ('giao-vien-lich-su-dia-ly-gdcd-thcs', 'Lịch sử và Địa lý, GDCD', 'THCS'),
  ('giao-vien-tin-hoc-cong-nghe', 'Tin học, Công nghệ', 'Tiểu học và THCS'),
  ('giao-vien-am-nhac-my-thuat', 'Âm nhạc, Mỹ thuật', 'Tiểu học và THCS'),
  ('giao-vien-giao-duc-the-chat', 'Giáo dục thể chất', 'Tiểu học và THCS'),
  ('tro-giang', 'Trợ giảng Tiếng Anh', 'Tiểu học')
) as v(slug, subject, school_level)
where j.slug = v.slug;
