-- Kiểm thử hàm user_stats (0029): đúng số liệu, đúng quyền. Dữ liệu giả, hoàn tác khi xong.
\set ON_ERROR_STOP 1
\set QUIET 1
begin;
grant usage on schema public, app to anon, authenticated;
delete from auth.users;
insert into auth.users(id, email, last_sign_in_at) values
 ('00000000-0000-0000-0000-0000000000f1', 'u-owner@test.invalid', now() - interval '1 day'),
 ('00000000-0000-0000-0000-0000000000f2', 'u-admin@test.invalid', now() - interval '20 days'),
 ('00000000-0000-0000-0000-0000000000f3', 'u-teacher@test.invalid', now() - interval '60 days'),
 ('00000000-0000-0000-0000-0000000000f4', 'u-new@test.invalid', null);
update public.profiles set role = 'owner', is_active = true where id = '00000000-0000-0000-0000-0000000000f1';
update public.profiles set role = 'admin', is_active = true where id = '00000000-0000-0000-0000-0000000000f2';
update public.profiles set role = 'teacher', is_active = true where id = '00000000-0000-0000-0000-0000000000f3';
-- Đăng nhập đã lâu nhưng phiên vừa được làm mới: vẫn tính là hoạt động
insert into auth.sessions(user_id, refreshed_at) values ('00000000-0000-0000-0000-0000000000f3', (now() - interval '2 days') at time zone 'utc');

do $$
declare j jsonb; u text;
begin
  if has_function_privilege('anon', 'public.user_stats()', 'execute') then raise exception 'FAIL: anon gọi được user_stats'; end if;
  set local role authenticated;
  foreach u in array array['f1', 'f2'] loop
    perform set_config('request.uid', '00000000-0000-0000-0000-0000000000' || u, true);
    j := public.user_stats();
    if (j - 'by_role') <> '{"total":4,"usable":3,"never_signed_in":1,"active_7d":2,"active_30d":3,"new_30d":4}'::jsonb
      or jsonb_array_length(j->'by_role') <> 4 then raise exception 'FAIL: số liệu sai %', j; end if;
  end loop;
  foreach u in array array['f3', 'f4'] loop
    perform set_config('request.uid', '00000000-0000-0000-0000-0000000000' || u, true);
    begin
      perform public.user_stats();
      raise exception 'FAIL: % xem được số người dùng', u;
    exception when insufficient_privilege then null; end;
  end loop;
end $$;
rollback;
\echo 'PASS user_stats'
