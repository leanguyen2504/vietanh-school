"use server";

import { z } from "zod";
import { failed, isPhone, type FormState } from "@/lib/form";
import { db } from "@/lib/supabase";


/** Ứng viên nộp hồ sơ: hồ sơ vào mục Tuyển dụng của hệ thống quản trị, BGH và Văn phòng nhận thông báo. */
export async function submitApplication(prev: FormState, fd: FormData): Promise<FormState> {
  if (String(fd.get("website") ?? "")) return { ok: true, message: "Cảm ơn anh/chị!" };
  const p = z.object({
    slug: z.string().trim().min(3).max(120),
    full_name: z.string().trim().min(2, "Vui lòng nhập họ tên").max(120),
    date_of_birth: z.string().optional().transform((v) => (v && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : null)),
    phone: z.string().trim().max(20, "Số điện thoại quá dài").refine(isPhone, "Vui lòng nhập số điện thoại gồm 9–12 chữ số"),
    email: z.string().trim().email("Email chưa đúng").optional().or(z.literal("")).transform((v) => v || null),
    experience: z.string().trim().max(3000, "Nội dung tối đa 3000 ký tự").optional().transform((v) => v || null),
    cv_url: z.string().trim().max(500, "Link CV quá dài (tối đa 500 ký tự)").optional().transform((v) => v || null)
      .refine((v) => !v || /^https?:\/\//.test(v), "Link CV phải bắt đầu bằng http:// hoặc https://"),
  }).safeParse(Object.fromEntries(fd));
  if (!p.success) return failed(prev, fd, { zod: p.error });
  const d = p.data;
  const { error } = await db().rpc("submit_job_application", {
    p_slug: d.slug, p_full_name: d.full_name, p_date_of_birth: d.date_of_birth, p_phone: d.phone,
    p_email: d.email, p_experience: d.experience, p_cv_url: d.cv_url,
  });
  if (error) return failed(prev, fd, { error: /Số điện thoại|Cần|bận|dài|hết hạn|Link CV/.test(error.message) ? error.message : "Chưa gửi được, vui lòng thử lại hoặc gọi điện cho nhà trường." });
  return { ok: true, message: "Nhà trường đã nhận hồ sơ của anh/chị và sẽ liên hệ nếu phù hợp. Xin cảm ơn!" };
}
