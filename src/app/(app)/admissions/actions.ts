"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { dbError, getCtx, guard, guardAdmissions, isErr, type ActionState } from "@/lib/auth";
import { PERMS, isOwnerLike } from "@/lib/roles";
import { admissionSettings, STAGE_LABEL } from "@/lib/admissions";


const optStr = (max = 200) => z.string().trim().max(max).optional().transform((v) => (v ? v : null));
const optDate = z.string().optional().transform((v) => (v && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : null));
const optId = z.string().optional().transform((v) => (v && /^[0-9a-f-]{36}$/i.test(v) ? v : null));
const phone = z.string().trim().max(20).regex(/^[0-9+ .-]*$/, "Số điện thoại không hợp lệ").optional().transform((v) => (v ? v.replace(/[^0-9+]/g, "") : null));

const LeadSchema = z.object({
  student_name: z.string().trim().min(2, "Cần họ tên học sinh").max(120),
  date_of_birth: optDate,
  gender: z.enum(["male", "female", "other"]).optional().or(z.literal("")).transform((v) => v || null),
  grade_id: optId,
  program_id: optId,
  academic_year_id: optId,
  previous_school: optStr(200),
  parent_name: optStr(120),
  parent_relationship: optStr(40),
  parent_phone: phone,
  parent_email: z.string().trim().email("Email không hợp lệ").optional().or(z.literal("")).transform((v) => v || null),
  address: optStr(300),
  source: z.enum(["website", "referral", "facebook", "walk_in", "event", "phone", "other"]).default("other"),
  next_follow_up: optDate,
  note: optStr(2000),
});
const ManagerFields = z.object({
  owner_id: optId,
  referrer_staff_id: optId,
  referrer_name: optStr(120),
  referrer_phone: phone,
});

const first = (e: z.ZodError) => e.issues[0]?.message ?? "Dữ liệu không hợp lệ";

function touchAll(id?: string) {
  revalidatePath("/admissions");
  revalidatePath("/admissions/leads");
  if (id) revalidatePath(`/admissions/leads/${id}`);
}

export async function saveLead(_: ActionState, fd: FormData): Promise<ActionState> {
  const ctx = await guardAdmissions("member");
  if (isErr(ctx)) return ctx;
  const raw = Object.fromEntries(fd);
  const p = LeadSchema.safeParse(raw);
  if (!p.success) return { error: first(p.error) };
  if (!p.data.parent_phone && !p.data.parent_email) return { error: "Cần ít nhất số điện thoại hoặc email phụ huynh để liên hệ." };
  const id = String(fd.get("id") ?? "");
  const row: Record<string, unknown> = { ...p.data };
  const m = ManagerFields.safeParse(raw);
  if (!m.success) return { error: first(m.error) };
  Object.assign(row, m.data);
  if (!row.academic_year_id && ctx.year) row.academic_year_id = ctx.year.id;

  if (id) {
    const { error, count } = await ctx.supabase.from("admission_leads").update(row, { count: "exact" }).eq("id", id);
    if (error) return { error: dbError(error) };
    if (!count) return { error: "Bạn không có quyền sửa hồ sơ này." };
    touchAll(id);
    return { ok: true, message: "Đã lưu hồ sơ." };
  }
  const { data, error } = await ctx.supabase.from("admission_leads").insert(row).select("id").single();
  if (error) return { error: dbError(error) };
  touchAll();
  redirect(`/admissions/leads/${data.id}?created=1`);
}

export async function deleteLead(_: ActionState, fd: FormData): Promise<ActionState> {
  const ctx = await guardAdmissions("member");
  if (isErr(ctx)) return ctx;
  const id = String(fd.get("id"));
  const { error, count } = await ctx.supabase.from("admission_leads").delete({ count: "exact" }).eq("id", id);
  if (error) return { error: dbError(error) };
  if (!count) return { error: "Không xóa được (hồ sơ đã nhập học thì không xóa)." };
  touchAll();
  redirect("/admissions/leads");
}

