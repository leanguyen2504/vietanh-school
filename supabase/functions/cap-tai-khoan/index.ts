// Cấp tài khoản cán bộ không cần email. Khóa quản trị do Supabase tự cấp cho Edge Function, không phải chép sang Vercel.
// Triển khai với verify_jwt = false: hàm tự xác minh phiên bằng auth.getUser rồi kiểm tra vai trò trong profiles.
// Không mở CORS: chỉ máy chủ của Cổng quản trị gọi.
import { createClient } from "npm:@supabase/supabase-js@2";
import { parseItems, run } from "./core.ts";

const reply = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } });

Deno.serve(async (req: Request) => {
  if (req.method !== "POST") return reply(405, { error: "Chỉ nhận POST." });
  const token = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
  if (!token) return reply(401, { error: "Chưa đăng nhập." });
  const url = Deno.env.get("SUPABASE_URL")!;
  const opts = { auth: { persistSession: false, autoRefreshToken: false } };
  const admin = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, opts);
  const { data, error } = await admin.auth.getUser(token);
  if (error || !data.user) return reply(401, { error: "Phiên đăng nhập đã hết hạn." });
  const items = parseItems(await req.json().catch(() => null));
  if (!items) return reply(400, { error: "Yêu cầu không hợp lệ." });
  const asCaller = createClient(url, Deno.env.get("SUPABASE_ANON_KEY")!, { ...opts, global: { headers: { Authorization: `Bearer ${token}` } } });
  try {
    const r = await run({ admin, asCaller, callerId: data.user.id }, items);
    return reply(r.status, r.body);
  } catch {
    return reply(500, { error: "Lỗi máy chủ khi cấp tài khoản." });
  }
});
