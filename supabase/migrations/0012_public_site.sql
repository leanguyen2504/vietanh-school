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
