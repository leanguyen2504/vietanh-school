#!/usr/bin/env bash
# Dựng DB trống + schema giả lập Supabase, áp dụng mọi migration rồi chạy các bài test hành vi.
# Dùng: PSQL="psql -h <host> -p <port> -U <user>" tests/db/run.sh
set -euo pipefail
PSQL=${PSQL:-psql}
$PSQL -d postgres -q -c "drop database if exists vatest" -c "create database vatest"
P="$PSQL -d vatest -v ON_ERROR_STOP=1 -q"
$P -f supabase/ci/auth_stub.sql -f supabase/ci/storage_bootstrap.sql
for f in $(ls supabase/migrations/*.sql | sort); do
  [ -n "${SKIP_0024:-}" ] && [[ "$f" == *0024* ]] && continue
  $P -f "$f"
done
# 0027 chạy trước vì 0024_roles.sql cấp quyền rộng trên mọi bảng (giả lập Supabase); 0027 kiểm tra đúng quyền migration đặt
$PSQL -d vatest -q -f tests/db/0027_exam.sql
$PSQL -d vatest -q -f tests/db/0028_levels.sql
$PSQL -d vatest -q -f tests/db/0029_user_stats.sql
$PSQL -d vatest -q -f tests/db/0030_food_suppliers.sql
$PSQL -d vatest -q -f tests/db/0031_student_portal.sql
$PSQL -d vatest -q -f tests/db/0032_doc_director.sql
$PSQL -d vatest -q -f tests/db/0033_feedback.sql
$PSQL -d vatest -q -f tests/db/0034_chat_files.sql
$PSQL -d vatest -q -f tests/db/0035_support_role.sql
$PSQL -d vatest -q -f tests/db/0036_chat_full.sql
$PSQL -d vatest -q -f tests/db/0024_roles.sql
