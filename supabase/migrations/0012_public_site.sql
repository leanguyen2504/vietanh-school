-- =====================================================================
-- 0012 · Website truyền thông của trường (site công khai, thư mục site/)
-- Cán bộ soạn và đăng bài trong mục "Website trường" của hệ thống quản trị;
-- bài ở trạng thái "Đã đăng" hiện trên website công khai.
-- Chạy sau 0011. Chạy lại nhiều lần không lỗi.
-- =====================================================================

-- ---------- Bài viết: thêm các cột dùng cho website ----------
alter table public.web_posts
  add column if not exists slug text,
  add column if not exists summary text,
  add column if not exists cover_url text,
  add column if not exists published_at timestamptz,
  add column if not exists pinned boolean not null default false;

do $$ begin
  alter table public.web_posts add constraint web_posts_slug_key unique (slug);
exception when duplicate_table or duplicate_object then null; end $$;
do $$ begin
  alter table public.web_posts add constraint web_posts_slug_check check (slug is null or slug ~ '^[a-z0-9-]{3,120}$');
exception when duplicate_object then null; end $$;
do $$ begin
  alter table public.web_posts add constraint web_posts_summary_check check (summary is null or char_length(summary) <= 500);
exception when duplicate_object then null; end $$;
do $$ begin
  alter table public.web_posts add constraint web_posts_cover_check check (cover_url is null or cover_url ~ '^https?://');
exception when duplicate_object then null; end $$;

create index if not exists web_posts_public_idx on public.web_posts (published_at desc) where status = 'published';

-- Chỉ Quản trị, BGH (và Chủ đầu tư), Văn phòng được đưa bài lên website hoặc sửa bài đã đăng.
-- Người khác vẫn soạn bài, gửi "Chờ duyệt".
create or replace function app.web_post_guard() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if not app.is_role('admin', 'principal', 'office') then
    if new.status = 'published' and (tg_op = 'INSERT' or old.status <> 'published') then
      raise exception 'Chỉ Ban Giám hiệu, Văn phòng hoặc Quản trị được đăng bài lên website';
    end if;
    if tg_op = 'UPDATE' and old.status = 'published' then
      raise exception 'Bài đã đăng chỉ Ban Giám hiệu, Văn phòng hoặc Quản trị được sửa';
    end if;
  end if;
  if new.status = 'published' and new.published_at is null then
    new.published_at := now();
  end if;
  return new;
end $$;
drop trigger if exists web_posts_guard on public.web_posts;
create trigger web_posts_guard before insert or update on public.web_posts
  for each row execute function app.web_post_guard();

-- ---------- Nội dung các trang tĩnh (giới thiệu, liên hệ, tuyển sinh…) ----------
create table if not exists public.site_content (
  key text primary key check (key ~ '^[a-z0-9_]{2,40}$'),
  value text not null default '' check (char_length(value) <= 20000),
  updated_by uuid default auth.uid() references public.profiles(id) on delete set null,
  updated_at timestamptz not null default now()
);
drop trigger if exists site_content_touch on public.site_content;
create trigger site_content_touch before update on public.site_content
  for each row execute function app.touch_updated_at();

alter table public.site_content enable row level security;
grant select on public.site_content to anon, authenticated;
grant insert, update on public.site_content to authenticated;
drop policy if exists site_content_read on public.site_content;
create policy site_content_read on public.site_content for select to anon, authenticated using (true);
drop policy if exists site_content_write on public.site_content;
create policy site_content_write on public.site_content for all to authenticated
  using (app.is_role('admin', 'principal', 'office')) with check (app.is_role('admin', 'principal', 'office'));

-- Thông tin lấy từ Cổng thông tin của trường (th-thcsvietanh.haiphong.edu.vn). Ô trống: nhà trường tự điền trong mục Website trường.
insert into public.site_content(key, value) values
  ('school_name', 'Trường Tiểu học và THCS Việt Anh'),
  ('address', '751 Nguyễn Văn Linh, Vĩnh Niệm, Lê Chân, Hải Phòng'),
  ('phone', '090 439 99 29'),
  ('email', 'hethonggiaoducvas@gmail.com'),
  ('facebook', 'https://www.facebook.com/vietanhschoolhaiphong'),
  ('hero_title', 'Trường Tiểu học và THCS Việt Anh'),
  ('hero_subtitle', ''),
  ('hero_image', 'https://admintruong.haiphong.shieldix.app/UploadImages/config/haiphong/2026/th-thcsvietanh/anh-1_262202684.jpg'),
  ('intro', ''),
  ('mission', ''),
  ('facilities', ''),
  ('achievements', ''),
  ('admissions_info', ''),
  ('office_hours', '')
on conflict (key) do nothing;