export async function addActivity(_: ActionState, fd: FormData): Promise<ActionState> {
  const ctx = await guardAdmissions("member");
  if (isErr(ctx)) return ctx;
  const id = String(fd.get("lead_id"));
  const kind = z.enum(["call", "zalo", "meeting", "visit", "test", "note"]).safeParse(fd.get("kind"));
  const content = String(fd.get("content") ?? "").trim().slice(0, 2000);
  const next = optDate.parse(String(fd.get("next_follow_up") ?? "") || undefined);
  if (!kind.success) return { error: "Chọn hình thức chăm sóc." };
  if (!content) return { error: "Ghi lại nội dung đã trao đổi." };
  const { error } = await ctx.supabase.from("admission_activities").insert({ lead_id: id, kind: kind.data, content, created_by: ctx.userId });
  if (error) return { error: dbError(error) };
  // Hồ sơ mới mà đã liên hệ → tự chuyển sang "Đang tư vấn"
  const { data: lead } = await ctx.supabase.from("admission_leads").select("stage").eq("id", id).maybeSingle();
  const patch: Record<string, unknown> = { next_follow_up: next };
  if (lead?.stage === "new") patch.stage = "consulting";
  await ctx.supabase.from("admission_leads").update(patch).eq("id", id);
  touchAll(id);
  return { ok: true, message: "Đã ghi nhật ký chăm sóc." };
}

export async function changeStage(_: ActionState, fd: FormData): Promise<ActionState> {
  const ctx = await guardAdmissions("member");
  if (isErr(ctx)) return ctx;
  const id = String(fd.get("id"));
  const stage = z.enum(["new", "consulting", "visit", "reserved", "lost"]).safeParse(fd.get("stage"));
  if (!stage.success) return { error: "Bước không hợp lệ. Để nhập học, dùng nút \"Xác nhận nhập học\"." };
  const reason = String(fd.get("lost_reason") ?? "").trim().slice(0, 500) || null;
  if (stage.data === "lost" && !reason) return { error: "Ghi lý do không theo học để sau này rút kinh nghiệm." };
  const { data: lead } = await ctx.supabase.from("admission_leads").select("stage").eq("id", id).maybeSingle();
  if (!lead) return { error: "Không tìm thấy hồ sơ." };
  if (lead.stage === stage.data) return { error: "Hồ sơ đang ở bước này rồi." };
  const { error, count } = await ctx.supabase.from("admission_leads")
    .update({ stage: stage.data, lost_reason: stage.data === "lost" ? reason : null }, { count: "exact" }).eq("id", id);
  if (error) return { error: dbError(error) };
  if (!count) return { error: "Bạn không có quyền sửa hồ sơ này." };
  await ctx.supabase.from("admission_activities").insert({
    lead_id: id, kind: "stage", created_by: ctx.userId,
    content: `${STAGE_LABEL[lead.stage]} → ${STAGE_LABEL[stage.data]}${reason ? `. Lý do: ${reason}` : ""}`,
  });
  touchAll(id);
  return { ok: true, message: `Đã chuyển sang "${STAGE_LABEL[stage.data]}".` };
}

