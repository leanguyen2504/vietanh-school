"use server";

import { guard, isErr } from "@/lib/auth";
import { MODULE_ACCESS } from "@/lib/roles";
import { answerQuestion, type Answer } from "@/lib/assistant/answers";

export type AskResult = { ok: true; answer: Answer } | { ok: false; error: string };

/** Trả lời tự động từ dữ liệu web, không dùng AI nên không tốn phí */
export async function askAssistant(question: string): Promise<AskResult> {
  const ctx = await guard(MODULE_ACCESS.assistant);
  if (isErr(ctx)) return { ok: false, error: ctx.error ?? "Bạn không có quyền dùng trợ lý." };
  const q = String(question ?? "").trim().slice(0, 300);
  if (q.length < 2) return { ok: false, error: "Hãy nhập câu hỏi." };
  try {
    return { ok: true, answer: await answerQuestion(ctx, q) };
  } catch (e) {
    console.error("assistant error", q, e);
    const detail = e instanceof Error ? e.message : String(e);
    return { ok: false, error: `Có lỗi khi tra cứu, bạn thử lại nhé. (Chi tiết: ${detail.slice(0, 200)})` };
  }
}
