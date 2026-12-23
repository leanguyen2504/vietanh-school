"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { dbError, guard, isErr, type ActionState } from "@/lib/auth";

export async function setRoom(_: ActionState, fd: FormData): Promise<ActionState> {
  const ctx = await guard("owner"); if (isErr(ctx)) return ctx;
  const open = fd.get("open") === "1";
  const { data, error } = await ctx.supabase.from("app_settings").update({ value: open }).eq("key", "exam_room_open").select("key").maybeSingle();
  if (error || !data) return { error: "Chỉ Quản trị hệ thống mới đổi được trạng thái phòng thi." };
  await ctx.supabase.rpc("log_event", { p_action: open ? "open_exam_room" : "close_exam_room", p_entity: "app_settings", p_entity_id: "exam_room_open" });
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function grantAccess(_: ActionState, fd: FormData): Promise<ActionState> {
  const ctx = await guard("owner"); if (isErr(ctx)) return ctx;
  const p = z.object({ email: z.string().trim().toLowerCase().email("Email không hợp lệ"), role: z.enum(["manager", "grader", "viewer"]) }).safeParse(Object.fromEntries(fd));
  if (!p.success) return { error: p.error.issues[0].message };
  const { data: u } = await ctx.supabase.from("profiles").select("id, is_active").eq("email", p.data.email).maybeSingle();
  if (!u?.is_active) return { error: "Không có tài khoản đang hoạt động với email này trong Cổng quản trị." };
  if (u.id === ctx.userId) return { error: "Không tự đổi quyền của chính mình." };
  const { error } = await ctx.supabase.from("exam_access").upsert({ profile_id: u.id, role: p.data.role });
  if (error) return { error: dbError(error) };
  revalidatePath("/cau-hinh");
  return { ok: true, message: "Đã cấp quyền." };
}

export async function revokeAccess(_: ActionState, fd: FormData): Promise<ActionState> {
  const ctx = await guard("owner"); if (isErr(ctx)) return ctx;
  const id = z.string().uuid().safeParse(fd.get("id"));
  if (!id.success || id.data === ctx.userId) return { error: "Không tự gỡ quyền của chính mình." };
  const { data, error } = await ctx.supabase.from("exam_access").delete().eq("profile_id", id.data).select("profile_id").maybeSingle();
  if (error || !data) return { error: dbError(error) };
  revalidatePath("/cau-hinh");
  return { ok: true };
}
