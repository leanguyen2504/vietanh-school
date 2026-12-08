import "server-only";
import type { Ctx } from "@/lib/auth";

export type TtEntry = {
  id: string; class_id: string; day: number; session: "sang" | "chieu"; period: number;
  start_time: string | null; end_time: string | null; subject: string; detail: string | null;
  staff_id: string | null; teacher_label: string | null; note: string | null; effective_from: string;
  classes?: { name: string } | null; staff?: { full_name: string } | null;
};

export const DAY_LABEL: Record<number, string> = { 2: "Thứ Hai", 3: "Thứ Ba", 4: "Thứ Tư", 5: "Thứ Năm", 6: "Thứ Sáu", 7: "Thứ Bảy" };
export const SESSION_LABEL = { sang: "Sáng", chieu: "Chiều" } as const;

const SELECT = "id, class_id, day, session, period, start_time, end_time, subject, detail, staff_id, teacher_label, note, effective_from, classes(name), staff(full_name)";

/** Chỉ giữ bản TKB mới nhất đã có hiệu lực (ngày áp dụng ≤ hôm nay; chưa có thì lấy bản sớm nhất) cho từng lớp */
function latest(rows: TtEntry[], today: string) {
  const dates = new Map<string, Set<string>>();
  for (const r of rows) dates.set(r.class_id, (dates.get(r.class_id) ?? new Set()).add(r.effective_from));
  const pick = new Map<string, string>();
  for (const [cls, set] of dates) {
    const all = [...set].sort();
    const past = all.filter((d) => d <= today);
    pick.set(cls, past.length ? past[past.length - 1] : all[0]);
  }
  return rows.filter((r) => pick.get(r.class_id) === r.effective_from);
}

export async function loadTimetable(ctx: Ctx, by: { classId?: string; staffId?: string; yearId?: string }, today: string) {
  let q = ctx.supabase.from("timetable_entries").select(SELECT).limit(3000);
  if (by.classId) q = q.eq("class_id", by.classId);
  if (by.staffId) q = q.eq("staff_id", by.staffId);
  if (by.yearId) q = q.eq("academic_year_id", by.yearId);
  const { data } = await q;
  return latest((data ?? []) as any as TtEntry[], today);
}

/** Các dòng (buổi, tiết) có trong TKB, kèm giờ học hay gặp nhất */
export function slotRows(rows: TtEntry[]) {
  const m = new Map<string, { session: "sang" | "chieu"; period: number; time: string }>();
  for (const r of rows) {
    const k = `${r.session}-${r.period}`;
    if (!m.has(k)) m.set(k, { session: r.session, period: r.period, time: r.start_time && r.end_time ? `${r.start_time}–${r.end_time}` : "" });
  }
  return [...m.values()].sort((a, b) => (a.session === b.session ? a.period - b.period : a.session === "sang" ? -1 : 1));
}

export const daysOf = (rows: TtEntry[]) => [...new Set(rows.map((r) => r.day))].sort((a, b) => a - b);

/** Số tiết/tuần của một giáo viên: tiết ghép nhiều lớp chỉ tính một lần */
export const weeklyPeriods = (rows: TtEntry[]) => new Set(rows.map((r) => `${r.day}-${r.session}-${r.period}`)).size;