-- ---------- Hàm đọc công khai (website gọi bằng khóa công khai, không cần đăng nhập) ----------
create or replace function public.site_posts(p_category text default null, p_limit int default 12, p_offset int default 0)
returns table (slug text, title text, category text, summary text, cover_url text, published_at timestamptz, pinned boolean)
language sql stable security definer set search_path = '' as $$
  select w.slug, w.title, w.category,
         coalesce(nullif(w.summary, ''), left(trim(regexp_replace(regexp_replace(coalesce(w.content, ''), 'https?://\S+', '', 'g'), '\s+', ' ', 'g')), 220)),
         w.cover_url, w.published_at, w.pinned
  from public.web_posts w
  where w.status = 'published' and w.slug is not null and w.published_at <= now()
    and (p_category is null or w.category = p_category)
  order by w.published_at desc
  limit least(greatest(coalesce(p_limit, 12), 1), 50) offset greatest(coalesce(p_offset, 0), 0)
$$;

create or replace function public.site_post_count(p_category text default null)
returns int
language sql stable security definer set search_path = '' as $$
  select count(*)::int from public.web_posts w
  where w.status = 'published' and w.slug is not null and w.published_at <= now()
    and (p_category is null or w.category = p_category)
$$;

create or replace function public.site_post(p_slug text)
returns table (slug text, title text, category text, summary text, content text, cover_url text, published_at timestamptz, updated_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select w.slug, w.title, w.category, w.summary, w.content, w.cover_url, w.published_at, w.updated_at
  from public.web_posts w
  where w.slug = left(coalesce(p_slug, ''), 120) and w.status = 'published' and w.published_at <= now()
$$;

revoke all on function public.site_posts(text, int, int), public.site_post_count(text), public.site_post(text) from public;
grant execute on function public.site_posts(text, int, int), public.site_post_count(text), public.site_post(text) to anon, authenticated;

-- ---------- Kho ảnh công khai cho bài viết ----------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('site-media', 'site-media', true, 5242880, array['image/jpeg', 'image/png', 'image/webp', 'image/gif'])
on conflict (id) do nothing;

drop policy if exists site_media_insert on storage.objects;
create policy site_media_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'site-media' and app.is_staff());
drop policy if exists site_media_delete on storage.objects;
create policy site_media_delete on storage.objects for delete to authenticated
  using (bucket_id = 'site-media' and (owner = auth.uid() or app.is_role('admin', 'principal', 'office')));

-- =====================================================================
-- Tuyển dụng: tin tuyển dụng đăng từ mục "Tuyển dụng" của hệ thống quản trị,
-- hiện trên trang /tuyen-dung của website; ứng viên nộp hồ sơ qua form.
-- =====================================================================
do $$ begin
  create type public.job_status as enum ('draft', 'open', 'closed');
exception when duplicate_object then null; end $$;
do $$ begin
  create type public.job_app_status as enum ('new', 'contacted', 'interview', 'hired', 'rejected');
exception when duplicate_object then null; end $$;

