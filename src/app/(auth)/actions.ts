"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import type { ActionState } from "@/lib/auth";
import { isInternalAddress, loginEmail, usesStaffCode } from "@/lib/student-login";

export async function signIn(_: ActionState, fd: FormData): Promise<ActionState> {
  const parsed = z.object({ email: z.string().email(), password: z.string().min(1) }).safeParse({
    email: loginEmail(String(fd.get("email") ?? "")), password: fd.get("password"),
  });
  if (!parsed.success) return { error: "Vui lòng nhập email (hoặc mã cán bộ, mã học sinh) và mật khẩu." };
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword(parsed.data);
  if (error) return { error: "Tên đăng nhập hoặc mật khẩu không đúng." + (usesStaffCode(parsed.data.email) ? " Nếu đã đổi sang email, hãy đăng nhập bằng email đó." : "") };
  redirect("/");
}

async function siteUrl() {
  if (process.env.NEXT_PUBLIC_SITE_URL) return process.env.NEXT_PUBLIC_SITE_URL.replace(/\/$/, "");
  const h = await headers();
  return `${h.get("x-forwarded-proto") ?? "http"}://${h.get("host")}`;
}

export async function forgotPassword(_: ActionState, fd: FormData): Promise<ActionState> {
  const email = z.string().email().safeParse(fd.get("email"));
  if (!email.success) return { error: "Email không hợp lệ." };
  if (isInternalAddress(email.data)) return { error: "Tài khoản đăng nhập bằng mã không có hộp thư. Hãy nhờ quản trị hệ thống cấp lại mật khẩu." };
  const supabase = await createClient();
  await supabase.auth.resetPasswordForEmail(email.data, { redirectTo: `${await siteUrl()}/auth/callback?next=/auth/reset` });
  // Luôn trả cùng một thông điệp để không lộ email nào có tài khoản
  return { ok: true, message: "Nếu email có tài khoản, hệ thống đã gửi liên kết đặt lại mật khẩu. Vui lòng kiểm tra hộp thư." };
}

/** Edge Function doi-email chỉ đổi cho chính người đang đăng nhập, và chỉ khi họ còn dùng mã */
async function attachEmail(supabase: Awaited<ReturnType<typeof createClient>>, input: string, again: string): Promise<{ email?: string; error?: string }> {
  const email = z.string().email().safeParse(input);
  if (!email.success) return { error: "Email không hợp lệ." };
  if (input.toLowerCase() !== again.trim().toLowerCase()) return { error: "Hai ô email không khớp." };
  const { data, error } = await supabase.functions.invoke("doi-email", { body: { email: email.data } });
  if (error) {
    const body = await (error as any).context?.json?.().catch(() => null);
    return { error: body?.error ?? "Chưa đổi được email. Bạn có thể để trống ô email và đổi mật khẩu trước." };
  }
  return { email: data.email };
}

export async function addEmail(_: ActionState, fd: FormData): Promise<ActionState> {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) return { error: "Phiên đăng nhập đã hết hạn." };
  const r = await attachEmail(supabase, String(fd.get("email") ?? "").trim(), String(fd.get("email2") ?? ""));
  if (r.error) return { error: r.error };
  revalidatePath("/account");
  return { ok: true, message: `Đã đổi. Từ lần sau, hãy đăng nhập bằng email ${r.email}.` };
}

export async function updatePassword(_: ActionState, fd: FormData): Promise<ActionState> {
  const pw = String(fd.get("password") ?? "");
  const pw2 = String(fd.get("password2") ?? "");
  if (pw.length < 8) return { error: "Mật khẩu cần ít nhất 8 ký tự." };
  if (pw !== pw2) return { error: "Hai mật khẩu không khớp." };
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) return { error: "Phiên đặt lại mật khẩu đã hết hạn. Hãy yêu cầu liên kết mới." };
  // Cán bộ đăng nhập bằng mã có thể gắn email của mình cùng lúc (để trống thì vẫn dùng mã)
  const newEmail = usesStaffCode(data.user.email) ? String(fd.get("email") ?? "").trim() : "";
  let note = "";
  if (newEmail) {
    const r = await attachEmail(supabase, newEmail, String(fd.get("email2") ?? ""));
    if (r.error) return { error: r.error };
    note = ` Từ lần sau, hãy đăng nhập bằng email ${r.email}.`;
  }
  const { error } = await supabase.auth.updateUser({ password: pw });
  if (error) {
    if (note) return { error: "Đã đổi email nhưng chưa đổi được mật khẩu. Hãy chọn một mật khẩu khác, đủ mạnh và khác mật khẩu cũ." + note };
    if (/different from the old/i.test(error.message)) return { error: "Mật khẩu mới phải khác mật khẩu cũ." };
    if (/weak|at least/i.test(error.message)) return { error: "Mật khẩu quá yếu, hãy dùng mật khẩu dài hơn và khó đoán hơn." };
    return { error: "Không đổi được mật khẩu: " + error.message };
  }
  // Hạ cờ "bắt buộc đổi mật khẩu" ở máy chủ (chỉ cho chính người vừa đổi mật khẩu)
  await supabase.rpc("complete_password_change");
  return { ok: true, message: "Đã đổi mật khẩu thành công." + note };
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}
