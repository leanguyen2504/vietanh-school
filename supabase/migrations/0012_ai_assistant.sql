-- =====================================================================
-- Trợ lý AI tra cứu nhanh: đếm số câu hỏi mỗi người mỗi ngày để giới hạn chi phí.
-- Trợ lý chỉ ĐỌC dữ liệu bằng phiên đăng nhập của chính người hỏi (RLS vẫn áp dụng),
-- nên bảng này chỉ lưu số lượng câu hỏi và token, KHÔNG lưu nội dung câu hỏi/câu trả lời.
-- Chạy sau 0011. Chạy lại nhiều lần không lỗi.
-- =====================================================================

create table if not exists public.ai_usage (
  profile_id uuid not null references public.profiles(id) on delete cascade,
  day date not null,
  questions int not null default 0,
  input_tokens bigint not null default 0,
  output_tokens bigint not null default 0,
  updated_at timestamptz not null default now(),
  primary key (profile_id, day)
);
comment on table public.ai_usage is 'Số câu hỏi Trợ lý AI theo người/ngày (giờ Việt Nam), để giới hạn chi phí. Không lưu nội dung.';
create index if not exists ai_usage_day_idx on public.ai_usage(day);

alter table public.ai_usage enable row level security;
revoke all on public.ai_usage from anon, authenticated;
grant select on public.ai_usage to authenticated;

drop policy if exists ai_usage_read on public.ai_usage;
-- Mỗi người xem số liệu của mình; Quản trị và BGH/Chủ đầu tư xem tổng để theo dõi chi phí
create policy ai_usage_read on public.ai_usage for select to authenticated
  using (profile_id = auth.uid() or app.is_role('admin', 'principal'));

-- Giữ 1 lượt hỏi nếu còn hạn mức. Trả về: được hỏi không, đã dùng bao nhiêu hôm nay, lý do nếu bị chặn.
create or replace function public.ai_take_quota(p_user_limit int, p_school_limit int)
returns table (allowed boolean, used int, reason text)
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_day date := (now() at time zone 'Asia/Ho_Chi_Minh')::date;
  v_used int;
  v_school int;
begin
  if not app.is_staff() then
    return query select false, 0, 'forbidden'::text; return;
  end if;
  -- Khóa ngắn để hai người hỏi cùng lúc không vượt hạn mức toàn trường
  perform pg_advisory_xact_lock(hashtext('ai_usage_quota'));
  select coalesce(u.questions, 0) into v_used from public.ai_usage u where u.profile_id = auth.uid() and u.day = v_day;
  v_used := coalesce(v_used, 0);
  if v_used >= p_user_limit then
    return query select false, v_used, 'user_limit'::text; return;
  end if;
  select coalesce(sum(u.questions), 0) into v_school from public.ai_usage u where u.day = v_day;
  if v_school >= p_school_limit then
    return query select false, v_used, 'school_limit'::text; return;
  end if;
  insert into public.ai_usage as a (profile_id, day, questions) values (auth.uid(), v_day, 1)
    on conflict (profile_id, day) do update set questions = a.questions + 1, updated_at = now();
  return query select true, v_used + 1, null::text;
end $$;

-- Ghi số token đã dùng cho câu hỏi vừa trả lời (để theo dõi chi phí)
create or replace function public.ai_record_tokens(p_input bigint, p_output bigint)
returns void
language sql volatile security definer set search_path = '' as $$
  update public.ai_usage
     set input_tokens = input_tokens + greatest(p_input, 0),
         output_tokens = output_tokens + greatest(p_output, 0),
         updated_at = now()
   where profile_id = auth.uid() and day = (now() at time zone 'Asia/Ho_Chi_Minh')::date and app.is_staff()
$$;

revoke all on function public.ai_take_quota(int, int), public.ai_record_tokens(bigint, bigint) from public, anon;
grant execute on function public.ai_take_quota(int, int), public.ai_record_tokens(bigint, bigint) to authenticated;
