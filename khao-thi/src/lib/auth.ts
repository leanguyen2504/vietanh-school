import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export type ExamRole = "owner" | "manager" | "grader" | "viewer";
export const EXAM_ROLE_LABELS: Record<ExamRole, string> = { owner: "Quản trị khảo thí", manager: "Quản lý đề và kỳ thi", grader: "Người chấm", viewer: "Chỉ xem" };
export type Year = { id: string; name: string; status: string };
export type ActionState = { ok?: boolean; error?: string; message?: string; data?: any };

/** Quyền lấy từ bảng exam_access (RLS chỉ trả dòng khi tài khoản đang hoạt động và đã đổi mật khẩu tạm). Không dựa vào user_metadata. */
export const getCtx = cache(async () => {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const { data: access } = await supabase.from("exam_access").select("role, profiles!exam_access_profile_id_fkey(full_name)").eq("profile_id", user.id).maybeSingle();
  if (!access) redirect("/chua-mo");
  const { data: years } = await supabase.from("academic_years").select("id, name, status").order("start_date", { ascending: false });
  const list = (years ?? []) as Year[];
  const chosen = (await cookies()).get("kt_year")?.value;
  const year = list.find((y) => y.id === chosen) ?? list.find((y) => y.status === "active") ?? list[0] ?? null;
  const role = access.role as ExamRole;
  return {
    supabase, userId: user.id, email: user.email ?? "", role,
    fullName: (access as any).profiles?.full_name ?? user.email ?? "",
    canManage: role === "owner" || role === "manager",
    canGrade: role !== "viewer",
    years: list, year,
    yearLocked: !!year && (year.status === "locked" || year.status === "archived"),
  };
});
export type Ctx = Awaited<ReturnType<typeof getCtx>>;

export async function guard(level: "owner" | "manage" | "grade"): Promise<Ctx | ActionState> {
  const ctx = await getCtx();
  const ok = level === "owner" ? ctx.role === "owner" : level === "manage" ? ctx.canManage : ctx.canGrade;
  return ok ? ctx : { error: "Bạn không có quyền thực hiện thao tác này." };
}
export const isErr = (x: Ctx | ActionState): x is ActionState => !("supabase" in x);

export function dbError(e: { message?: string; code?: string } | null | undefined): string {
  if (!e) return "Đã xảy ra lỗi.";
  if (e.code === "P0001") return e.message ?? "Đã xảy ra lỗi."; // thông điệp tiếng Việt do database đưa ra
  if (e.code === "23505") return "Dữ liệu bị trùng.";
  if (e.code === "42501") return "Bạn không có quyền thực hiện thao tác này.";
  if (e.code === "23503") return "Dữ liệu đang được sử dụng nên không xóa được.";
  if (e.code === "23514") return "Giá trị nằm ngoài khoảng cho phép.";
  return "Không thực hiện được. Vui lòng thử lại.";
}

/** Đọc hết các trang (PostgREST trả tối đa 1.000 dòng mỗi lần) */
export async function fetchAll<T = any>(make: (from: number, to: number) => PromiseLike<{ data: any; error: any }>): Promise<T[]> {
  const out: T[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await make(from, from + 999);
    if (error) throw new Error(error.message);
    out.push(...((data ?? []) as T[]));
    if (!data || data.length < 1000) return out;
  }
}
