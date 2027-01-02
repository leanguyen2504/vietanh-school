"use server";

import { randomInt } from "node:crypto";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { dbError, guardModule, isErr, type ActionState } from "@/lib/auth";
import { PERMS } from "@/lib/roles";
import { studentEmail, validLoginCode } from "@/lib/student-login";
import { createAdminClient } from "@/lib/supabase/admin";

const PATH = "/cong-hoc-sinh";
const uuid = z.guid();

export async function togglePortal(_: ActionState, fd: FormData): Promise<ActionState> {
  const ctx = await guardModule("portal", ["admin"]);
  if (isErr(ctx)) return ctx;
  const on = fd.get("on") === "true";
  const { data, error } = await ctx.supabase.from("app_settings").update({ value: on, updated_at: new Date().toISOString() }).eq("key", "student_portal_enabled").select("key");
  if (error || !data?.length) return { error: error ? dbError(error) : "Chưa cài phần cơ sở dữ liệu của Cổng học sinh." };
  revalidatePath(PATH);
  return { ok: true, message: on ? "Đã mở Cổng học sinh." : "Đã đóng Cổng học sinh." };
}

export async function createOffering(_: ActionState, fd: FormData): Promise<ActionState> {
  const ctx = await guardModule("portal", PERMS.manageStudents);
  if (isErr(ctx)) return ctx;
  const opt = (max: number) => z.string().trim().max(max, `Tối đa ${max} ký tự.`).transform((v) => v || null);
  const p = z.object({
    title: z.string().trim().min(2, "Cần tên lớp.").max(120, "Tên lớp tối đa 120 ký tự."),
    description: opt(1000), schedule: opt(200),
    staff_id: z.union([uuid, z.literal("")]).transform((v) => v || null),
    capacity: z.string().transform((v) => (v ? Number(v) : null)).refine((v) => v === null || (Number.isInteger(v) && v >= 1 && v <= 500), "Số chỗ từ 1 đến 500."),
    closes_on: z.string().regex(/^(\d{4}-\d{2}-\d{2})?$/, "Hạn đăng ký chưa đúng.").transform((v) => v || null),
  }).safeParse(Object.fromEntries(["title", "description", "schedule", "staff_id", "capacity", "closes_on"].map((k) => [k, String(fd.get(k) ?? "")])));
  if (!p.success) return { error: p.error.issues[0].message };
  const grades = z.array(uuid).safeParse(fd.getAll("grade").map(String));
  if (!grades.success) return { error: "Khối không hợp lệ." };
  const year = ctx.years.find((y) => y.status === "active");
  if (!year) return { error: "Chưa có năm học đang dùng." };
  const { error } = await ctx.supabase.from("study_offerings").insert({ ...p.data, grade_ids: grades.data, academic_year_id: year.id, status: "draft" });
  if (error) return { error: dbError(error) };
  revalidatePath(PATH);
  return { ok: true, message: "Đã lưu bản nháp. Bấm Mở đăng ký khi muốn học sinh nhìn thấy." };
}

export async function setOfferingStatus(_: ActionState, fd: FormData): Promise<ActionState> {
  const ctx = await guardModule("portal", PERMS.manageStudents);
  if (isErr(ctx)) return ctx;
  const p = z.object({ id: uuid, status: z.enum(["open", "closed"]) }).safeParse(Object.fromEntries(fd));
  if (!p.success) return { error: "Yêu cầu không hợp lệ." };
  const { error } = await ctx.supabase.from("study_offerings").update({ status: p.data.status }).eq("id", p.data.id);
  if (error) return { error: dbError(error) };
  revalidatePath(PATH);
  return { ok: true, message: p.data.status === "open" ? "Đã mở đăng ký." : "Đã đóng đăng ký." };
}

export async function decideRegistration(_: ActionState, fd: FormData): Promise<ActionState> {
  const ctx = await guardModule("portal", PERMS.manageStudents);
  if (isErr(ctx)) return ctx;
  const { error } = await ctx.supabase.rpc("study_registration_decide", { p_id: String(fd.get("id")), p_status: String(fd.get("status")) });
  if (error) return { error: dbError(error) };
  revalidatePath(PATH);
  return { ok: true, message: "Đã lưu." };
}

