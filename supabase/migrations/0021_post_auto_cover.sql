-- Ảnh đại diện bài viết: người soạn tự chọn thì dùng ảnh đó;
-- để trống thì website tự lấy ảnh đầu tiên trong nội dung bài (dòng chỉ có link ảnh).

create or replace function public.post_first_image(p_content text)
returns text
language sql immutable set search_path = '' as $$
  select substring(coalesce(p_content, '')
    from '(?n)^[ \t]*((?:https?://|/)[^\s]+\.(?:jpe?g|png|webp|gif)(?:\?[^\s]*)?)[ \t\r]*$')
$$;

create or replace function public.site_posts(p_category text default null, p_limit int default 12, p_offset int default 0)
returns table (slug text, title text, category text, summary text, cover_url text, published_at timestamptz, pinned boolean)
language sql stable security definer set search_path = '' as $$
  select w.slug, w.title, w.category,
         coalesce(nullif(w.summary, ''), left(trim(regexp_replace(regexp_replace(regexp_replace(coalesce(w.content, ''), '(?n)^[ \t]*/\S+\.(jpe?g|png|webp|gif)\S*[ \t\r]*$', '', 'gi'), 'https?://\S+', '', 'g'), '\s+', ' ', 'g')), 220)),
         coalesce(nullif(trim(w.cover_url), ''), public.post_first_image(w.content)), w.published_at, w.pinned
  from public.web_posts w
  where w.status = 'published' and w.slug is not null and w.published_at <= now()
    and (p_category is null or w.category = p_category)
  order by w.published_at desc
  limit least(greatest(coalesce(p_limit, 12), 1), 50) offset greatest(coalesce(p_offset, 0), 0)
$$;

create or replace function public.site_post(p_slug text)
returns table (slug text, title text, category text, summary text, content text, cover_url text, published_at timestamptz, updated_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select w.slug, w.title, w.category, w.summary, w.content,
         coalesce(nullif(trim(w.cover_url), ''), public.post_first_image(w.content)), w.published_at, w.updated_at
  from public.web_posts w
  where w.slug = left(coalesce(p_slug, ''), 120) and w.status = 'published' and w.published_at <= now()
$$;

revoke all on function public.site_posts(text, int, int), public.site_post(text) from public;
grant execute on function public.site_posts(text, int, int), public.site_post(text) to anon, authenticated;
grant execute on function public.post_first_image(text) to anon, authenticated;
