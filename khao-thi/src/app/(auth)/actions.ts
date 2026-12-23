"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import type { ActionState } from "@/lib/auth";

export async function signIn(_: ActionState, fd: FormData): Promise<ActionState> {
  const p = z.object({ email: z.string().email(), password: z.string().min(1).max(200) }).safeParse({ email: fd.get("email"), password: fd.get("password") });
  if (!p.success) return { error: "Vui lòng nhập email và mật khẩu hợp lệ." };
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword(p.data);
  if (error) return { error: "Email hoặc mật khẩu không đúng." };
  redirect("/");
}

/** Chỉ thoát ở web này, không đăng xuất phiên bên Cổng quản trị */
export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut({ scope: "local" });
  redirect("/login");
}
