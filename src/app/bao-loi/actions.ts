"use server";

import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import type { ActionState } from "@/lib/auth";

/** Giới hạn độ dài và tốc độ được kiểm tra lại trong hàm submit_feedback ở database */
export async function sendFeedback(_: ActionState, fd: FormData): Promise<ActionState> {
  const p = z.object({
    kind: z.enum(["bug", "idea"]),
    content: z.string().trim().min(5).max(2000),
    page: z.string().max(200), name: z.string().max(120), contact: z.string().max(120),
  }).safeParse(Object.fromEntries(["kind", "content", "page", "name", "contact"].map((k) => [k, String(fd.get(k) ?? "")])));
  if (!p.success) return { error: "Hãy chọn loại và mô tả từ 5 đến 2000 ký tự." };
  const supabase = await createClient();
  const { error } = await supabase.rpc("submit_feedback", {
    p_site: "portal", p_kind: p.data.kind, p_content: p.data.content, p_page: p.data.page, p_name: p.data.name, p_contact: p.data.contact,
  });
  // P0001: thông báo tiếng Việt do hàm database đưa ra
  if (error) return { error: error.code === "P0001" ? error.message + "." : "Chưa gửi được. Vui lòng thử lại sau ít phút." };
  return { ok: true, message: "Đã gửi. Cảm ơn bạn đã phản hồi." };
}