export async function replyStudent(_: ActionState, fd: FormData): Promise<ActionState> {
  const ctx = await guardModule("portal");
  if (isErr(ctx)) return ctx;
  const id = uuid.safeParse(fd.get("student_id"));
  const body = String(fd.get("body") ?? "").trim();
  if (!id.success) return { error: "Học sinh không hợp lệ." };
  if (!body || body.length > 1000) return { error: "Tin nhắn cần có chữ và không quá 1000 ký tự." };
  const { error } = await ctx.supabase.rpc("staff_reply_student", { p_student: id.data, p_body: body });
  if (error) return { error: error.code === "42501" ? error.message : dbError(error) };
  revalidatePath(PATH);
  return { ok: true, message: "Đã gửi." };
}

/** Mật khẩu tạm dễ đọc, không có ký tự dễ nhầm (0/o, 1/l) */
const tempPassword = () => Array.from({ length: 10 }, () => "abcdefghjkmnpqrstuvwxyz23456789"[randomInt(31)]).join("");

/** Cấp tài khoản mới, hoặc đặt lại mật khẩu tạm cho tài khoản đã có. Mật khẩu chỉ hiện một lần, lần đăng nhập đầu phải đổi. */
export async function issueStudentAccount(_: ActionState, fd: FormData): Promise<ActionState> {
  const ctx = await guardModule("portal", PERMS.manageStudents);
  if (isErr(ctx)) return ctx;
  const id = uuid.safeParse(fd.get("student_id"));
  if (!id.success) return { error: "Học sinh không hợp lệ." };
  const { data: s } = await ctx.supabase.from("students").select("id, code, full_name, status").eq("id", id.data).maybeSingle();
  if (!s || s.status !== "studying") return { error: "Chỉ cấp tài khoản cho học sinh đang học." };
  const { data: acc, error: accErr } = await ctx.supabase.from("student_accounts").select("profile_id").eq("student_id", s.id).maybeSingle();
  if (accErr) return { error: "Chưa cài phần cơ sở dữ liệu của Cổng học sinh." };
  const admin = createAdminClient();
  if (!admin) return { error: "Máy chủ chưa có khóa SUPABASE_SERVICE_ROLE_KEY nên chưa cấp được tài khoản. Liên hệ quản trị hệ thống." };
  const password = tempPassword();

  if (acc) {
    // Không bao giờ đặt lại mật khẩu của tài khoản cán bộ qua đường này
    const { data: p } = await admin.from("profiles").select("role, staff_id, email").eq("id", acc.profile_id).single();
    if (!p || p.role || p.staff_id) return { error: "Tài khoản này không còn là tài khoản học sinh." };
    const { error: flagErr } = await admin.from("profiles").update({ must_change_password: true }).eq("id", acc.profile_id);
    if (flagErr) return { error: dbError(flagErr) };
    const { error } = await admin.auth.admin.updateUserById(acc.profile_id, { password });
    if (error) return { error: "Không đặt lại được mật khẩu: " + error.message };
    return { ok: true, message: `Tên đăng nhập ${String(p.email).split("@")[0]}, mật khẩu tạm ${password}. Ghi lại ngay, mật khẩu chỉ hiện một lần.` };
  }

  if (!validLoginCode(s.code)) return { error: "Mã học sinh có ký tự lạ nên không dùng làm tên đăng nhập được. Hãy sửa mã trước." };
  const { data: made, error } = await admin.auth.admin.createUser({
    email: studentEmail(s.code), password, email_confirm: true, user_metadata: { full_name: s.full_name, must_change_password: true },
  });
  if (error || !made.user) return { error: "Không tạo được tài khoản: " + (error?.message ?? "lỗi không rõ") };
  const uid = made.user.id;
  const { error: linkErr } = await ctx.supabase.from("student_accounts").insert({ profile_id: uid, student_id: s.id });
  const { error: actErr } = linkErr ? { error: linkErr } : await admin.from("profiles").update({ is_active: true }).eq("id", uid);
  if (actErr) {
    await admin.auth.admin.deleteUser(uid); // tài khoản vừa tạo, chưa dùng
    return { error: dbError(actErr) };
  }
  revalidatePath(PATH);
  return { ok: true, message: `Tên đăng nhập ${s.code.toLowerCase()}, mật khẩu tạm ${password}. Ghi lại ngay, mật khẩu chỉ hiện một lần.` };
}
