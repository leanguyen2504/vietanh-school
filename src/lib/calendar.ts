/** Dùng chung cho mục Lịch: loại lịch, màu, tính trùng giờ và giờ trống (giờ Việt Nam, UTC+7 cố định). */

export type EventKind = "meeting" | "work" | "school" | "personal" | "leadership";
export type AttendeeStatus = "pending" | "accepted" | "declined";

export const KINDS: { key: EventKind; label: string; dot: string; chip: string; block: string }[] = [
  { key: "meeting", label: "Họp", dot: "bg-sky-500", chip: "bg-sky-100 text-sky-800", block: "border-sky-500 bg-sky-50 text-sky-900" },
  { key: "work", label: "Công tác", dot: "bg-emerald-500", chip: "bg-emerald-100 text-emerald-800", block: "border-emerald-500 bg-emerald-50 text-emerald-900" },
  { key: "school", label: "Sự kiện trường", dot: "bg-amber-500", chip: "bg-amber-100 text-amber-800", block: "border-amber-500 bg-amber-50 text-amber-900" },
  { key: "personal", label: "Việc cá nhân", dot: "bg-violet-500", chip: "bg-violet-100 text-violet-800", block: "border-violet-500 bg-violet-50 text-violet-900" },
  { key: "leadership", label: "Lịch Ban Giám hiệu", dot: "bg-rose-500", chip: "bg-rose-100 text-rose-800", block: "border-rose-500 bg-rose-50 text-rose-900" },
];
export const kindOf = (k?: string | null) => KINDS.find((x) => x.key === k) ?? KINDS[1];

export const ATTENDEE_LABEL: Record<AttendeeStatus, string> = { pending: "Chờ trả lời", accepted: "Tham gia", declined: "Từ chối" };

/** Vai trò được tạo "Lịch Ban Giám hiệu" (khớp RLS: admin, principal; Chủ đầu tư tính như BGH). */
export const LEADERSHIP_ROLES = ["admin", "principal"] as const;

const VN_MS = 7 * 3600 * 1000;
const HOUR = 3600 * 1000;

/** Ngày (YYYY-MM-DD) theo giờ Việt Nam */
export const vnDay = (iso: string) => new Date(new Date(iso).getTime() + VN_MS).toISOString().slice(0, 10);
/** Số phút tính từ 0:00 giờ Việt Nam */
export const vnMinutes = (iso: string) => {
  const d = new Date(new Date(iso).getTime() + VN_MS);
  return d.getUTCHours() * 60 + d.getUTCMinutes();
};
/** "YYYY-MM-DD" + "HH:mm" giờ VN → ISO */
export const vnAt = (day: string, hhmm: string) => new Date(`${day}T${hhmm}:00+07:00`).toISOString();
export const hhmm = (min: number) => `${String(Math.floor(min / 60)).padStart(2, "0")}:${String(min % 60).padStart(2, "0")}`;

/** Lịch không có giờ kết thúc tính là 1 tiếng */
export const endOf = (e: { start_at: string; end_at?: string | null }) =>
  e.end_at ?? new Date(new Date(e.start_at).getTime() + HOUR).toISOString();

export const overlaps = (a: { s: number; e: number }, b: { s: number; e: number }) => a.s < b.e && b.s < a.e;

export type Interval = { s: number; e: number };

/** Gộp các khoảng bận chồng nhau */
export function mergeIntervals(list: Interval[]): Interval[] {
  const sorted = [...list].sort((a, b) => a.s - b.s);
  const out: Interval[] = [];
  for (const x of sorted) {
    const last = out[out.length - 1];
    if (last && x.s <= last.e) last.e = Math.max(last.e, x.e);
    else out.push({ ...x });
  }
  return out;
}

/** Các khoảng trống chung (đủ dài ít nhất `minutes`) trong khung giờ làm việc của một ngày */
export function freeGaps(day: string, busy: { starts_at: string; ends_at: string }[], from: string, to: string, minutes: number) {
  const open = new Date(vnAt(day, from)).getTime();
  const close = new Date(vnAt(day, to)).getTime();
  const now = Date.now();
  const merged = mergeIntervals(busy.map((b) => ({ s: new Date(b.starts_at).getTime(), e: new Date(b.ends_at).getTime() })));
  const gaps: Interval[] = [];
  // Không gợi ý giờ đã qua; làm tròn lên bước 15 phút.
  let cur = Math.max(open, Math.ceil(now / (15 * 60000)) * 15 * 60000);
  for (const b of merged) {
    if (b.e <= cur) continue;
    if (b.s >= close) break;
    if (b.s - cur >= minutes * 60000) gaps.push({ s: cur, e: Math.min(b.s, close) });
    cur = Math.max(cur, b.e);
  }
  if (close - cur >= minutes * 60000) gaps.push({ s: cur, e: close });
  return gaps;
}

/** Xếp các lịch chồng giờ trong một ngày vào nhiều cột (giống Google Calendar) */
export function layoutDay<T extends { start_at: string; end_at?: string | null }>(items: T[]) {
  const rows = items
    .map((it) => ({ it, s: new Date(it.start_at).getTime(), e: new Date(endOf(it)).getTime() }))
    .sort((a, b) => a.s - b.s || b.e - a.e);
  const out: { it: T; lane: number; lanes: number }[] = [];
  let group: { it: T; lane: number; e: number }[] = [];
  let groupEnd = 0;
  const flush = () => {
    const lanes = Math.max(1, ...group.map((g) => g.lane + 1));
    group.forEach((g) => out.push({ it: g.it, lane: g.lane, lanes }));
    group = [];
  };
  for (const r of rows) {
    if (group.length && r.s >= groupEnd) flush();
    const used = new Set(group.filter((g) => g.e > r.s).map((g) => g.lane));
    let lane = 0;
    while (used.has(lane)) lane++;
    group.push({ it: r.it, lane, e: r.e });
    groupEnd = Math.max(groupEnd, r.e);
  }
  if (group.length) flush();
  return out;
}

export const DOW_SHORT = ["CN", "T2", "T3", "T4", "T5", "T6", "T7"];
export const dowOf = (day: string) => new Date(day + "T00:00:00Z").getUTCDay();
export const dayLabel = (day: string) => `${DOW_SHORT[dowOf(day)]}, ${day.slice(8, 10)}/${day.slice(5, 7)}`;
