"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { dbError, guardModule, isErr, type ActionState } from "@/lib/auth";
import { makeSlug } from "@/lib/slug";

const text = (max: number) => z.string().trim().max(max).optional().transform((v) => v || null);

const JobSchema = z.object({
  title: z.string().trim().min(3, "Tên vị trí quá ngắn").max(200),
  category: z.string().trim().max(60).default("Giáo viên"),
  quantity: z.string().optional().transform((v) => (v && /^\d{1,3}$/.test(v) && Number(v) > 0 ? Number(v) : null)),
  employment_type: text(60),
  salary: text(120),
  work_location: text(200),
  subject: text(80),
  school_level: text(60),
  work_mode: text(30),
  academic_year: z.string().optional().transform((v) => (v && /^\d{4}-\d{4}$/.test(v.trim()) ? v.trim() : null)),
  description: text(20000),
  requirements: text(20000),
  benefits: text(20000),
  how_to_apply: text(5000),
  deadline: z.string().optional().transform((v) => (v && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : null)),
  status: z.enum(["draft", "open", "closed"]).default("draft"),
});

export async function saveJob(_: ActionState, fd: FormData): Promise<ActionState> {
  const ctx = await guardModule("recruitment");
  if (isErr(ctx)) return ctx;
  const p = JobSchema.safeParse(Object.fromEntries(fd));
  if (!p.success) return { error: p.error.issues[0]?.message ?? "Dữ liệu không hợp lệ" };
  const id = String(fd.get("id") ?? "");
  const row: Record<string, unknown> = { ...p.data };
  if (p.data.status !== "draft") {
    let slug: string | null = null;
    if (id) {
      const { data: cur } = await ctx.supabase.from("job_postings").select("slug").eq("id", id).maybeSingle();
      slug = cur?.slug ?? null;
    }
    row.slug = slug ?? makeSlug(p.data.title);
  }
  const { error, count } = id
    ? await ctx.supabase.from("job_postings").update(row, { count: "exact" }).eq("id", id)
    : await ctx.supabase.from("job_postings").insert({ ...row, created_by: ctx.userId }, { count: "exact" });
  if (error) return { error: dbError(error) };
  if (!count) return { error: "Bạn không có quyền sửa tin này." };
  revalidatePath("/recruitment");
  if (p.data.status === "open") return { ok: true, message: "Đã đăng tin tuyển dụng. Tin hiện trên website sau khoảng 1 phút." };
  return { ok: true, message: "Đã lưu." };
}

export async function deleteJob(_: ActionState, fd: FormData): Promise<ActionState> {
  const ctx = await guardModule("recruitment");
  if (isErr(ctx)) return ctx;
  const { error, count } = await ctx.supabase.from("job_postings").delete({ count: "exact" }).eq("id", String(fd.get("id")));
  if (error) return { error: dbError(error) };
  if (!count) return { error: "Bạn không có quyền xóa tin này." };
  revalidatePath("/recruitment");
  return { ok: true, message: "Đã xóa tin. Hồ sơ ứng viên của tin này vẫn được giữ lại." };
}

export async function updateApplication(_: ActionState, fd: FormData): Promise<ActionState> {
  const ctx = await guardModule("recruitment");
  if (isErr(ctx)) return ctx;
  const p = z.object({
    id: z.string().regex(/^[0-9a-f-]{36}$/i),
    status: z.enum(["new", "contacted", "interview", "hired", "rejected"]),
    staff_note: text(3000),
  }).safeParse(Object.fromEntries(fd));
  if (!p.success) return { error: "Dữ liệu không hợp lệ" };
  const { id, ...rest } = p.data;
  const { error, count } = await ctx.supabase.from("job_applications").update({ ...rest, handled_by: ctx.userId }, { count: "exact" }).eq("id", id);
  if (error) return { error: dbError(error) };
  if (!count) return { error: "Không tìm thấy hồ sơ." };
  revalidatePath("/recruitment");
  return { ok: true, message: "Đã lưu." };
}

export async function deleteApplication(_: ActionState, fd: FormData): Promise<ActionState> {
  const ctx = await guardModule("recruitment");
  if (isErr(ctx)) return ctx;
  const { error, count } = await ctx.supabase.from("job_applications").delete({ count: "exact" }).eq("id", String(fd.get("id")));
  if (error) return { error: dbError(error) };
  if (!count) return { error: "Không tìm thấy hồ sơ." };
  revalidatePath("/recruitment");
  return { ok: true, message: "Đã xóa hồ sơ." };
}
