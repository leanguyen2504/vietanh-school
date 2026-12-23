"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { dbError, guard, isErr, type ActionState } from "@/lib/auth";

const pct = z.string().trim().transform((v) => v.replace(",", ".")).refine((v) => v !== "" && Number(v) >= 0 && Number(v) <= 100, "Tỉ lệ phải từ 0 đến 100").transform(Number);
const optPct = z.string().trim().transform((v) => v.replace(",", ".")).refine((v) => v === "" || (Number(v) >= 0 && Number(v) <= 100), "Tỉ lệ phải từ 0 đến 100").transform((v) => (v === "" ? null : Number(v)));
const uuid = z.string().uuid();

export async function initYear(_: ActionState, fd: FormData): Promise<ActionState> {
  const ctx = await guard("manage"); if (isErr(ctx)) return ctx;
  if (!ctx.year) return { error: "Chưa có năm học." };
  const from = uuid.safeParse(fd.get("from"));
  const { data, error } = await ctx.supabase.rpc("exam_init_year", { p_year: ctx.year.id, p_from: from.success ? from.data : null });
  if (error) return { error: dbError(error) };
  revalidatePath("/", "layout");
  return { ok: true, message: `Đã tạo ${data} chương trình môn học.` };
}

export async function savePlan(_: ActionState, fd: FormData): Promise<ActionState> {
  const ctx = await guard("manage"); if (isErr(ctx)) return ctx;
  const p = z.object({ legal_basis: z.string().max(5000), requirements: z.string().max(10000), kpi_mastery_pct: pct, kpi_pass_rate: pct, kpi_avg_pct: pct }).safeParse(Object.fromEntries(fd));
  if (!p.success) return { error: p.error.issues[0].message };
  const { data, error } = await ctx.supabase.from("exam_year_plans").update(p.data).eq("academic_year_id", ctx.year?.id ?? "").select("status").maybeSingle();
  if (error || !data) return { error: dbError(error) };
  revalidatePath("/", "layout");
  return { ok: true, message: data.status === "approved" ? "Đã lưu." : "Đã lưu bản nháp. Bấm Duyệt KPI khi đã thống nhất." };
}

export async function approvePlan(): Promise<ActionState> {
  const ctx = await guard("manage"); if (isErr(ctx)) return ctx;
  const { data, error } = await ctx.supabase.from("exam_year_plans").update({ status: "approved" }).eq("academic_year_id", ctx.year?.id ?? "").select("status").maybeSingle();
  if (error || !data) return { error: dbError(error) };
  revalidatePath("/", "layout");
  return { ok: true, message: "Đã duyệt KPI của năm." };
}

export async function saveProgram(_: ActionState, fd: FormData): Promise<ActionState> {
  const ctx = await guard("manage"); if (isErr(ctx)) return ctx;
  const p = z.object({ id: uuid, requirements: z.string().max(10000), kpi_mastery_pct: optPct, kpi_pass_rate: optPct, kpi_avg_pct: optPct }).safeParse(Object.fromEntries(fd));
  if (!p.success) return { error: p.error.issues[0].message };
  const { id, ...v } = p.data;
  const { data, error } = await ctx.supabase.from("exam_programs").update(v).eq("id", id).select("id").maybeSingle();
  if (error || !data) return { error: dbError(error) };
  revalidatePath("/", "layout");
  return { ok: true, message: "Đã lưu." };
}

export async function saveOutcome(_: ActionState, fd: FormData): Promise<ActionState> {
  const ctx = await guard("manage"); if (isErr(ctx)) return ctx;
  const p = z.object({
    id: uuid.optional().or(z.literal("")), program_id: uuid, title: z.string().trim().min(1, "Cần tên mạch nội dung hoặc yêu cầu").max(300), detail: z.string().trim().max(4000),
    weight: z.string().transform((v) => Number(v.replace(",", "."))).refine((v) => v > 0 && v <= 100, "Trọng số phải lớn hơn 0 và không quá 100"), position: z.coerce.number().int().min(0).max(999),
  }).safeParse(Object.fromEntries(fd));
  if (!p.success) return { error: p.error.issues[0].message };
  const { id, program_id, ...v } = p.data;
  const q = id ? ctx.supabase.from("exam_outcomes").update(v).eq("id", id) : ctx.supabase.from("exam_outcomes").insert({ ...v, program_id });
  const { data, error } = await q.select("id").maybeSingle();
  if (error || !data) return { error: dbError(error) };
  revalidatePath("/", "layout");
  return { ok: true, message: "Đã lưu." };
}
