-- Kiểm thử hành vi migration 0024 theo vai trò. Chạy: psql -v ON_ERROR_STOP=1 -f tests/db/0024_roles.sql  (sau khi áp dụng mọi migration)
-- Mỗi kiểm tra in "PASS"/"FAIL"; kết thúc bằng lỗi nếu có FAIL.
\set ON_ERROR_STOP 0
-- Giả lập default privileges của Supabase (RLS mới là lớp chặn thật)
grant usage on schema public, app, storage to anon, authenticated;
grant all on all tables in schema public to anon, authenticated;
grant execute on all functions in schema public to anon, authenticated;
grant execute on all functions in schema app to anon, authenticated;
grant select, insert, delete on storage.objects to authenticated;
grant select on storage.buckets to authenticated;
create temp table res(name text, ok boolean);
grant all on res to public;

-- Dữ liệu giả lập (không phải dữ liệu thật)
insert into auth.users(id, email) values
 ('00000000-0000-0000-0000-0000000000a1','teacher@test.invalid'),
 ('00000000-0000-0000-0000-0000000000a2','office@test.invalid'),
 ('00000000-0000-0000-0000-0000000000a3','principal@test.invalid'),
 ('00000000-0000-0000-0000-0000000000a4','mustchange@test.invalid');
update public.profiles set role='teacher',   is_active=true where id='00000000-0000-0000-0000-0000000000a1';
update public.profiles set role='office',    is_active=true where id='00000000-0000-0000-0000-0000000000a2';
update public.profiles set role='principal', is_active=true where id='00000000-0000-0000-0000-0000000000a3';
update public.profiles set role='teacher',   is_active=true, must_change_password=true where id='00000000-0000-0000-0000-0000000000a4';
insert into public.announcements(id,title,body,audience_type,audience_roles,status,attachment_path,created_by,approved_by,published_at)
 values ('00000000-0000-0000-0000-00000000b001','T','B','role','{office}','published','announcements/x.pdf','00000000-0000-0000-0000-0000000000a1','00000000-0000-0000-0000-0000000000a3',now());
insert into storage.objects(bucket_id,name) values ('documents','announcements/x.pdf');

create or replace function pg_temp.as_user(u text) returns void language plpgsql as $$
begin perform set_config('request.uid', u, false); end $$;
grant execute on function pg_temp.as_user(text) to public;

-- 1. Tệp thông báo: giáo viên (ngoài đối tượng) bị chặn; văn phòng (đúng đối tượng) và người tạo đọc được
set role authenticated;
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a4');  -- đang bị buộc đổi mật khẩu
insert into res select 'file thông báo: tài khoản bị buộc đổi MK không đọc được', count(*)=0 from storage.objects where name='announcements/x.pdf';
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a2');
insert into res select 'file thông báo: văn phòng (đúng đối tượng) đọc được', count(*)=1 from storage.objects where name='announcements/x.pdf';
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a1');
insert into res select 'file thông báo: người tạo đọc được', count(*)=1 from storage.objects where name='announcements/x.pdf';
reset role; select set_config('request.uid','',false);
-- giáo viên khác (không phải người tạo, không đúng đối tượng)
insert into auth.users(id,email) values ('00000000-0000-0000-0000-0000000000a5','teacher2@test.invalid');
update public.profiles set role='teacher', is_active=true where id='00000000-0000-0000-0000-0000000000a5';
set role authenticated; select pg_temp.as_user('00000000-0000-0000-0000-0000000000a5');
insert into res select 'file thông báo: giáo viên ngoài đối tượng bị chặn', count(*)=0 from storage.objects where name='announcements/x.pdf';

-- 2. site-media
do $$ begin
  perform pg_temp.as_user('00000000-0000-0000-0000-0000000000a5');
  begin insert into storage.objects(bucket_id,name) values ('site-media','posts/t.jpg'); insert into res values ('site-media: giáo viên tải lên bị chặn', false);
  exception when others then insert into res values ('site-media: giáo viên tải lên bị chặn', true); end;
  perform pg_temp.as_user('00000000-0000-0000-0000-0000000000a2');
  begin insert into storage.objects(bucket_id,name) values ('site-media','posts/o.jpg'); insert into res values ('site-media: văn phòng tải lên được', true);
  exception when others then insert into res values ('site-media: văn phòng tải lên được', false); end;
end $$;

-- 3. Sửa thông báo đã duyệt
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a1');
update public.announcements set body='Nội dung bị sửa' where id='00000000-0000-0000-0000-00000000b001';
insert into res select 'thông báo: người tạo sửa nội dung => về pending, mất duyệt', status='pending' and approved_by is null and published_at is null from public.announcements where id='00000000-0000-0000-0000-00000000b001';
reset role; select set_config('request.uid','',false);
update public.announcements set status='published', approved_by='00000000-0000-0000-0000-0000000000a3', published_at=now() where id='00000000-0000-0000-0000-00000000b001';
set role authenticated; select pg_temp.as_user('00000000-0000-0000-0000-0000000000a3');
update public.announcements set body='BGH sửa' where id='00000000-0000-0000-0000-00000000b001';
insert into res select 'thông báo: BGH sửa vẫn giữ published', status='published' from public.announcements where id='00000000-0000-0000-0000-00000000b001';

-- 4. Đổi mật khẩu tạm
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a4');
insert into res select 'đổi MK: app.my_role() = null khi bị buộc đổi', app.my_role() is null;
insert into res select 'đổi MK: vẫn đọc được hồ sơ của chính mình', (select count(*) from public.profiles where id=auth.uid())=1;
do $$ begin
  begin update public.profiles set must_change_password=false where id=auth.uid(); insert into res values ('đổi MK: tự hạ cờ bằng UPDATE bị chặn', false);
  exception when others then insert into res values ('đổi MK: tự hạ cờ bằng UPDATE bị chặn', true); end;
end $$;
select public.complete_password_change();
insert into res select 'đổi MK: RPC hạ cờ => lấy lại vai trò', app.my_role()='teacher';
-- người khác không hạ cờ hộ được
reset role; select set_config('request.uid','',false); update public.profiles set must_change_password=true where id='00000000-0000-0000-0000-0000000000a4';
set role authenticated; select pg_temp.as_user('00000000-0000-0000-0000-0000000000a5');
select public.complete_password_change();
reset role; select set_config('request.uid','',false);
select must_change_password as still_flagged from public.profiles where id='00000000-0000-0000-0000-0000000000a4' \gset
insert into res values ('đổi MK: RPC chỉ hạ cờ của chính người gọi', :'still_flagged'::boolean);

-- 5. Giới hạn form công khai (ẩn danh)
set role anon; select set_config('request.uid','',false);
do $$ declare i int; blocked boolean := false; begin
  for i in 1..7 loop
    begin perform public.submit_admission_lead('Học sinh '||i, null, null, null, 'Phụ huynh', '0912345678', null, null, null, 'website');
    exception when others then if sqlerrm like '%quá nhiều%' then blocked := true; end if; end;
  end loop;
  insert into res values ('form công khai: chặn khi >5 lần/giờ/số điện thoại', blocked);
end $$;
reset role; select set_config('request.uid','',false);

select case when ok then 'PASS' else 'FAIL' end as kq, name from res order by ok, name;
select count(*) filter (where not ok) as so_loi from res \gset
select :so_loi > 0 as co_loi \gset
\if :co_loi
\echo THẤT BẠI
\set ON_ERROR_STOP 1
select 1/0 as test_that_bai;
\endif
