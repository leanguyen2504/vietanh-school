import type { ZodError } from "zod";

export type FormState = {
  ok?: boolean; message?: string;
  /** Lỗi chung, và lỗi theo từng ô */
  error?: string; fields?: Record<string, string>;
  /** Nội dung đã điền, trả lại để người dùng không phải nhập lại */
  values?: Record<string, string>;
  /** Số lần gửi lỗi: dùng làm key để biểu mẫu dựng lại với `values` */
  attempt?: number;
};

export const isPhone = (v: string) => {
  const n = v.replace(/\D/g, "").length;
  return /^[0-9+ .()-]+$/.test(v) && n >= 9 && n <= 12;
};

export function failed(prev: FormState, fd: FormData, e: { zod?: ZodError; error?: string }): FormState {
  const values: Record<string, string> = {};
  // Chỉ trả lại các ô chữ, có giới hạn độ dài
  for (const [k, v] of fd) if (typeof v === "string" && !k.startsWith("$")) values[k] = v.slice(0, 5000);
  const fields: Record<string, string> = {};
  for (const i of e.zod?.issues ?? []) fields[String(i.path[0])] ??= i.message;
  return { error: e.error ?? "Vui lòng kiểm tra lại các ô được đánh dấu.", fields, values, attempt: (prev.attempt ?? 0) + 1 };
}
