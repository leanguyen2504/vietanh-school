import "server-only";
import type { Ctx } from "@/lib/auth";
import { ROLE_LABELS, type AppRole } from "@/lib/roles";
import type { Person } from "./people-picker";

/** Cán bộ có tài khoản đang hoạt động (để mời / tìm giờ trống), nhóm theo tổ hoặc vai trò */
export async function loadPeople(ctx: Ctx): Promise<Person[]> {
  const { data } = await ctx.supabase
    .from("profiles")
    .select("id, full_name, email, role, staff:staff_id(departments(name))")
    .eq("is_active", true)
    .neq("role", "parent")
    .order("full_name");
  return ((data ?? []) as any[]).map((p) => ({
    id: p.id,
    name: p.full_name || p.email || "Không tên",
    group: p.staff?.departments?.name ?? ROLE_LABELS[p.role as AppRole] ?? "Khác",
  }));
}