/** Nhập học: tạo hồ sơ học sinh + phụ huynh + xếp lớp, và tạo ghi công mặc định */
export async function enrollLead(_: ActionState, fd: FormData): Promise<ActionState> {
  const ctx = await guardAdmissions("member");
  if (isErr(ctx)) return ctx;
  const id = String(fd.get("id"));
  const code = String(fd.get("code") ?? "").trim().slice(0, 30);
  const classId = optId.parse(String(fd.get("class_id") ?? "") || undefined);
  const admission = optDate.parse(String(fd.get("admission_date") ?? "") || undefined) ?? new Date().toISOString().slice(0, 10);
  if (!code) return { error: "Cần mã học sinh." };
  const { data: l } = await ctx.supabase.from("admission_leads").select("*").eq("id", id).maybeSingle();
  if (!l) return { error: "Không tìm thấy hồ sơ." };
  if (l.stage === "enrolled") return { error: "Hồ sơ này đã nhập học." };

  const { data: st, error } = await ctx.supabase.from("students")
    .insert({ code, full_name: l.student_name, date_of_birth: l.date_of_birth, gender: l.gender, admission_date: admission })
    .select("id").single();
  if (error) return { error: dbError(error) };
  if (l.parent_name) {
    const { data: g } = await ctx.supabase.from("guardians").insert({ full_name: l.parent_name, phone: l.parent_phone, email: l.parent_email }).select("id").single();
    if (g) await ctx.supabase.from("student_guardians").insert({ student_id: st.id, guardian_id: g.id, relationship: l.parent_relationship ?? "Phụ huynh", is_primary: true });
  }
  let warn = "";
  if (classId) {
    const yearId = l.academic_year_id ?? ctx.year?.id;
    const { error: ee } = await ctx.supabase.from("enrollments").insert({ student_id: st.id, class_id: classId, academic_year_id: yearId, start_date: admission, created_by: ctx.userId });
    if (ee) warn = ` Chưa xếp được lớp: ${dbError(ee)}`;
  }
  const { error: ue } = await ctx.supabase.from("admission_leads").update({ stage: "enrolled", student_id: st.id, enrolled_at: admission, lost_reason: null }).eq("id", id);
  if (ue) return { error: "Đã tạo học sinh nhưng chưa cập nhật hồ sơ tuyển sinh: " + dbError(ue) };
  await ctx.supabase.from("admission_activities").insert({ lead_id: id, kind: "stage", created_by: ctx.userId, content: `${STAGE_LABEL[l.stage]} → Nhập học (mã HS ${code})` });

  // Ghi công mặc định theo cấu hình chia %
  const { count: existing } = await ctx.supabase.from("admission_credits").select("id", { count: "exact", head: true }).eq("lead_id", id);
  if (!existing) {
    const set = await admissionSettings(ctx);
    let consultantStaff: string | null = null;
    if (l.owner_id) {
      const { data: op } = await ctx.supabase.from("profiles").select("staff_id").eq("id", l.owner_id).maybeSingle();
      consultantStaff = op?.staff_id ?? null;
    }
    const rows: { lead_id: string; staff_id: string; role: string; percent: number }[] = [];
    if (l.referrer_staff_id && consultantStaff) {
      rows.push({ lead_id: id, staff_id: l.referrer_staff_id, role: "referrer", percent: set.referrerPct });
      rows.push({ lead_id: id, staff_id: consultantStaff, role: "consultant", percent: set.consultantPct });
    } else if (l.referrer_staff_id) rows.push({ lead_id: id, staff_id: l.referrer_staff_id, role: "referrer", percent: 100 });
    else if (consultantStaff) rows.push({ lead_id: id, staff_id: consultantStaff, role: "consultant", percent: 100 });
    if (rows.length) await ctx.supabase.from("admission_credits").insert(rows.filter((r) => r.percent > 0));
  }
  touchAll(id);
  revalidatePath("/students");
  return { ok: true, message: `Đã nhập học và tạo hồ sơ học sinh.${warn}` };
}

// ---------- Ghi công ----------
export async function saveCredit(_: ActionState, fd: FormData): Promise<ActionState> {
  const ctx = await guardAdmissions("member");
  if (isErr(ctx)) return ctx;
  const leadId = String(fd.get("lead_id"));
  const p = z.object({
    staff_id: z.string().uuid("Chọn cán bộ"),
    role: z.enum(["referrer", "consultant"]),
    percent: z.coerce.number().gt(0, "% phải lớn hơn 0").max(100, "% tối đa 100"),
  }).safeParse(Object.fromEntries(fd));
  if (!p.success) return { error: first(p.error) };
  const { data: others } = await ctx.supabase.from("admission_credits").select("staff_id, role, percent").eq("lead_id", leadId);
  const total = (others ?? []).filter((o: any) => !(o.staff_id === p.data.staff_id && o.role === p.data.role)).reduce((s: number, o: any) => s + Number(o.percent), 0) + p.data.percent;
  if (total > 100.001) return { error: `Tổng % ghi công sẽ là ${total}%, vượt quá 100%. Giảm % của người khác trước.` };
  const { error } = await ctx.supabase.from("admission_credits").upsert({ lead_id: leadId, ...p.data }, { onConflict: "lead_id,staff_id,role" });
  if (error) return { error: dbError(error) };
  touchAll(leadId);
  revalidatePath("/admissions/results");
  return { ok: true, message: "Đã lưu ghi công." };
}

