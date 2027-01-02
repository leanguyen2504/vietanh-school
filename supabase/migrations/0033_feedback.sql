-- 0033: Báo lỗi / Đề xuất gửi từ trang đăng nhập (không cần tài khoản) của Cổng quản trị và web Khảo thí.
-- Chỉ ghi qua hàm submit_feedback (giới hạn độ dài + tốc độ); chỉ Quản trị hệ thống đọc và đổi trạng thái.
create table public.feedback_reports (
  id uuid primary key default gen_random_uuid(),
  site text not null check (site in ('portal', 'exam')),
  kind text not null check (kind in ('bug', 'idea')),
  content text not null check (char_length(content) between 5 and 2000),
  page text check (char_length(page) <= 200),
  sender_name text check (char_length(sender_name) <= 120),
  contact text check (char_length(contact) <= 120),
  user_id uuid references public.profiles(id) on delete set null,
  status text not null default 'new' check (status in ('new', 'doing', 'done')),
  created_at timestamptz not null default now()
);
create index feedback_reports_created_idx on public.feedback_reports(created_at desc);
create index feedback_reports_user_idx on public.feedback_reports(user_id);
alter table public.feedback_reports enable row level security;
revoke all on public.feedback_reports from public, anon, authenticated;
grant select, update (status) on public.feedback_reports to authenticated;
create policy feedback_admin_read on public.feedback_reports for select to authenticated using (app.is_role('admin'));
create policy feedback_admin_update on public.feedback_reports for update to authenticated using (app.is_role('admin')) with check (app.is_role('admin'));

create or replace function public.submit_feedback(p_site text, p_kind text, p_content text, p_page text, p_name text, p_contact text)
returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  v_content text := trim(coalesce(p_content, ''));
  v_id uuid;
begin
  if p_site is null or p_site not in ('portal', 'exam') or p_kind is null or p_kind not in ('bug', 'idea') then raise exception 'Yêu cầu không hợp lệ'; end if;
  if char_length(v_content) < 5 then raise exception 'Hãy mô tả ít nhất 5 ký tự'; end if;
  if char_length(v_content) > 2000 or char_length(coalesce(p_page, '')) > 200 or char_length(coalesce(p_name, '')) > 120
     or char_length(coalesce(p_contact, '')) > 120 then raise exception 'Nội dung quá dài'; end if;
  -- Xếp hàng các lượt gửi cùng lúc để giới hạn tốc độ không bị vượt
  perform pg_advisory_xact_lock(hashtext('submit_feedback'));
  -- Bấm gửi hai lần thì chỉ ghi một
  if exists (select 1 from public.feedback_reports f where f.content = v_content and f.site = p_site and f.created_at > now() - interval '1 hour') then return true; end if;
  if (select count(*) from public.feedback_reports f where f.created_at > now() - interval '1 hour') >= 30 then
    raise exception 'Hệ thống đang nhận nhiều phản hồi, vui lòng thử lại sau';
  end if;
  insert into public.feedback_reports(site, kind, content, page, sender_name, contact, user_id)
  values (p_site, p_kind, v_content, nullif(trim(coalesce(p_page, '')), ''), nullif(trim(coalesce(p_name, '')), ''), nullif(trim(coalesce(p_contact, '')), ''),
          (select p.id from public.profiles p where p.id = auth.uid()))
  returning id into v_id;
  insert into public.notifications(recipient_id, title, body, link, entity, entity_id)
  select p.id, case p_kind when 'bug' then 'Có báo lỗi mới' else 'Có đề xuất mới' end,
         case p_site when 'exam' then 'Gửi từ web Khảo thí.' else 'Gửi từ Cổng quản trị.' end,
         '/settings?tab=feedback', 'feedback_reports', v_id::text
  from public.profiles p where p.is_active and p.role = 'admin';
  return true;
end $$;
revoke all on function public.submit_feedback(text, text, text, text, text, text) from public;
grant execute on function public.submit_feedback(text, text, text, text, text, text) to anon, authenticated;
