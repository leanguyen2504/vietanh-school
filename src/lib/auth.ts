import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { can, canSee, workUnit, type AppRole, type ModuleKey, type WorkUnit } from "@/lib/roles";

export type Year = { id: string; name: string; status: string; start_date: string; end_date: string };

export type Ctx = {
  supabase: Awaited<ReturnType<typeof createClient>>;
  userId: string;
  email: string;
  fullName: string;
  role: AppRole;
  staffId: string | null;
  departmentId: string | null;
  departmentName: string | null;
  /** Nhóm bộ phận dùng để lọc thẻ menu (giáo viên, văn phòng, bếp, kế toán) */
  unit: WorkUnit | null;
  /** Thẻ được bật thêm cho riêng người này (bảng profile_modules) */
  moduleGrants: string[];
  years: Year[];
  year: Year | null;
  /** Quyền trong mục Tuyển sinh: Chủ đầu tư, người duyệt, thành viên đội tuyển sinh, hoặc không có */
  admissionsRole: "owner" | "approver" | "member" | "viewer" | null;
};

export const getCtx = cache(async (): Promise<Ctx> => {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: profile } = await supabase
    .from("profiles")
    .select("id, email, full_name, role, is_active, must_change_password, staff_id, staff:staff_id(department_id, departments(name, code))")
    .eq("id", user.id)
    .single();

  // Tài khoản cấp bằng mật khẩu tạm: buộc đổi mật khẩu. Cờ nằm trong bảng profiles (người dùng không tự sửa được) và RLS cũng đóng mọi quyền cho tới khi đổi xong.
  if (profile?.must_change_password) redirect("/auth/reset?first=1");
  // Tài khoản không có vai trò: học sinh thì sang Cổng học sinh (hàm trả null nếu cổng đóng hoặc không phải học sinh), còn lại chờ cấp quyền
  if (profile?.is_active && !profile.role && (await supabase.rpc("student_me")).data) redirect("/hoc-sinh");
  if (!profile || !profile.is_active || !profile.role) redirect("/auth/pending");
  if (profile.role === "parent") redirect("/auth/pending");

  const { data: years } = await supabase
    .from("academic_years")
    .select("id, name, status, start_date, end_date")
    .order("start_date", { ascending: false });

  const cookieStore = await cookies();
  const chosen = cookieStore.get("year_id")?.value;
  const list = (years ?? []) as Year[];
  const year = list.find((y) => y.id === chosen) ?? list.find((y) => y.status === "active") ?? list[0] ?? null;
  const staff = (profile as any).staff;
  let admissionsRole: Ctx["admissionsRole"] = null;
  // Quản trị hệ thống có quyền ngang Chủ đầu tư ở mục Tuyển sinh
  if (profile.role === "owner" || profile.role === "admin") admissionsRole = "owner";
  else {
    const { data: team } = await supabase.from("admission_team").select("role").eq("profile_id", user.id).maybeSingle();
    if (team) admissionsRole = team.role === "approver" ? "approver" : "member";
  }

  // Thẻ bổ sung theo người. Chưa chạy migration 0015 thì bảng chưa có: coi như không có thẻ bổ sung.
  const { data: grants } = await supabase.from("profile_modules").select("module").eq("profile_id", user.id);
  const role = profile.role as AppRole;

  return {
    supabase,
    userId: user.id,
    email: user.email ?? "",
    fullName: profile.full_name ?? user.email ?? "",
    role,
    staffId: profile.staff_id,
    departmentId: staff?.department_id ?? null,
    departmentName: staff?.departments?.name ?? null,
    unit: workUnit(role, staff?.departments?.code ?? null),
    moduleGrants: (grants ?? []).map((g: any) => String(g.module)),
    years: list,
    year,
    admissionsRole,
  };
});

/** Người dùng hiện tại có thấy / vào được mục m không (theo vai trò + tổ/bộ phận + thẻ bổ sung) */
export function ctxCanSee(ctx: Ctx, m: ModuleKey) {
  return canSee({ role: ctx.role, unit: ctx.unit, grants: ctx.moduleGrants, admissionsRole: ctx.admissionsRole }, m);
}

/** Dùng trong trang: chặn người không được phép hoặc không thuộc bộ phận dùng module này */
export async function requireModule(m: ModuleKey) {
  const ctx = await getCtx();
  if (!ctxCanSee(ctx, m)) redirect(m === "dashboard" ? "/chat" : "/?denied=1");
  return ctx;
}

/** Dùng trong server action của một mục: vừa kiểm tra mục có hiện với người này, vừa kiểm tra vai trò thao tác */
export async function guardModule(m: ModuleKey, roles?: AppRole[]): Promise<Ctx | ActionState> {
  const ctx = await getCtx();
  if (!ctxCanSee(ctx, m) || (roles && !can(ctx.role, roles))) return { error: "Bạn không có quyền thực hiện thao tác này." };
  return ctx;
}

/** Mục Tuyển sinh: chỉ Chủ đầu tư và đội tuyển sinh */
export async function requireAdmissions() {
  const ctx = await getCtx();
  if (!ctx.admissionsRole) redirect("/?denied=1");
  return ctx;
}

/** Server action tuyển sinh: "member" = đội tuyển sinh, "approver" = người duyệt / Chủ đầu tư */
export async function guardAdmissions(level: "member" | "approver"): Promise<Ctx | ActionState> {
  const ctx = await getCtx();
  const r = ctx.admissionsRole;
  if (!r || r === "viewer" || (level === "approver" && r === "member")) return { error: "Bạn không có quyền thực hiện thao tác này." };
  return ctx;
}

export type ActionState = { ok?: boolean; error?: string; message?: string; data?: any };

/** Dùng trong server action: trả lỗi thay vì chuyển hướng */
export async function guard(roles: AppRole[]): Promise<Ctx | ActionState> {
  const ctx = await getCtx();
  if (!can(ctx.role, roles)) return { error: "Bạn không có quyền thực hiện thao tác này." };
  return ctx;
}

export function isErr(x: Ctx | ActionState): x is ActionState {
  return !("supabase" in x);
}

/** Thông điệp lỗi thân thiện từ lỗi Postgres/Supabase */
export function dbError(e: { message?: string; code?: string } | null | undefined): string {
  if (!e) return "Đã xảy ra lỗi.";
  if (e.code === "23505") return "Dữ liệu bị trùng (mã hoặc tên đã tồn tại).";
  if (e.code === "42501" || /row-level security/i.test(e.message ?? "")) return "Bạn không có quyền thực hiện thao tác này.";
  if (e.code === "23503") return "Dữ liệu liên quan không tồn tại hoặc đang được sử dụng.";
  return e.message ?? "Đã xảy ra lỗi.";
}