export async function deleteCredit(_: ActionState, fd: FormData): Promise<ActionState> {
  const ctx = await guardAdmissions("member");
  if (isErr(ctx)) return ctx;
  const { error } = await ctx.supabase.from("admission_credits").delete().eq("id", String(fd.get("id")));
  if (error) return { error: dbError(error) };
  touchAll(String(fd.get("lead_id") ?? ""));
  return { ok: true, message: "Đã bỏ ghi công." };
}

export async function confirmCredits(_: ActionState, fd: FormData): Promise<ActionState> {
  const ctx = await guardAdmissions("approver");
  if (isErr(ctx)) return ctx;
  const leadId = String(fd.get("lead_id"));
  const undo = fd.get("undo") === "1";
  const { data: rows } = await ctx.supabase.from("admission_credits").select("percent").eq("lead_id", leadId);
  const total = (rows ?? []).reduce((s: number, r: any) => s + Number(r.percent), 0);
  if (!undo && !rows?.length) return { error: "Chưa có ai được ghi công." };
  if (!undo && total > 100.001) return { error: "Tổng % vượt quá 100%." };
  let q = ctx.supabase.from("admission_credits").update({ confirmed_at: undo ? null : new Date().toISOString(), confirmed_by: undo ? null : ctx.userId }).eq("lead_id", leadId);
  if (undo) q = q.is("finance_entry_id", null);
  const { error } = await q;
  if (error) return { error: dbError(error) };
  touchAll(leadId);
  revalidatePath("/admissions/results");
  return { ok: true, message: undo ? "Đã bỏ xác nhận (các khoản đã chi thưởng giữ nguyên)." : "Đã xác nhận ghi công." };
}

export async function createPayout(_: ActionState, fd: FormData): Promise<ActionState> {
  const ctx = await guard(PERMS.admissionPayout);
  if (isErr(ctx)) return ctx;
  const amount = Math.round(Number(String(fd.get("amount") ?? "").replace(/[^0-9]/g, "")));
  if (!amount || amount <= 0) return { error: "Nhập số tiền thưởng." };
  const { error } = await ctx.supabase.rpc("create_admission_payout", { p_credit: String(fd.get("credit_id")), p_amount: amount });
  if (error) return { error: dbError(error) };
  revalidatePath("/admissions/results");
  revalidatePath("/finance");
  return { ok: true, message: isOwnerLike(ctx.role) ? "Đã ghi khoản chi thưởng (đã duyệt)." : "Đã ghi khoản chi thưởng, chờ duyệt." };
}

// ---------- Chương trình & chỉ tiêu ----------
export async function saveProgram(_: ActionState, fd: FormData): Promise<ActionState> {
  const ctx = await guardAdmissions("member");
  if (isErr(ctx)) return ctx;
  const p = z.object({
    name: z.string().trim().min(2, "Cần tên chương trình").max(120),
    level_id: optId,
    description: optStr(2000),
    tuition_note: optStr(300),
    sort_order: z.coerce.number().int().min(0).max(999).default(0),
  }).safeParse(Object.fromEntries(fd));
  if (!p.success) return { error: first(p.error) };
  const id = String(fd.get("id") ?? "");
  const { error } = id
    ? await ctx.supabase.from("admission_programs").update(p.data).eq("id", id)
    : await ctx.supabase.from("admission_programs").insert(p.data);
  if (error) return { error: dbError(error) };
  revalidatePath("/admissions/programs");
  return { ok: true, message: "Đã lưu chương trình." };
}

export async function toggleProgram(_: ActionState, fd: FormData): Promise<ActionState> {
  const ctx = await guardAdmissions("member");
  if (isErr(ctx)) return ctx;
  const { error } = await ctx.supabase.from("admission_programs").update({ is_active: fd.get("active") === "1" }).eq("id", String(fd.get("id")));
  if (error) return { error: dbError(error) };
  revalidatePath("/admissions/programs");
  return { ok: true };
}

