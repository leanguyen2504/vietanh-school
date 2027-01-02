// Cán bộ tự gắn email cho tài khoản của chính mình (xem core.ts). Triển khai với verify_jwt = false: hàm tự xác minh phiên.
// Không mở CORS: chỉ máy chủ của Cổng quản trị gọi.
import { createClient } from "npm:@supabase/supabase-js@2";
import { setOwnEmail } from "./core.ts";

const reply = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } });

Deno.serve(async (req: Request) => {
  if (req.method !== "POST") return reply(405, { error: "Chỉ nhận POST." });
  const token = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
  if (!token) return reply(401, { error: "Chưa đăng nhập." });
  const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data, error } = await admin.auth.getUser(token);
  if (error || !data.user) return reply(401, { error: "Phiên đăng nhập đã hết hạn." });
  const body = await req.json().catch(() => null);
  try {
    const r = await setOwnEmail(admin, data.user, body?.email);
    return reply(r.status, r.body);
  } catch {
    return reply(500, { error: "Lỗi máy chủ khi đổi email." });
  }
});
