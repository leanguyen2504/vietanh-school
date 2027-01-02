"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { dbError, type ActionState } from "@/lib/auth";
import { getStudent } from "@/lib/student";

/** Mọi kiểm tra quyền (đúng học sinh, đúng khối, còn chỗ, đúng giáo viên) nằm trong hàm database. */
async function call(fn: string, idKey: string, fd: FormData, extra: Record<string, string>, message: string): Promise<ActionState> {
  const id = z.guid().safeParse(fd.get(idKey));
  if (!id.success) return { error: "Yêu cầu không hợp lệ." };
  const { supabase } = await getStudent();
  const { error } = await supabase.rpc(fn, { [fn === "student_send" ? "p_staff" : "p_offering"]: id.data, ...extra });
  if (error) return { error: dbError(error) };
  revalidatePath("/hoc-sinh", "layout");
  return { ok: true, message };
}

export async function registerStudy(_: ActionState, fd: FormData) {
  return call("student_register", "id", fd, {}, "Đã gửi đăng ký. Em chờ nhà trường duyệt nhé.");
}
export async function cancelStudy(_: ActionState, fd: FormData) {
  return call("student_cancel", "id", fd, {}, "Đã hủy đăng ký.");
}
export async function sendToTeacher(_: ActionState, fd: FormData): Promise<ActionState> {
  const body = String(fd.get("body") ?? "").trim();
  if (!body || body.length > 1000) return { error: "Tin nhắn cần có chữ và không quá 1000 ký tự." };
  return call("student_send", "staff_id", fd, { p_body: body }, "Đã gửi.");
}
