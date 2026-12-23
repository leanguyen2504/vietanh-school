export const PURPOSES: Record<string, string> = {
  diagnostic: "Khảo sát đầu vào", periodic: "Kiểm tra định kỳ", final: "Đánh giá đầu ra", practice: "Đề luyện / thi thử",
};
export const KINDS: Record<string, string> = {
  single: "Một đáp án", multi: "Nhiều đáp án", true_false: "Đúng / Sai", short: "Trả lời ngắn", essay: "Tự luận", rubric: "Phiếu chấm mức",
};
export const COGNITIVE: Record<string, string> = { NB: "Nhận biết", TH: "Thông hiểu", VD: "Vận dụng" };
export const EXAM_STATUS: Record<string, { label: string; tone: "neutral" | "success" | "warning" }> = {
  draft: { label: "Bản nháp", tone: "warning" }, ready: { label: "Sẵn sàng", tone: "success" }, archived: { label: "Lưu trữ", tone: "neutral" },
};
export const SESSION_STATUS: Record<string, { label: string; tone: "neutral" | "success" | "warning" }> = {
  draft: { label: "Chuẩn bị", tone: "warning" }, open: { label: "Đang mở", tone: "success" }, closed: { label: "Đã đóng", tone: "neutral" },
};
export const ATTEMPT_STATUS: Record<string, { label: string; tone: "neutral" | "success" | "warning" | "info" }> = {
  in_progress: { label: "Đang làm", tone: "info" }, submitted: { label: "Chờ chấm", tone: "warning" }, graded: { label: "Đã chấm", tone: "success" },
};
export const num = (v: number | null | undefined, d = 1) => (v == null ? "—" : Number(v).toLocaleString("vi-VN", { maximumFractionDigits: d }));
export const pct = (v: number | null | undefined) => (v == null ? "—" : `${num(v)}%`);
export const fmtCode = (c: string) => `${c.slice(0, 5)}-${c.slice(5)}`;
