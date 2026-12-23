"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { dbError, guard, isErr, type ActionState } from "@/lib/auth";
import { vnLocalToISO } from "@/lib/format";

const uuid = z.string().uuid();
const local = z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/, "Chọn đủ ngày và giờ").transform(vnLocalToISO);

export async function createSession(_: ActionState, fd: FormData): Promise<ActionState> {
  const ctx = await guard("manage"); if (isErr(ctx)) return ctx;
  const p = z.object({ exam_id: uuid, title: z.string().trim().min(3, "Cần tên kỳ thi").max(200), opens_at: local, closes_at: local, official: z.enum(["1", "0"]), show_result: z.literal("on").optional() }).safeParse(Object.fromEntries(fd));
  if (!p.success) return { error: p.error.issues[0].path[0] === "exam_id" ? "Chọn đề thi." : p.error.issues[0].message };
  if (p.data.closes_at <= p.data.opens_at) return { error: "Giờ đóng phải sau giờ mở." };
  const { data: e } = await ctx.supabase.from("exams").select("target, status, is_sample").eq("id", p.data.exam_id).maybeSingle();
  if (!e || e.is_sample || e.status !== "ready") return { error: "Chỉ dùng được đề ở trạng thái sẵn sàng." };
  const { data, error } = await ctx.supabase.from("exam_sessions").insert({ ...p.data, official: p.data.official === "1", show_result: !!p.data.show_result, audience: e.target === "teacher" ? "staff" : "student" }).select("id").single();
  if (error) return { error: dbError(error) };
  redirect(`/ky-thi/${data.id}`);
}

export async function openSession(_: ActionState, fd: FormData): Promise<ActionState> {
  const ctx = await guard("manage"); if (isErr(ctx)) return ctx;
  const id = uuid.safeParse(fd.get("id")); if (!id.success) return { error: "Dữ liệu không hợp lệ." };
  const { data, error } = await ctx.supabase.from("exam_sessions").update({ status: "open" }).eq("id", id.data).eq("status", "draft").select("id").maybeSingle();
  if (error || !data) return { error: dbError(error) };
  revalidatePath(`/ky-thi/${id.data}`);
  return { ok: true };
}

export async function updateSession(_: ActionState, fd: FormData): Promise<ActionState> {
  const ctx = await guard("manage"); if (isErr(ctx)) return ctx;
  const p = z.object({ id: uuid, opens_at: local, closes_at: local, show_result: z.literal("on").optional() }).safeParse(Object.fromEntries(fd));
  if (!p.success) return { error: p.error.issues[0].message };
  if (p.data.closes_at <= p.data.opens_at) return { error: "Giờ đóng phải sau giờ mở." };
  const { data, error } = await ctx.supabase.from("exam_sessions").update({ opens_at: p.data.opens_at, closes_at: p.data.closes_at, show_result: !!p.data.show_result }).eq("id", p.data.id).select("id").maybeSingle();
  if (error || !data) return { error: dbError(error) };
  revalidatePath(`/ky-thi/${p.data.id}`);
  return { ok: true, message: "Đã lưu." };
}

export async function closeSession(_: ActionState, fd: FormData): Promise<ActionState> {
  const ctx = await guard("manage"); if (isErr(ctx)) return ctx;
  const id = uuid.safeParse(fd.get("id")); if (!id.success) return { error: "Dữ liệu không hợp lệ." };
  const { data, error } = await ctx.supabase.rpc("exam_close_session", { p_session: id.data });
  if (error) return { error: dbError(error) };
  revalidatePath("/", "layout");
  return { ok: true, message: data ? `Đã đóng và nộp hộ ${data} bài còn dở.` : "Đã đóng kỳ thi." };
}

export async function issueTickets(_: ActionState, fd: FormData): Promise<ActionState> {
  const ctx = await guard("manage"); if (isErr(ctx)) return ctx;
  const id = uuid.safeParse(fd.get("id")); const cls = uuid.safeParse(fd.get("class_id")); const staff = z.array(uuid).max(300).safeParse(fd.getAll("staff_id"));
  if (!id.success) return { error: "Dữ liệu không hợp lệ." };
  const r = cls.success ? await ctx.supabase.rpc("exam_issue_class_tickets", { p_session: id.data, p_class: cls.data })
    : staff.success && staff.data.length ? await ctx.supabase.rpc("exam_issue_staff_tickets", { p_session: id.data, p_staff: staff.data }) : null;
  if (!r) return { error: "Chọn lớp hoặc giáo viên dự thi." };
  if (r.error) return { error: dbError(r.error) };
  revalidatePath(`/ky-thi/${id.data}`);
  return { ok: true, message: r.data ? `Đã phát ${r.data} phiếu.` : "Mọi người trong danh sách đã có phiếu." };
}

export async function startPaper(_: ActionState, fd: FormData): Promise<ActionState> {
  const ctx = await guard("manage"); if (isErr(ctx)) return ctx;
  const id = uuid.safeParse(fd.get("ticket_id")); if (!id.success) return { error: "Dữ liệu không hợp lệ." };
  const { data, error } = await ctx.supabase.rpc("exam_start_paper", { p_ticket: id.data });
  if (error) return { error: dbError(error) };
  redirect(`/cham/${data}`);
}

export async function gradeAttempt(_: ActionState, fd: FormData): Promise<ActionState> {
  const ctx = await guard("grade"); if (isErr(ctx)) return ctx;
  const id = uuid.safeParse(fd.get("attempt_id")); if (!id.success) return { error: "Dữ liệu không hợp lệ." };
  const scores: { question_id: string; score: number | null; feedback: string | null }[] = [];
  for (const [k, v] of fd.entries()) {
    if (!k.startsWith("s:")) continue;
    const q = uuid.safeParse(k.slice(2)); if (!q.success) return { error: "Dữ liệu không hợp lệ." };
    const t = String(v).trim().replace(",", ".");
    if (t !== "" && !(Number(t) >= 0)) return { error: `Điểm "${String(v).slice(0, 20)}" không hợp lệ.` };
    scores.push({ question_id: q.data, score: t === "" ? null : Number(t), feedback: String(fd.get(`f:${q.data}`) ?? "").trim().slice(0, 2000) || null });
  }
  const { error } = await ctx.supabase.rpc("exam_grade", { p_attempt: id.data, p_scores: scores, p_comment: String(fd.get("comment") ?? "").trim().slice(0, 2000) || null });
  if (error) return { error: dbError(error) };
  revalidatePath("/", "layout");
  const left = scores.filter((s) => s.score == null).length;
  return { ok: true, message: left ? `Đã lưu. Còn ${left} câu chưa có điểm.` : "Đã chấm xong bài này." };
}
