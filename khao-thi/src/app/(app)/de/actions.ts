"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { dbError, guard, isErr, type ActionState, type Ctx } from "@/lib/auth";
import { parseOptions, parseQuestions, resolveAnswer } from "@/lib/parse-questions";

const uuid = z.string().uuid();
const optUuid = z.string().uuid().optional().or(z.literal("")).transform((v) => v || null);
const LEVEL_RULES = [{ min_pct: 80, label: "Tốt" }, { min_pct: 65, label: "Khá" }, { min_pct: 50, label: "Đạt" }, { min_pct: 0, label: "Chưa đạt" }];

const ExamInfo = z.object({
  title: z.string().trim().min(3, "Cần tên đề").max(300),
  program_id: optUuid,
  purpose: z.enum(["practice", "diagnostic", "periodic", "final"]),
  duration_min: z.string().trim().refine((v) => v === "" || (/^\d+$/.test(v) && +v >= 1 && +v <= 600), "Thời gian từ 1 đến 600 phút").transform((v) => (v === "" ? null : +v)),
  instructions: z.string().trim().max(5000).transform((v) => v || null),
});

export async function createExam(_: ActionState, fd: FormData): Promise<ActionState> {
  const ctx = await guard("manage"); if (isErr(ctx)) return ctx;
  const p = ExamInfo.extend({ framework_code: z.string().max(60) }).safeParse(Object.fromEntries(fd));
  if (!p.success) return { error: p.error.issues[0].message };
  const { data: fw } = await ctx.supabase.from("exam_frameworks").select("kind").eq("code", p.data.framework_code).maybeSingle();
  if (!fw) return { error: "Chọn khung đánh giá." };
  const teacher = fw.kind.startsWith("teacher");
  if (!teacher && !p.data.program_id) return { error: "Đề cho học sinh cần gắn với một môn và khối." };
  const { data, error } = await ctx.supabase.from("exams").insert({ ...p.data, program_id: teacher ? null : p.data.program_id, target: teacher ? "teacher" : "student", level_rules: LEVEL_RULES }).select("id").single();
  if (error) return { error: dbError(error) };
  redirect(`/de/${data.id}`);
}

export async function saveExam(_: ActionState, fd: FormData): Promise<ActionState> {
  const ctx = await guard("manage"); if (isErr(ctx)) return ctx;
  const p = ExamInfo.omit({ program_id: true }).extend({ id: uuid }).safeParse(Object.fromEntries(fd));
  if (!p.success) return { error: p.error.issues[0].message };
  const { id, ...v } = p.data;
  const { data, error } = await ctx.supabase.from("exams").update(v).eq("id", id).eq("is_sample", false).select("id").maybeSingle();
  if (error || !data) return { error: dbError(error) };
  revalidatePath(`/de/${id}`);
  return { ok: true, message: "Đã lưu." };
}

export async function setExamStatus(_: ActionState, fd: FormData): Promise<ActionState> {
  const ctx = await guard("manage"); if (isErr(ctx)) return ctx;
  const p = z.object({ id: uuid, status: z.enum(["draft", "ready", "archived"]) }).safeParse(Object.fromEntries(fd));
  if (!p.success) return { error: "Dữ liệu không hợp lệ." };
  const { data, error } = await ctx.supabase.from("exams").update({ status: p.data.status }).eq("id", p.data.id).eq("is_sample", false).select("id").maybeSingle();
  if (error || !data) return { error: dbError(error) };
  revalidatePath("/de", "layout");
  return { ok: true };
}

export async function cloneExam(_: ActionState, fd: FormData): Promise<ActionState> {
  const ctx = await guard("manage"); if (isErr(ctx)) return ctx;
  const p = z.object({ id: uuid, program_id: optUuid }).safeParse(Object.fromEntries(fd));
  if (!p.success) return { error: "Dữ liệu không hợp lệ." };
  const { data, error } = await ctx.supabase.rpc("exam_clone", { p_exam: p.data.id, p_program: p.data.program_id });
  if (error) return { error: dbError(error) };
  redirect(`/de/${data}`);
}

/** Đề còn sửa được: không phải đề mẫu, đang là bản nháp (bài làm đã có thì database cũng khóa) */
async function editable(ctx: Ctx, id: string) {
  const { data } = await ctx.supabase.from("exams").select("id, status, is_sample, program_id").eq("id", id).maybeSingle();
  if (!data) return { error: "Không tìm thấy đề." };
  if (data.is_sample) return { error: "Đây là đề mẫu. Hãy nhân bản rồi sửa trên bản sao." };
  return { exam: data };
}

