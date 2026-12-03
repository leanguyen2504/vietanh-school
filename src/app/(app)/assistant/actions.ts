"use server";

import Anthropic from "@anthropic-ai/sdk";
import { z } from "zod";
import { guard, isErr } from "@/lib/auth";
import { MODULE_ACCESS } from "@/lib/roles";
import { runAssistant } from "@/lib/assistant/engine";
import { aiLimits } from "@/lib/assistant/limits";

const Input = z.object({
  question: z.string().trim().min(2, "Hãy nhập câu hỏi.").max(500, "Câu hỏi tối đa 500 ký tự."),
  history: z
    .array(z.object({ role: z.enum(["user", "assistant"]), text: z.string().max(6000) }))
    .max(20)
    .default([]),
});

export type AskResult = { ok: true; answer: string; used: number; limit: number } | { ok: false; error: string; used?: number; limit?: number };

export async function askAssistant(raw: { question: string; history?: { role: "user" | "assistant"; text: string }[] }): Promise<AskResult> {
  const ctx = await guard(MODULE_ACCESS.assistant);
  if (isErr(ctx)) return { ok: false, error: ctx.error ?? "Bạn không có quyền dùng trợ lý." };
  if (!process.env.ANTHROPIC_API_KEY) return { ok: false, error: "Trợ lý AI chưa được bật: quản trị cần thêm khóa ANTHROPIC_API_KEY trên Vercel." };

  const parsed = Input.safeParse(raw);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Câu hỏi không hợp lệ." };
  const { question } = parsed.data;
  // Chỉ gửi kèm 6 lượt gần nhất để câu hỏi nối tiếp vẫn hiểu ngữ cảnh mà không tốn nhiều
  const history = parsed.data.history.slice(-6);
  while (history.length && history[0].role !== "user") history.shift();

  const { perUser, school } = aiLimits();
  const { data: quota, error: qErr } = await ctx.supabase.rpc("ai_take_quota", { p_user_limit: perUser, p_school_limit: school });
  if (qErr) return { ok: false, error: "Trợ lý AI chưa được cài đặt xong: quản trị cần chạy file SQL 0012_ai_assistant.sql trên Supabase." };
  const q = (Array.isArray(quota) ? quota[0] : quota) as { allowed: boolean; used: number; reason: string | null } | undefined;
  if (!q?.allowed) {
    const msg =
      q?.reason === "school_limit"
        ? "Hôm nay toàn trường đã dùng hết lượt hỏi trợ lý. Mời quay lại vào ngày mai."
        : `Bạn đã dùng hết ${perUser} câu hỏi hôm nay. Mời quay lại vào ngày mai.`;
    return { ok: false, error: msg, used: q?.used, limit: perUser };
  }

  try {
    const { text, usage } = await runAssistant(ctx, history, question);
    await ctx.supabase.rpc("ai_record_tokens", { p_input: usage.input, p_output: usage.output });
    return { ok: true, answer: text, used: q.used, limit: perUser };
  } catch (e) {
    console.error("assistant error", e);
    let msg = "Trợ lý đang gặp sự cố, bạn thử lại sau ít phút nhé.";
    if (e instanceof Anthropic.AuthenticationError) msg = "Khóa ANTHROPIC_API_KEY không đúng hoặc đã bị thu hồi. Báo quản trị kiểm tra lại.";
    else if (e instanceof Anthropic.RateLimitError) msg = "Trợ lý đang quá tải, bạn thử lại sau ít phút nhé.";
    else if (e instanceof Anthropic.APIError && e.status === 400 && /credit|billing/i.test(e.message)) msg = "Tài khoản Claude API của trường đã hết tiền. Báo quản trị nạp thêm.";
    return { ok: false, error: msg, used: q.used, limit: perUser };
  }
}
