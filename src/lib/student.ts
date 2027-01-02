import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export type StudentMe = {
  id: string; code: string; full_name: string; year: string | null; class_id: string | null; class_name: string | null; room: string | null;
  teachers: { staff_id: string; name: string; homeroom: boolean; subjects: string | null }[];
  timetable: { day: number; session: "sang" | "chieu"; period: number; start: string | null; end: string | null; subject: string; detail: string | null }[];
};

/** Học sinh đang đăng nhập. Database trả null khi cổng tắt, tài khoản khóa hoặc không phải học sinh; khi đó trang chủ tự đưa về đúng nơi. */
export const getStudent = cache(async () => {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const { data } = await supabase.rpc("student_me");
  if (!data) redirect("/");
  return { supabase, me: data as StudentMe };
});