export async function importQuestions(_: ActionState, fd: FormData): Promise<ActionState> {
  const ctx = await guard("manage"); if (isErr(ctx)) return ctx;
  const id = uuid.safeParse(fd.get("exam_id"));
  const text = String(fd.get("text") ?? "");
  if (!id.success || !text.trim()) return { error: "Dán nội dung đề vào ô trước." };
  if (text.length > 200_000) return { error: "Nội dung quá dài. Hãy chia thành nhiều lần." };
  const e = await editable(ctx, id.data); if (e.error || !e.exam) return { error: e.error };
  if (e.exam.status !== "draft") return { error: "Chuyển đề về bản nháp trước khi thêm câu hỏi." };
  const parsed = parseQuestions(text);
  if (parsed.errors.length) return { error: `Chưa lưu câu nào. Cần sửa: ${parsed.errors.slice(0, 5).join("; ")}${parsed.errors.length > 5 ? ` và ${parsed.errors.length - 5} lỗi khác` : ""}.` };
  const [{ data: outcomes }, { data: lastQ }, { data: lastS }] = await Promise.all([
    ctx.supabase.from("exam_outcomes").select("id, title").eq("program_id", e.exam.program_id ?? "00000000-0000-0000-0000-000000000000"),
    ctx.supabase.from("exam_questions").select("position").eq("exam_id", id.data).order("position", { ascending: false }).limit(1),
    ctx.supabase.from("exam_sections").select("position").eq("exam_id", id.data).order("position", { ascending: false }).limit(1),
  ]);
  const key = (s: string) => s.trim().toLowerCase();
  const map = new Map((outcomes ?? []).map((o: any) => [key(o.title), o.id]));
  const unknown = [...new Set(parsed.questions.filter((q) => q.outcome && !map.has(key(q.outcome))).map((q) => q.outcome))];
  if (unknown.length) return { error: `Chưa lưu câu nào. Không có yêu cầu cần đạt tên: ${unknown.join(", ")}.` };
  const secIds: string[] = [];
  if (parsed.sections.length) {
    const { data, error } = await ctx.supabase.from("exam_sections").insert(parsed.sections.map((s, i) => ({ exam_id: id.data, title: s.title.slice(0, 200), passage: s.passage, position: (lastS?.[0]?.position ?? 0) + i + 1 }))).select("id, position");
    if (error) return { error: dbError(error) };
    secIds.push(...data.sort((a: any, b: any) => a.position - b.position).map((s: any) => s.id));
  }
  const { error } = await ctx.supabase.from("exam_questions").insert(parsed.questions.map((q, i) => ({
    exam_id: id.data, section_id: q.section == null ? null : secIds[q.section], position: (lastQ?.[0]?.position ?? 0) + i + 1,
    kind: q.kind, prompt: q.prompt, options: q.options, answer: q.answer, points: q.points, cognitive: q.cognitive, explanation: q.explanation, outcome_id: q.outcome ? map.get(key(q.outcome)) : null,
  })));
  if (error) {
    if (secIds.length) await ctx.supabase.from("exam_sections").delete().in("id", secIds); // gỡ các phần rỗng vừa tạo
    return { error: dbError(error) };
  }
  revalidatePath(`/de/${id.data}`);
  return { ok: true, message: `Đã thêm ${parsed.questions.length} câu${secIds.length ? ` trong ${secIds.length} phần` : ""}.` };
}

export async function saveQuestion(_: ActionState, fd: FormData): Promise<ActionState> {
  const ctx = await guard("manage"); if (isErr(ctx)) return ctx;
  const p = z.object({
    id: uuid, exam_id: uuid, prompt: z.string().trim().min(1, "Cần nội dung câu hỏi").max(20000), options: z.string().max(20000).default(""), answer: z.string().max(2000).default(""),
    points: z.string().transform((v) => Number(v.replace(",", "."))).refine((v) => v >= 0 && v <= 100, "Điểm từ 0 đến 100"),
    outcome_id: optUuid, cognitive: z.enum(["NB", "TH", "VD"]).or(z.literal("")).transform((v) => v || null), explanation: z.string().trim().max(5000).transform((v) => v || null),
  }).safeParse(Object.fromEntries(fd));
  if (!p.success) return { error: p.error.issues[0].message };
  const e = await editable(ctx, p.data.exam_id); if (e.error) return { error: e.error };
  const { id, exam_id, options, answer, ...v } = p.data;
  const { data: old } = await ctx.supabase.from("exam_questions").select("kind").eq("id", id).eq("exam_id", exam_id).maybeSingle();
  if (!old) return { error: "Không tìm thấy câu hỏi." };
  let patch: Record<string, unknown> = v;
  if (old.kind !== "rubric") {
    const opts = parseOptions(options);
    const r = resolveAnswer(opts, answer);
    if (typeof r === "string") return { error: `Chưa lưu: ${r}.` };
    patch = { ...v, options: opts, kind: r.kind, answer: r.answer };
  }
  const { data, error } = await ctx.supabase.from("exam_questions").update(patch).eq("id", id).select("id").maybeSingle();
  if (error || !data) return { error: dbError(error) };
  revalidatePath(`/de/${exam_id}`);
  return { ok: true, message: "Đã lưu câu hỏi." };
}

export async function deleteQuestion(_: ActionState, fd: FormData): Promise<ActionState> {
  const ctx = await guard("manage"); if (isErr(ctx)) return ctx;
  const p = z.object({ id: uuid, exam_id: uuid }).safeParse(Object.fromEntries(fd));
  if (!p.success) return { error: "Dữ liệu không hợp lệ." };
  const e = await editable(ctx, p.data.exam_id); if (e.error || !e.exam) return { error: e.error };
  if (e.exam.status !== "draft") return { error: "Chuyển đề về bản nháp trước khi xóa câu hỏi." };
  const { data, error } = await ctx.supabase.from("exam_questions").delete().eq("id", p.data.id).eq("exam_id", p.data.exam_id).select("id").maybeSingle();
  if (error || !data) return { error: dbError(error) };
  revalidatePath(`/de/${p.data.exam_id}`);
  return { ok: true };
}

export async function regradeExam(_: ActionState, fd: FormData): Promise<ActionState> {
  const ctx = await guard("manage"); if (isErr(ctx)) return ctx;
  const id = uuid.safeParse(fd.get("id"));
  if (!id.success) return { error: "Dữ liệu không hợp lệ." };
  const { data, error } = await ctx.supabase.rpc("exam_regrade", { p_exam: id.data });
  if (error) return { error: dbError(error) };
  revalidatePath("/", "layout");
  return { ok: true, message: `Đã chấm lại ${data} bài.` };
}
