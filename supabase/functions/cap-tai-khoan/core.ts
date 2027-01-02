// Phần xử lý của Edge Function cap-tai-khoan, tách riêng để kiểm thử được bằng vitest.
// Quy tắc: chỉ Quản trị hệ thống gọi được; không cấp quyền quản trị; không đụng tài khoản quản trị.

export const STAFF_EMAIL_DOMAIN = "canbo.vietanhhp.edu.vn";
export const MAX_ITEMS = 10;
/** Không có admin: quyền quản trị chỉ cấp tay ở mục Tài khoản & vai trò */
export const ISSUABLE_ROLES = ["owner", "board", "principal", "head", "teacher", "office", "accountant", "health", "support"];

export type Item = { staff_id: string; role?: string };
export type Result = { staff_id: string; name?: string; code?: string; login?: string; password?: string; reset?: boolean; error?: string };

export const staffLogin = (code: string) => {
  const m = /^nv[-_. ]?(\d{1,6})$/i.exec(code.trim());
  return m ? `nv${m[1]}` : "";
};

/** Số ngẫu nhiên đều trong [0, n), dùng bộ sinh số an toàn */
const rand = (n: number) => {
  const limit = 256 - (256 % n);
  for (;;) {
    const b = crypto.getRandomValues(new Uint8Array(1))[0];
    if (b < limit) return b % n;
  }
};
/** Mật khẩu tạm 10 ký tự, dễ đọc (bỏ 0/o, 1/l/i), luôn có cả chữ và số */
export const tempPassword = () => {
  const pick = (s: string) => s[rand(s.length)];
  for (;;) {
    const p = Array.from({ length: 10 }, () => pick("abcdefghjkmnpqrstuvwxyz23456789")).join("");
    if (/[a-z]/.test(p) && /\d/.test(p)) return p;
  }
};

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
export const parseItems = (body: any): Item[] | null => {
  const items = body?.items;
  if (!Array.isArray(items) || !items.length || items.length > MAX_ITEMS) return null;
  if (!items.every((i) => typeof i?.staff_id === "string" && UUID.test(i.staff_id) && (i.role === undefined || typeof i.role === "string"))) return null;
  return items.map((i) => ({ staff_id: i.staff_id, role: i.role }));
};

/** admin: client service role. asCaller: client mang phiên của người gọi, để trigger và nhật ký ghi đúng người. */
export async function run({ admin, asCaller, callerId }: { admin: any; asCaller: any; callerId: string }, items: Item[]): Promise<{ status: number; body: any }> {
  const { data: me } = await admin.from("profiles").select("role, is_active, must_change_password").eq("id", callerId).maybeSingle();
  if (!me || me.role !== "admin" || !me.is_active || me.must_change_password) return { status: 403, body: { error: "Chỉ Quản trị hệ thống cấp được tài khoản." } };
  const results: Result[] = [];
  for (const item of items) results.push(await one(admin, asCaller, callerId, item));
  return { status: 200, body: { results } };
}

async function one(admin: any, asCaller: any, callerId: string, item: Item): Promise<Result> {
  const { data: s, error: sErr } = await admin.from("staff").select("id, code, full_name, status").eq("id", item.staff_id).maybeSingle();
  if (sErr || !s) return { staff_id: item.staff_id, error: "Không tìm thấy hồ sơ nhân sự." };
  const base: Result = { staff_id: s.id, name: s.full_name, code: s.code };
  if (s.status !== "working") return { ...base, error: "Chỉ cấp tài khoản cho người đang làm việc." };
  const { data: p, error: pErr } = await admin.from("profiles").select("id, email, role").eq("staff_id", s.id).maybeSingle();
  if (pErr) return { ...base, error: "Không đọc được tài khoản." };
  const password = tempPassword();

  if (p) {
    if (p.id === callerId || p.role === "admin") return { ...base, error: "Không đặt lại mật khẩu của Quản trị hệ thống ở đây." };
    // Bật cờ trước: nếu bước sau lỗi thì tài khoản bị khóa quyền chứ không mở toang
    const { error: fErr } = await admin.from("profiles").update({ must_change_password: true }).eq("id", p.id);
    if (fErr) return { ...base, error: "Không đặt lại được mật khẩu." };
    const { error } = await admin.auth.admin.updateUserById(p.id, { password });
    if (error) return { ...base, error: "Không đặt lại được mật khẩu: " + error.message };
    await asCaller.rpc("log_event", { p_action: "reset_password", p_entity: "profiles", p_entity_id: p.id });
    return { ...base, login: String(p.email).replace(`@${STAFF_EMAIL_DOMAIN}`, ""), password, reset: true };
  }

  if (!item.role || !ISSUABLE_ROLES.includes(item.role)) return { ...base, error: "Chưa chọn vai trò." };
  const login = staffLogin(s.code);
  if (!login) return { ...base, error: "Mã nhân sự cần dạng NV-004 mới dùng làm tên đăng nhập được." };
  const { data: made, error } = await admin.auth.admin.createUser({
    email: `${login}@${STAFF_EMAIL_DOMAIN}`, password, email_confirm: true,
    user_metadata: { full_name: s.full_name, must_change_password: true },
  });
  if (error || !made?.user) return { ...base, error: "Không tạo được tài khoản: " + (error?.message ?? "lỗi không rõ") };
  const { data: linked, error: lErr } = await asCaller.from("profiles").update({ role: item.role, staff_id: s.id, is_active: true }).eq("id", made.user.id).select("id, must_change_password");
  if (lErr || linked?.length !== 1 || !linked[0].must_change_password) {
    await admin.auth.admin.deleteUser(made.user.id); // tài khoản vừa tạo, chưa ai dùng
    return { ...base, error: "Không gắn được tài khoản với hồ sơ nhân sự." };
  }
  return { ...base, login, password };
}