create table if not exists public.job_postings (
  id uuid primary key default gen_random_uuid(),
  slug text unique check (slug is null or slug ~ '^[a-z0-9-]{3,120}$'),
  title text not null check (char_length(title) between 3 and 200),
  category text not null default 'Giáo viên' check (char_length(category) <= 60),
  quantity int check (quantity is null or quantity between 1 and 999),
  employment_type text check (char_length(employment_type) <= 60),
  salary text check (char_length(salary) <= 120),
  work_location text check (char_length(work_location) <= 200),
  description text check (char_length(description) <= 20000),
  requirements text check (char_length(requirements) <= 20000),
  benefits text check (char_length(benefits) <= 20000),
  how_to_apply text check (char_length(how_to_apply) <= 5000),
  deadline date,
  status public.job_status not null default 'draft',
  published_at timestamptz,
  created_by uuid default auth.uid() references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.job_applications (
  id uuid primary key default gen_random_uuid(),
  posting_id uuid references public.job_postings(id) on delete set null,
  position_title text not null check (char_length(position_title) <= 200),
  full_name text not null check (char_length(full_name) between 2 and 120),
  date_of_birth date,
  phone text not null check (phone ~ '^\+?[0-9]{9,12}$'),
  email text check (char_length(email) <= 120),
  experience text check (char_length(experience) <= 3000),
  cv_url text check (cv_url is null or cv_url ~ '^https?://'),
  status public.job_app_status not null default 'new',
  staff_note text check (char_length(staff_note) <= 3000),
  handled_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists job_applications_posting_idx on public.job_applications(posting_id, created_at desc);

drop trigger if exists job_postings_touch on public.job_postings;
create trigger job_postings_touch before update on public.job_postings for each row execute function app.touch_updated_at();
drop trigger if exists job_applications_touch on public.job_applications;
create trigger job_applications_touch before update on public.job_applications for each row execute function app.touch_updated_at();

create or replace function app.job_posting_publish() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.status = 'open' and new.published_at is null then new.published_at := now(); end if;
  return new;
end $$;
drop trigger if exists job_postings_publish on public.job_postings;
create trigger job_postings_publish before insert or update on public.job_postings for each row execute function app.job_posting_publish();

-- Quản trị, BGH (và Chủ đầu tư), Văn phòng quản lý tuyển dụng; hồ sơ ứng viên chỉ những người này xem.
alter table public.job_postings enable row level security;
alter table public.job_applications enable row level security;
revoke all on public.job_postings, public.job_applications from anon;
grant select, insert, update, delete on public.job_postings, public.job_applications to authenticated;
drop policy if exists job_postings_all on public.job_postings;
create policy job_postings_all on public.job_postings for all to authenticated
  using (app.is_role('admin', 'principal', 'office')) with check (app.is_role('admin', 'principal', 'office'));
drop policy if exists job_applications_all on public.job_applications;
create policy job_applications_all on public.job_applications for all to authenticated
  using (app.is_role('admin', 'principal', 'office')) with check (app.is_role('admin', 'principal', 'office'));

-- Danh sách vị trí đang tuyển (website)
create or replace function public.site_jobs()
returns table (slug text, title text, category text, quantity int, employment_type text, salary text, work_location text, deadline date, published_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select j.slug, j.title, j.category, j.quantity, j.employment_type, j.salary, j.work_location, j.deadline, j.published_at
  from public.job_postings j
  where j.status = 'open' and j.slug is not null
    and (j.deadline is null or j.deadline >= (now() at time zone 'Asia/Ho_Chi_Minh')::date)
  order by j.published_at desc
  limit 50
$$;

-- Chi tiết một tin (tin đã đóng vẫn xem được, kèm cờ is_open)
create or replace function public.site_job(p_slug text)
returns table (slug text, title text, category text, quantity int, employment_type text, salary text, work_location text,
               description text, requirements text, benefits text, how_to_apply text, deadline date, published_at timestamptz, is_open boolean)
language sql stable security definer set search_path = '' as $$
  select j.slug, j.title, j.category, j.quantity, j.employment_type, j.salary, j.work_location,
         j.description, j.requirements, j.benefits, j.how_to_apply, j.deadline, j.published_at,
         j.status = 'open' and (j.deadline is null or j.deadline >= (now() at time zone 'Asia/Ho_Chi_Minh')::date)
  from public.job_postings j
  where j.slug = left(coalesce(p_slug, ''), 120) and j.status in ('open', 'closed')
$$;

-- Ứng viên nộp hồ sơ (không cần đăng nhập)
create or replace function public.submit_job_application(
  p_slug text, p_full_name text, p_date_of_birth date, p_phone text, p_email text, p_experience text, p_cv_url text
) returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  job_id uuid;
  job_title text;
  v_phone text := regexp_replace(coalesce(p_phone, ''), '[^0-9+]', '', 'g');
  aid uuid;
begin
  select j.id, j.title into job_id, job_title from public.job_postings j
  where j.slug = left(coalesce(p_slug, ''), 120) and j.status = 'open'
    and (j.deadline is null or j.deadline >= (now() at time zone 'Asia/Ho_Chi_Minh')::date);
  if job_id is null then raise exception 'Vị trí này đã hết hạn nhận hồ sơ'; end if;
  if char_length(trim(coalesce(p_full_name, ''))) < 2 or char_length(p_full_name) > 120 then raise exception 'Cần họ tên ứng viên'; end if;
  if v_phone !~ '^\+?[0-9]{9,12}$' then raise exception 'Số điện thoại không hợp lệ'; end if;
  if char_length(coalesce(p_email, '')) > 120 or char_length(coalesce(p_experience, '')) > 3000 or char_length(coalesce(p_cv_url, '')) > 500 then
    raise exception 'Nội dung quá dài';
  end if;
  if coalesce(p_cv_url, '') <> '' and p_cv_url !~ '^https?://' then raise exception 'Link CV phải bắt đầu bằng http:// hoặc https://'; end if;
  -- Chống gửi trùng trong 1 ngày và giới hạn 200 hồ sơ mỗi giờ
  if exists (select 1 from public.job_applications a where a.posting_id = job_id and a.phone = v_phone and created_at > now() - interval '1 day') then
    return true;
  end if;
  if (select count(*) from public.job_applications where created_at > now() - interval '1 hour') > 200 then
    raise exception 'Hệ thống đang bận, vui lòng thử lại sau';
  end if;

  insert into public.job_applications(posting_id, position_title, full_name, date_of_birth, phone, email, experience, cv_url)
  values (job_id, job_title, trim(p_full_name), p_date_of_birth, v_phone, nullif(trim(coalesce(p_email, '')), ''),
          nullif(trim(coalesce(p_experience, '')), ''), nullif(trim(coalesce(p_cv_url, '')), ''))
  returning id into aid;

  insert into public.notifications(recipient_id, title, body, link, entity, entity_id)
  select p.id, 'Có hồ sơ ứng tuyển mới', trim(p_full_name) || ' ứng tuyển vị trí ' || job_title || '.',
         '/recruitment?tab=applications', 'job_applications', aid::text
  from public.profiles p
  where p.is_active and p.role in ('office', 'principal', 'owner');
  return true;
end $$;

revoke all on function public.site_jobs(), public.site_job(text), public.submit_job_application(text, text, date, text, text, text, text) from public;
grant execute on function public.site_jobs(), public.site_job(text) to anon, authenticated;
grant execute on function public.submit_job_application(text, text, date, text, text, text, text) to anon, authenticated;