export async function saveTargets(_: ActionState, fd: FormData): Promise<ActionState> {
  const ctx = await guardAdmissions("approver");
  if (isErr(ctx)) return ctx;
  const yearId = String(fd.get("academic_year_id") ?? "");
  if (!yearId) return { error: "Chưa có năm học." };
  const rows: { academic_year_id: string; grade_id: string; target: number }[] = [];
  for (const [k, v] of fd.entries()) {
    if (!k.startsWith("t_")) continue;
    const n = Number(v);
    if (String(v).trim() === "" || !Number.isFinite(n) || n < 0) continue;
    rows.push({ academic_year_id: yearId, grade_id: k.slice(2), target: Math.min(9999, Math.floor(n)) });
  }
  if (!rows.length) return { error: "Nhập ít nhất một chỉ tiêu." };
  const { error } = await ctx.supabase.from("admission_targets").upsert(rows, { onConflict: "academic_year_id,grade_id" });
  if (error) return { error: dbError(error) };
  revalidatePath("/admissions/programs");
  revalidatePath("/admissions");
  return { ok: true, message: "Đã lưu chỉ tiêu." };
}

export async function saveBonusSettings(_: ActionState, fd: FormData): Promise<ActionState> {
  const ctx = await getCtx();
  if (!isOwnerLike(ctx.role)) return { error: "Chỉ Chủ đầu tư chỉnh mức thưởng." };
  const bonus = Math.round(Number(String(fd.get("bonus") ?? "0").replace(/[^0-9]/g, "")) || 0);
  const ref = Number(fd.get("referrer_pct"));
  const con = Number(fd.get("consultant_pct"));
  if (!(ref >= 0 && con >= 0 && Math.abs(ref + con - 100) < 0.01)) return { error: "% người giới thiệu + % người tư vấn phải bằng 100." };
  const days = Math.min(30, Math.max(1, Math.floor(Number(fd.get("followup_days")) || 3)));
  const now = new Date().toISOString();
  for (const [key, value] of [
    ["admission_bonus_per_student", bonus],
    ["admission_default_split", { referrer: ref, consultant: con }],
    ["admission_followup_days", days],
  ] as const) {
    const { error } = await ctx.supabase.from("app_settings").update({ value, updated_at: now }).eq("key", key);
    if (error) return { error: dbError(error) };
  }
  revalidatePath("/admissions/results");
  return { ok: true, message: "Đã lưu cấu hình thưởng." };
}


// ---------- Đội tuyển sinh (chỉ Chủ đầu tư) ----------
export async function saveTeamMember(_: ActionState, fd: FormData): Promise<ActionState> {
  const ctx = await getCtx();
  if (ctx.admissionsRole !== "owner") return { error: "Chỉ Chủ đầu tư thêm người vào đội tuyển sinh." };
  const p = z.object({ profile_id: z.string().uuid("Chọn cán bộ"), role: z.enum(["member", "approver"]) }).safeParse(Object.fromEntries(fd));
  if (!p.success) return { error: first(p.error) };
  const { error } = await ctx.supabase.from("admission_team").upsert({ ...p.data, added_by: ctx.userId }, { onConflict: "profile_id" });
  if (error) return { error: dbError(error) };
  revalidatePath("/admissions/team");
  return { ok: true, message: "Đã lưu." };
}

export async function removeTeamMember(_: ActionState, fd: FormData): Promise<ActionState> {
  const ctx = await getCtx();
  if (ctx.admissionsRole !== "owner") return { error: "Chỉ Chủ đầu tư bớt người khỏi đội tuyển sinh." };
  const { error } = await ctx.supabase.from("admission_team").delete().eq("profile_id", String(fd.get("profile_id")));
  if (error) return { error: dbError(error) };
  revalidatePath("/admissions/team");
  return { ok: true, message: "Đã bỏ khỏi đội tuyển sinh." };
}
