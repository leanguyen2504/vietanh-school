# Changelog bảo mật
- `src/lib/safe-redirect.ts` mới; dùng ở `auth/callback` và `notifications/[id]` (VA-01).
- `src/lib/format.ts`: `neutralizeFormula` trong `csvEscape` (VA-02).
- `next.config.ts`: CSP, HSTS, X-Frame-Options, nosniff, Referrer/Permissions-Policy, tắt `X-Powered-By` (VA-09). `img-src https:` được giữ rộng để không vỡ ảnh bài viết.
- `supabase/migrations/0024_security_hardening.sql` (+ rollback): VA-03, 04, 05, 06, 08.
- `src/lib/auth.ts`, `src/app/(auth)/actions.ts`: cờ đổi mật khẩu theo `profiles` (VA-06).
- Test, CI, `CLAUDE.md`/`AGENTS.md`; `npm audit fix` (VA-11, VA-12).
