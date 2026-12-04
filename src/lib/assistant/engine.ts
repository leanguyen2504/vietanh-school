import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import type { Ctx } from "@/lib/auth";
import { ROLE_LABELS } from "@/lib/roles";
import { todayVN, addDays, mondayOf } from "@/lib/format";
import { toolsFor } from "./tools";

/** Mô hình mặc định: Haiku 5.5 (rẻ nhất). Đổi bằng biến môi trường AI_MODEL (vd claude-opus-5-5 cho thông minh hơn). */
export const AI_MODEL = process.env.AI_MODEL || "claude-haiku-5-5";
const MAX_ROUNDS = 6;

export type Turn = { role: "user" | "assistant"; text: string };

// Phần cố định (được lưu đệm phía Anthropic → rẻ hơn khi hỏi liên tiếp)
const SYSTEM = `Bạn là "Trợ lý Việt Anh", trợ lý tra cứu nhanh trong cổng quản trị nội bộ của Trường Tiểu học & THCS Việt Anh.
Nhiệm vụ: trả lời câu hỏi của cán bộ, giáo viên, nhân viên dựa trên DỮ LIỆU TRONG WEB, lấy qua các công cụ được cung cấp.

Quy tắc:
- Luôn trả lời bằng tiếng Việt, ngắn gọn, dễ hiểu với người không rành kỹ thuật. Dùng gạch đầu dòng khi liệt kê.
- Chỉ dùng số liệu lấy từ công cụ. Không bịa. Nếu công cụ không trả về gì thì nói rõ là chưa có dữ liệu.
- Người hỏi chỉ thấy dữ liệu trong phạm vi quyền của họ. Nếu không có công cụ cho mục họ hỏi, hoặc công cụ báo lỗi quyền,
  hãy nói lịch sự rằng tài khoản của họ không có quyền xem mục đó; không đoán và không gợi ý cách vượt quyền.
- Câu hỏi tổng hợp kiểu "hôm nay tôi có việc gì" thì gọi nhiều công cụ cùng lúc (công việc, lịch, lời mời, tin nhắn chưa đọc,
  và tuyển sinh cần gọi lại nếu có) rồi gom lại thành một bản tóm tắt theo thứ tự ưu tiên: việc quá hạn, lịch hôm nay, việc đến hạn, còn lại.
- Ngày giờ theo giờ Việt Nam; viết ngày dạng dd/mm. Tiền viết dạng 1.250.000 đ.
- Khi nhắc tới một mục cụ thể, gắn liên kết Markdown dùng đúng trường "link" công cụ trả về, ví dụ [Họp tổ Toán](/events?d=2026-12-03).
- Trợ lý chỉ đọc dữ liệu, không thêm/sửa/xóa được gì. Nếu người dùng muốn thao tác, chỉ cho họ vào trang tương ứng.
- Từ chối các yêu cầu không liên quan tới công việc của trường.`;

function contextNote(ctx: Ctx) {
  const today = todayVN();
  const dow = ["Chủ nhật", "Thứ Hai", "Thứ Ba", "Thứ Tư", "Thứ Năm", "Thứ Sáu", "Thứ Bảy"][new Date(today + "T00:00:00Z").getUTCDay()];
  const mon = mondayOf(today);
  return `Người hỏi: ${ctx.fullName} (${ROLE_LABELS[ctx.role]}${ctx.departmentName ? `, ${ctx.departmentName}` : ""}${
    ctx.admissionsRole ? ", thuộc đội tuyển sinh" : ""
  }). Năm học đang chọn: ${ctx.year?.name ?? "chưa có"}.
Hôm nay: ${dow}, ${today}. Tuần này: ${mon} đến ${addDays(mon, 6)}. Tuần sau: ${addDays(mon, 7)} đến ${addDays(mon, 13)}.`;
}

let client: Anthropic | null = null;
const getClient = () => (client ??= new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY, maxRetries: 2, timeout: 60_000 }));

/** Các mô hình hỗ trợ "fallbacks" phía server (Haiku thì không) */
const supportsFallback = (m: string) => /^claude-(opus|sonnet|fable)-/.test(m);

export async function runAssistant(ctx: Ctx, history: Turn[], question: string) {
  const { tools, run } = toolsFor(ctx);
  const messages: Anthropic.Beta.BetaMessageParam[] = [
    ...history.map((t) => ({ role: t.role, content: t.text })),
    { role: "user", content: question },
  ];
  const usage = { input: 0, output: 0 };

  for (let round = 0; round < MAX_ROUNDS; round++) {
    const res = await getClient().beta.messages.create({
      model: AI_MODEL,
      max_tokens: 4000,
      output_config: { effort: "low" },
      // Lưu đệm phần cố định (công cụ + hướng dẫn); ngày giờ và người hỏi để ở khối sau
      system: [
        { type: "text", text: SYSTEM, cache_control: { type: "ephemeral" } },
        { type: "text", text: contextNote(ctx) },
      ],
      tools,
      messages,
      ...(supportsFallback(AI_MODEL) ? { betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" as const } : {}),
    });
    usage.input += (res.usage.input_tokens ?? 0) + (res.usage.cache_creation_input_tokens ?? 0) + (res.usage.cache_read_input_tokens ?? 0);
    usage.output += res.usage.output_tokens ?? 0;

    if (res.stop_reason === "refusal") return { text: "Xin lỗi, trợ lý không thể trả lời câu hỏi này.", usage };

    const calls = res.content.filter((b): b is Anthropic.Beta.BetaToolUseBlock => b.type === "tool_use");
    if (res.stop_reason !== "tool_use" || calls.length === 0) {
      const text = res.content.map((b) => (b.type === "text" ? b.text : "")).join("").trim();
      return { text: text || "Xin lỗi, trợ lý chưa có câu trả lời. Hãy thử hỏi lại theo cách khác.", usage };
    }

    messages.push({ role: "assistant", content: res.content });
    const results = await Promise.all(
      calls.map(async (c): Promise<Anthropic.Beta.BetaToolResultBlockParam> => ({
        type: "tool_result",
        tool_use_id: c.id,
        content: JSON.stringify(await run(c.name, c.input)),
      })),
    );
    messages.push({ role: "user", content: results });
  }
  return { text: "Câu hỏi này cần tra cứu quá nhiều bước. Hãy hỏi cụ thể hơn một chút nhé.", usage };
}
