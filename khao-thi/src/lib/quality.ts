/** Quy tắc so kết quả với KPI. Hàm thuần, có kiểm thử ở tests/khao-thi.test.ts. */
export type ClassRow = {
  program_id: string; class_id: string; class_name: string; subject_code: string; subject_name: string; sort_order: number; grade_number: number;
  enrolled: number; assessed: number; met_count: number; avg_pct: number | null; pass_rate: number | null; avg_growth: number | null; growth_n: number;
  kpi_mastery_pct: number; kpi_pass_rate: number; kpi_avg_pct: number; plan_status: string;
};
export type StatusKey = "none" | "partial" | "met" | "near" | "below";
export const STATUS: Record<StatusKey, { label: string; mark: string; tone: "neutral" | "info" | "success" | "warning" | "danger" }> = {
  none: { label: "Chưa có kết quả", mark: "·", tone: "neutral" },
  partial: { label: "Chưa đủ bài", mark: "…", tone: "info" },
  met: { label: "Đạt KPI", mark: "✓", tone: "success" },
  near: { label: "Gần đạt", mark: "~", tone: "warning" },
  below: { label: "Chưa đạt", mark: "!", tone: "danger" },
};
/** Phải có ít nhất 80% sĩ số có kết quả thì mới kết luận về lớp */
export const MIN_ASSESSED = 0.8;
/** Dưới 10 kết quả thì tỉ lệ % dao động mạnh, chỉ để tham khảo */
export const SMALL_SAMPLE = 10;

const ratio = (v: number, kpi: number) => (kpi <= 0 ? 1 : Math.min(1, v / kpi));

/** Mức hoàn thành KPI (0–100): trung bình của hai chỉ tiêu (tỉ lệ học sinh đạt, điểm % trung bình), mỗi chỉ tiêu tối đa 100 */
export function completion(r: Pick<ClassRow, "pass_rate" | "avg_pct" | "kpi_pass_rate" | "kpi_avg_pct">): number | null {
  if (r.pass_rate == null || r.avg_pct == null) return null;
  return Math.round(((ratio(r.pass_rate, r.kpi_pass_rate) + ratio(r.avg_pct, r.kpi_avg_pct)) / 2) * 1000) / 10;
}

export function classStatus(r: ClassRow): StatusKey {
  if (!r.assessed || r.avg_pct == null || r.pass_rate == null) return "none";
  if (r.assessed < r.enrolled * MIN_ASSESSED) return "partial";
  if (r.pass_rate >= r.kpi_pass_rate && r.avg_pct >= r.kpi_avg_pct) return "met";
  return (completion(r) ?? 0) >= 90 ? "near" : "below";
}

export type TeacherSummary = {
  status: StatusKey; classes: number; concluded: number; results: number;
  avg: number | null; passRate: number | null; completion: number | null; growth: number | null; notes: string[];
};

/** Gộp các lớp – môn một giáo viên dạy, trọng số theo số học sinh có kết quả. Chỉ dùng lớp đã đủ bài. */
export function teacherSummary(rows: ClassRow[]): TeacherSummary {
  const ok = rows.filter((r) => !["none", "partial"].includes(classStatus(r)));
  const n = ok.reduce((s, r) => s + r.assessed, 0);
  const w = (f: (r: ClassRow) => number | null) => (n ? Math.round((ok.reduce((s, r) => s + (f(r) ?? 0) * r.assessed, 0) / n) * 10) / 10 : null);
  const gn = ok.reduce((s, r) => s + r.growth_n, 0);
  const growth = gn ? Math.round((ok.reduce((s, r) => s + (r.avg_growth ?? 0) * r.growth_n, 0) / gn) * 10) / 10 : null;
  const comp = w(completion);
  const notes: string[] = [];
  let status: StatusKey = "none";
  if (!ok.length) status = rows.some((r) => r.assessed > 0) ? "partial" : "none";
  else if (ok.every((r) => classStatus(r) === "met")) status = "met";
  else status = (comp ?? 0) >= 90 ? "near" : "below";
  if (ok.length && n < SMALL_SAMPLE) notes.push(`Chỉ có ${n} kết quả, dùng để tham khảo`);
  if (growth != null && growth >= 5 && status !== "met") notes.push("Học sinh tiến bộ rõ so với đầu vào");
  if (ok.length && growth == null) notes.push("Chưa có khảo sát đầu vào để đo tiến bộ");
  if (rows.length > ok.length && ok.length) notes.push(`${rows.length - ok.length} lớp – môn chưa đủ bài`);
  return { status, classes: rows.length, concluded: ok.length, results: n, avg: w((r) => r.avg_pct), passRate: w((r) => r.pass_rate), completion: comp, growth, notes };
}
