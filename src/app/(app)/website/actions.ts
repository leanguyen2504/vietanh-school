"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { dbError, guard, isErr, type ActionState } from "@/lib/auth";
import { MODULE_ACCESS } from "@/lib/roles";

const Schema = z.object({
  title: z.string().trim().min(3, "Tiêu đề quá ngắn").max(200),
  category: z.string().trim().max(60).default("Tin tức - Sự kiện"),
  content: z.string().trim().max(20000).optional().transform((v) => v || null),
  status: z.enum(["idea", "drafting", "review", "published"]).default("idea"),
  planned_date: z.string().optional().transform((v) => (v && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : null)),
  assignee_id: z.string().optional().transform((v) => (v && /^[0-9a-f-]{36}$/i.test(v) ? v : null)),
  published_url: z.string().trim().max(500).optional()
    .transform((v) => v || null)
    .refine((v) => !v || /^https?:\/\//.test(v), "Link bài đăng phải bắt đầu bằng http:// hoặc https://"),
});

export async function saveWebPost(_: ActionState, fd: FormData): Promise<ActionState> {
  const ctx = await guard(MODULE_ACCESS.website);
  if (isErr(ctx)) return ctx;
  const p = Schema.safeParse(Object.fromEntries(fd));
  if (!p.success) return { error: p.error.issues[0]?.message ?? "Dữ liệu không hợp lệ" };
  if (p.data.status === "published" && !p.data.published_url) return { error: "Dán link bài đã đăng trên website để đánh dấu Đã đăng." };
  const id = String(fd.get("id") ?? "");
  const { error, count } = id
    ? await ctx.supabase.from("web_posts").update(p.data, { count: "exact" }).eq("id", id)
    : await ctx.supabase.from("web_posts").insert({ ...p.data, created_by: ctx.userId }, { count: "exact" });
  if (error) return { error: dbError(error) };
  if (!count) return { error: "Bạn không có quyền sửa bài này." };
  revalidatePath("/website");
  return { ok: true, message: id ? "Đã lưu." : "Đã thêm vào kế hoạch đăng bài." };
}

export async function deleteWebPost(_: ActionState, fd: FormData): Promise<ActionState> {
  const ctx = await guard(MODULE_ACCESS.website);
  if (isErr(ctx)) return ctx;
  const { error, count } = await ctx.supabase.from("web_posts").delete({ count: "exact" }).eq("id", String(fd.get("id")));
  if (error) return { error: dbError(error) };
  if (!count) return { error: "Bạn không có quyền xóa bài này." };
  revalidatePath("/website");
  return { ok: true, message: "Đã xóa." };
}
