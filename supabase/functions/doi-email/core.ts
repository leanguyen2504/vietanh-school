// Cán bộ được cấp tài khoản bằng mã tự gắn email của mình, đúng một lần.
// Chỉ tài khoản đang dùng địa chỉ nội bộ mới đổi được; đã có email thật thì không đổi qua đường này,
// nên người lấy được phiên đăng nhập của ai đó không thể chuyển tài khoản ấy sang email khác.

export const STAFF_EMAIL_DOMAIN = "canbo.vietanhhp.edu.vn";
const isInternal = (e: string) => /@(canbo|hocsinh)\.vietanhhp\.edu\.vn$/i.test(e);

export const cleanEmail = (v: unknown): string | null => {
  const e = typeof v === "string" ? v.trim().toLowerCase() : "";
  return e.length <= 200 && /^[a-z0-9._%+-]+@[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}$/.test(e) && !isInternal(e) ? e : null;
};

export async function setOwnEmail(admin: any, user: { id: string; email?: string }, input: unknown): Promise<{ status: number; body: any }> {
  const fail = (status: number, error: string) => ({ status, body: { error } });
  const email = cleanEmail(input);
  if (!email) return fail(400, "Email không hợp lệ.");
  const old = String(user.email ?? "");
  if (!old.toLowerCase().endsWith(`@${STAFF_EMAIL_DOMAIN}`)) return fail(403, "Tài khoản này đã có email. Muốn đổi email khác, hãy nhờ quản trị hệ thống.");
  const { data: p } = await admin.from("profiles").select("role, is_active, staff_id").eq("id", user.id).maybeSingle();
  if (!p?.is_active || !p.role || !p.staff_id) return fail(403, "Tài khoản chưa được kích hoạt.");
  const { error } = await admin.auth.admin.updateUserById(user.id, { email, email_confirm: true });
  if (error) return fail(409, error.code === "email_exists" ? "Email này đã dùng cho một tài khoản khác." : "Không đổi được email, hãy thử lại.");
  const { error: pErr } = await admin.from("profiles").update({ email }).eq("id", user.id);
  if (pErr) {
    await admin.auth.admin.updateUserById(user.id, { email: old, email_confirm: true }); // trả lại như cũ để hai nơi khớp nhau
    return fail(500, "Không đổi được email, hãy thử lại.");
  }
  return { status: 200, body: { email } };
}
