"use server";

import { z } from "zod";
import { failed, isPhone, type FormState } from "@/lib/form";
import { db } from "@/lib/supabase";

const id = z.string().optional().transform((v) => (v && /^[0-9a-f-]{36}$/i.test(v) ? v : null));

/** Gửi đăng ký tư vấn: hồ sơ vào thẳng mục Tuyển sinh của hệ thống quản trị (nguồn "Website"). */
export async function submitRegistration(prev: FormState, fd: FormData): Promise<FormState> {
  // Ô ẩn chống spam: người thật không điền
  if (String(fd.get("website") ?? "")) return { ok: true, message: "Cảm ơn quý phụ huynh!" };
  const p = z.object({
    student_name: z.string().trim().min(2, "Vui lòng nhập họ tên học sinh").max(120),
    date_of_birth: z.string().optional().transform((v) => (v && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : null)),
    grade_id: id,
    program_id: id,
    parent_name: z.string().trim().min(2, "Vui lòng nhập họ tên phụ huynh").max(120),
    parent_phone: z.string().trim().max(20, "Số điện thoại quá dài").refine(isPhone, "Vui lòng nhập số điện thoại gồm 9–12 chữ số"),
    parent_email: z.string().trim().email("Email chưa đúng").optional().or(z.literal("")).transform((v) => v || null),
    note: z.string().trim().max(1000, "Nội dung tối đa 1000 ký tự").optional().transform((v) => v || null),
  }).safeParse(Object.fromEntries(fd));
  if (!p.success) return failed(prev, fd, { zod: p.error });
  const d = p.data;
  const { error } = await db().rpc("submit_admission_lead", {
    p_student_name: d.student_name, p_date_of_birth: d.date_of_birth, p_grade_id: d.grade_id, p_program_id: d.program_id,
    p_parent_name: d.parent_name, p_parent_phone: d.parent_phone, p_parent_email: d.parent_email, p_note: d.note, p_ref: null, p_source: "website",
  });
  if (error) return failed(prev, fd, { error: /Số điện thoại|Cần|bận|dài/.test(error.message) ? error.message : "Chưa gửi được, vui lòng thử lại hoặc gọi điện cho nhà trường." });
  return { ok: true, message: "Nhà trường đã nhận đăng ký. Thầy cô sẽ liên hệ với quý phụ huynh trong thời gian sớm nhất. Xin cảm ơn!" };
}
