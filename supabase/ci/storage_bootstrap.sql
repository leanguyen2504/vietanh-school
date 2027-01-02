-- Chỉ dùng cho CI: image Postgres trống chưa có các cột mà storage-api tạo khi chạy thật.
create schema if not exists storage;
create table if not exists storage.buckets (id text primary key, name text not null);
alter table storage.buckets add column if not exists public boolean default false;
alter table storage.buckets add column if not exists file_size_limit bigint;
alter table storage.buckets add column if not exists allowed_mime_types text[];
create table if not exists storage.objects (id uuid primary key default gen_random_uuid(), bucket_id text, name text);
alter table storage.objects add column if not exists owner uuid;
alter table storage.objects add column if not exists owner_id text;
alter table storage.objects enable row level security;
alter table storage.objects add column if not exists metadata jsonb;
