import "server-only";
import type { Ctx } from "@/lib/auth";
import { can, MODULE_ACCESS, PERMS, type ModuleKey } from "@/lib/roles";
import { addDays, fmtMoney, mondayOf, todayVN, WEEKDAYS } from "@/lib/format";
import { kindOf, vnDay } from "@/lib/calendar";
import { OPEN_STAGES, STAGE_LABEL } from "@/lib/admissions";
import { cleanSearch } from "@/lib/queries";
import { PRIORITY, STAFF_STATUS, STUDENT_STATUS, TASK_STATUS } from "@/lib/labels";

/**
 * Trợ lý tra cứu nhanh, KHÔNG dùng AI (không tốn token, không tốn phí):
 * nhận diện câu hỏi bằng từ khóa tiếng Việt, rồi chạy truy vấn có sẵn.
 * Mọi truy vấn chạy bằng ctx.supabase = phiên đăng nhập của chính người hỏi,
 * nên RLS trong database quyết định họ thấy gì (giống hệt khi mở các trang).
 * Ngoài ra chỉ trả lời về mục mà vai trò đó được vào.
 */

export type Tone = "danger" | "warning" | "info" | "success" | "neutral";
export type Item = { text: string; sub?: string; href?: string; tone?: Tone; badge?: string };
export type Block = { heading: string; items: Item[]; empty?: string; more?: { label: string; href: string } };
export type Answer = { title: string; blocks: Block[]; note?: string; notUnderstood?: boolean };

// ---------- Hiểu câu hỏi ----------

/** Bỏ dấu, chữ thường, gộp khoảng trắng */
export const norm = (s: string) =>
  s.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/g, "d").replace(/Đ/g, "d").toLowerCase().replace(/[^a-z0-9\s/-]/g, " ").replace(/\s+/g, " ").trim();
const has = (q: string, ...words: string[]) => words.some((w) => new RegExp(`(^|[\\s/])${w}($|[\\s/])`).test(q));

type Range = { from: string; to: string; label: string };

/** Khoảng thời gian trong câu hỏi; mặc định do từng loại câu hỏi quyết định */
function rangeOf(q: string): Range | null {
  const t = todayVN();
  const mon = mondayOf(t);
  if (has(q, "hom nay", "toi nay", "sang nay", "chieu nay")) return { from: t, to: t, label: "hôm nay" };
  if (has(q, "ngay mai", "sang mai", "chieu mai")) return { from: addDays(t, 1), to: addDays(t, 1), label: "ngày mai" };
  if (has(q, "hom qua")) return { from: addDays(t, -1), to: addDays(t, -1), label: "hôm qua" };
  if (has(q, "tuan sau", "tuan toi")) return { from: addDays(mon, 7), to: addDays(mon, 13), label: "tuần sau" };
  if (has(q, "tuan truoc")) return { from: addDays(mon, -7), to: addDays(mon, -1), label: "tuần trước" };
  if (has(q, "tuan nay", "tuan")) return { from: mon, to: addDays(mon, 6), label: "tuần này" };
  const ym = t.slice(0, 7);
  const lastDay = (y: number, m: number) => new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10);
  const [y, m] = ym.split("-").map(Number);
  if (has(q, "thang truoc")) {
    const py = m === 1 ? y - 1 : y, pm = m === 1 ? 12 : m - 1;
    return { from: `${py}-${String(pm).padStart(2, "0")}-01`, to: lastDay(py, pm), label: "tháng trước" };
  }
  if (has(q, "thang sau", "thang toi")) {
    const ny = m === 12 ? y + 1 : y, nm = m === 12 ? 1 : m + 1;
    return { from: `${ny}-${String(nm).padStart(2, "0")}-01`, to: lastDay(ny, nm), label: "tháng sau" };
  }
  if (has(q, "thang nay", "thang")) return { from: `${ym}-01`, to: lastDay(y, m), label: "tháng này" };
  if (has(q, "nam nay")) return { from: `${y}-01-01`, to: `${y}-12-31`, label: `năm ${y}` };
  // "ngày 15/12" hoặc "15/12"
  const d = q.match(/(\d{1,2})\/(\d{1,2})(?:\/(\d{4}))?/);
  if (d) {
    const day = `${d[3] ?? y}-${d[2].padStart(2, "0")}-${d[1].padStart(2, "0")}`;
    if (!isNaN(Date.parse(day))) return { from: day, to: day, label: `ngày ${d[1]}/${d[2]}` };
  }
  return null;
}

type Intent =
  | "summary" | "tasks" | "tasks_assigned" | "invites" | "calendar" | "admissions" | "admissions_followup"
  | "stats" | "attendance" | "finance" | "announcements" | "menu" | "chat";

function intentOf(q: string): Intent | null {
  if (has(q, "loi moi", "moi hop", "chua tra loi")) return "invites";
  if (has(q, "tuyen sinh", "ho so", "du tuyen", "phu huynh dang ky")) {
    return has(q, "goi lai", "can goi", "cham soc", "lien he lai") ? "admissions_followup" : "admissions";
  }
  if (has(q, "goi lai")) return "admissions_followup";
  if (has(q, "tin nhan", "nhan tin", "chua doc")) return "chat";
  if (has(q, "thuc don", "an gi", "bua trua", "ban tru", "mon an")) return "menu";
  if (has(q, "diem danh", "vang", "nghi hoc", "chuyen can", "co mat")) return "attendance";
  if (has(q, "thu chi", "tong thu", "tong chi", "tai chinh", "doanh thu", "chi phi", "khoan thu", "khoan chi", "bao nhieu tien", "thu/chi")) return "finance";
  if (has(q, "thong bao")) return "announcements";
  if (has(q, "nhan su", "bao nhieu giao vien", "bao nhieu lop", "si so", "bao nhieu hoc sinh")) return "stats";
  if (has(q, "giao cho", "toi giao", "da giao")) return "tasks_assigned";
  if (has(q, "lich", "hop", "cuoc hop", "su kien", "cong tac")) return "calendar";
  if (has(q, "viec", "cong viec", "nhiem vu", "qua han", "den han", "deadline", "han")) {
    // "Hôm nay tôi có việc gì?" → tổng hợp mọi thứ cần chú ý
    return has(q, "hom nay") && !has(q, "qua han", "den han") ? "summary" : "tasks";
  }
  if (has(q, "tom tat", "tong hop", "co gi", "can lam gi", "can chu y")) return "summary";
  if (has(q, "bao nhieu hoc sinh", "si so", "so hoc sinh", "so lop", "bao nhieu lop", "khoi", "nhan su", "bao nhieu giao vien")) return "stats";
  return null;
}

// ---------- Tiện ích ----------

const allow = (ctx: Ctx, m: ModuleKey) => can(ctx.role, MODULE_ACCESS[m]);
const vnStart = (day: string) => new Date(day + "T00:00:00+07:00").toISOString();
const hm = (iso?: string | null) =>
  iso ? new Date(iso).toLocaleTimeString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh", hour: "2-digit", minute: "2-digit" }) : "";
const dm = (day: string) => `${day.slice(8, 10)}/${day.slice(5, 7)}`;
const dowLabel = (day: string) => ["CN", "T2", "T3", "T4", "T5", "T6", "T7"][new Date(day + "T00:00:00Z").getUTCDay()];
const rangeText = (r: Range) => (r.from === r.to ? `${r.label} (${dm(r.from)})` : `${r.label} (${dm(r.from)} – ${dm(r.to)})`);
const noAccess = (what: string): Answer => ({ title: `Tài khoản của bạn không xem được mục ${what}.`, blocks: [] });
const DB_ERR = "Không đọc được dữ liệu mục này (có thể bạn không có quyền xem).";

// ---------- Các mảnh trả lời ----------

async function myTasks(ctx: Ctx, opts: { assignedByMe?: boolean; dueTo?: string; heading?: string; overdueOnly?: boolean }): Promise<Block> {
  let q = ctx.supabase
    .from("tasks")
    .select("id, title, status, due_date, assignee:assignee_id(full_name)")
    .neq("status", "done")
    .order("due_date", { ascending: true, nullsFirst: false })
    .limit(30);
  q = opts.assignedByMe ? q.eq("assigner_id", ctx.userId) : q.eq("assignee_id", ctx.userId);
  const today = todayVN();
  if (opts.overdueOnly) q = q.lt("due_date", today);
  else if (opts.dueTo) q = q.lte("due_date", opts.dueTo);
  const { data, error } = await q;
  const items = ((data ?? []) as any[]).map((t): Item => {
    const late = t.due_date && t.due_date < today;
    return {
      text: t.title,
      sub: [TASK_STATUS[t.status], opts.assignedByMe ? t.assignee?.full_name && `Người làm: ${t.assignee.full_name}` : null].filter(Boolean).join(" · "),
      href: `/tasks/${t.id}`,
      tone: late ? "danger" : t.due_date === today ? "warning" : undefined,
      badge: t.due_date ? `${late ? "Quá hạn" : "Hạn"} ${dm(t.due_date)}` : "Không hạn",
    };
  });
  return {
    heading: opts.heading ?? (opts.assignedByMe ? "Việc tôi đã giao (chưa xong)" : "Việc của tôi"),
    items,
    empty: error ? DB_ERR : "Không có việc nào.",
    more: { label: "Mở trang Công việc", href: "/tasks" },
  };
}

async function events(ctx: Ctx, r: Range, mineOnly: boolean, heading?: string): Promise<Block> {
  const { data, error } = await ctx.supabase
    .from("events")
    .select("id, title, start_at, end_at, location, kind, created_by, owner_staff_id, event_attendees(profile_id, status)")
    .gte("start_at", vnStart(r.from))
    .lt("start_at", vnStart(addDays(r.to, 1)))
    .order("start_at")
    .limit(100);
  const rows = ((data ?? []) as any[]).filter((e) => {
    if (!mineOnly) return true;
    const me = (e.event_attendees ?? []).find((a: any) => a.profile_id === ctx.userId)?.status;
    return e.created_by === ctx.userId || (!!ctx.staffId && e.owner_staff_id === ctx.staffId) || (!!me && me !== "declined");
  });
  const multiDay = r.from !== r.to;
  return {
    heading: heading ?? `${mineOnly ? "Lịch của tôi" : "Lịch công tác"} ${rangeText(r)}`,
    items: rows.map((e) => {
      const me = (e.event_attendees ?? []).find((a: any) => a.profile_id === ctx.userId)?.status;
      return {
        text: e.title,
        sub: [kindOf(e.kind).label, e.location, me === "pending" ? "Bạn chưa trả lời lời mời" : null].filter(Boolean).join(" · "),
        href: `/events?d=${vnDay(e.start_at)}`,
        badge: `${multiDay ? `${dowLabel(vnDay(e.start_at))} ${dm(vnDay(e.start_at))} ` : ""}${hm(e.start_at)}${e.end_at ? `–${hm(e.end_at)}` : ""}`,
        tone: me === "pending" ? "warning" : undefined,
      } as Item;
    }),
    empty: error ? DB_ERR : "Không có lịch nào.",
    more: { label: "Mở Lịch công tác", href: `/events?d=${r.from}` },
  };
}

async function invites(ctx: Ctx): Promise<Block> {
  const { data, error } = await ctx.supabase
    .from("event_attendees")
    .select("status, events!inner(id, title, start_at, location, created_by, creator:profiles!events_created_by_fkey(full_name))")
    .eq("profile_id", ctx.userId)
    .eq("status", "pending")
    .gte("events.start_at", vnStart(todayVN()))
    .limit(30);
  const list = ((data ?? []) as any[])
    .filter((a) => a.events.created_by !== ctx.userId)
    .sort((a, b) => a.events.start_at.localeCompare(b.events.start_at));
  return {
    heading: "Lời mời chưa trả lời",
    items: list.map((a) => ({
      text: a.events.title,
      sub: [a.events.creator?.full_name && `Người mời: ${a.events.creator.full_name}`, a.events.location].filter(Boolean).join(" · "),
      href: "/events/invites",
      badge: `${dowLabel(vnDay(a.events.start_at))} ${dm(vnDay(a.events.start_at))} ${hm(a.events.start_at)}`,
      tone: "warning" as Tone,
    })),
    empty: error ? DB_ERR : "Không có lời mời nào đang chờ bạn trả lời.",
    more: { label: "Mở trang Lời mời", href: "/events/invites" },
  };
}

async function leads(ctx: Ctx) {
  let q = ctx.supabase
    .from("admission_leads")
    .select("id, student_name, stage, next_follow_up, created_at, owner_id, grades(name), owner:owner_id(full_name)")
    .order("created_at", { ascending: false })
    .limit(2000);
  if (ctx.year) q = q.or(`academic_year_id.eq.${ctx.year.id},academic_year_id.is.null`);
  const { data, error } = await q;
  return { rows: (data ?? []) as any[], error };
}
const leadItem = (l: any, badge?: string): Item => ({
  text: l.student_name,
  sub: [l.grades?.name, STAGE_LABEL[l.stage], l.owner?.full_name && `Phụ trách: ${l.owner.full_name}`].filter(Boolean).join(" · "),
  href: `/admissions/leads/${l.id}`,
  badge,
});

async function followUps(ctx: Ctx): Promise<Block> {
  const { rows, error } = await leads(ctx);
  const today = todayVN();
  const list = rows
    .filter((l) => OPEN_STAGES.includes(l.stage) && l.next_follow_up && l.next_follow_up <= today)
    .sort((a, b) => a.next_follow_up.localeCompare(b.next_follow_up));
  return {
    heading: "Hồ sơ tuyển sinh cần gọi lại (đến hôm nay)",
    items: list.slice(0, 30).map((l) => ({ ...leadItem(l, `${l.next_follow_up < today ? "Trễ" : "Hẹn"} ${dm(l.next_follow_up)}`), tone: l.next_follow_up < today ? "danger" : "warning" })),
    empty: error ? DB_ERR : "Không có hồ sơ nào cần gọi lại.",
    more: { label: "Mở danh sách hồ sơ", href: "/admissions/leads" },
  };
}

async function unreadChats(ctx: Ctx): Promise<Block> {
  const { data, error } = await ctx.supabase.rpc("chat_my_rooms");
  const rooms = ((data ?? []) as any[]).filter((r) => Number(r.unread) > 0);
  return {
    heading: "Tin nhắn chưa đọc",
    items: rooms.map((r) => ({ text: r.title, sub: r.kind === "group" ? "Nhóm" : "Trò chuyện 1-1", href: `/chat/${r.room_id}`, badge: `${r.unread} tin` })),
    empty: error ? DB_ERR : "Không có tin nhắn chưa đọc.",
    more: { label: "Mở Tin nhắn", href: "/chat" },
  };
}

// ---------- Trả lời ----------

async function answerSummary(ctx: Ctx): Promise<Answer> {
  const today = todayVN();
  const t = { from: today, to: today, label: "hôm nay" };
  const jobs: Promise<Block>[] = [];
  if (allow(ctx, "tasks")) {
    jobs.push(myTasks(ctx, { overdueOnly: true, heading: "Việc quá hạn" }));
    jobs.push(myTasks(ctx, { dueTo: addDays(today, 3), heading: "Việc đến hạn trong 3 ngày tới" }).then((b) => ({ ...b, items: b.items.filter((i) => i.tone !== "danger") })));
  }
  if (allow(ctx, "events")) {
    jobs.push(events(ctx, t, true, `Lịch của tôi hôm nay (${dm(today)})`));
    jobs.push(invites(ctx));
  }
  if (ctx.admissionsRole) jobs.push(followUps(ctx));
  if (allow(ctx, "chat")) jobs.push(unreadChats(ctx));
  if (can(ctx.role, PERMS.approveAnnouncement)) {
    jobs.push(
      (async (): Promise<Block> => {
        const { data } = await ctx.supabase.from("announcements").select("id, title, created_at").eq("status", "pending").order("created_at").limit(10);
        return {
          heading: "Thông báo chờ bạn duyệt",
          items: ((data ?? []) as any[]).map((a) => ({ text: a.title, href: `/announcements/${a.id}`, badge: dm(vnDay(a.created_at)), tone: "warning" as Tone })),
          empty: "Không có thông báo chờ duyệt.",
        };
      })(),
    );
  }
  const blocks = await Promise.all(jobs);
  const total = blocks.reduce((s, b) => s + b.items.length, 0);
  return {
    title: total ? `Hôm nay (${dowLabel(today)} ${dm(today)}) bạn có ${total} mục cần chú ý:` : `Hôm nay (${dowLabel(today)} ${dm(today)}) bạn không có việc gì cần chú ý. 🎉`,
    // Mục trống thì thu gọn xuống cuối
    blocks: [...blocks.filter((b) => b.items.length), ...blocks.filter((b) => !b.items.length)],
  };
}

async function answerFinance(ctx: Ctx, r: Range | null): Promise<Answer> {
  if (!allow(ctx, "finance")) return noAccess("Tài chính");
  const range = r ?? rangeOf("thang nay")!;
  const [{ data, error }, pend] = await Promise.all([
    ctx.supabase.from("finance_entries").select("kind, amount, finance_categories(name)").eq("status", "approved")
      .gte("entry_date", range.from).lte("entry_date", range.to).limit(10000),
    ctx.supabase.from("finance_entries").select("id", { count: "exact", head: true }).eq("status", "pending"),
  ]);
  if (error) return { title: DB_ERR, blocks: [] };
  const sum = { income: 0, expense: 0 };
  const cats: Record<string, { kind: string; v: number }> = {};
  ((data ?? []) as any[]).forEach((x) => {
    sum[x.kind as "income" | "expense"] += Number(x.amount);
    const k = `${x.kind}:${x.finance_categories?.name ?? "Khác"}`;
    cats[k] = { kind: x.kind, v: (cats[k]?.v ?? 0) + Number(x.amount) };
  });
  const catItems = (kind: string) =>
    Object.entries(cats).filter(([, c]) => c.kind === kind).sort((a, b) => b[1].v - a[1].v)
      .map(([k, c]) => ({ text: k.split(":").slice(1).join(":"), badge: fmtMoney(c.v), href: "/finance" }));
  const diff = sum.income - sum.expense;
  return {
    title: `Thu chi ${rangeText(range)} (đã duyệt): thu ${fmtMoney(sum.income)}, chi ${fmtMoney(sum.expense)}, ${diff >= 0 ? "dư" : "âm"} ${fmtMoney(Math.abs(diff))}.`,
    blocks: [
      { heading: "Thu theo hạng mục", items: catItems("income"), empty: "Chưa có khoản thu." },
      { heading: "Chi theo hạng mục", items: catItems("expense"), empty: "Chưa có khoản chi." },
      {
        heading: "Đang chờ duyệt",
        items: pend.count ? [{ text: `${pend.count} khoản thu/chi đang chờ duyệt`, href: "/finance", tone: "warning" }] : [],
        empty: "Không có khoản nào chờ duyệt.",
        more: { label: "Mở Tài chính", href: "/finance" },
      },
    ],
  };
}

async function answerAdmissions(ctx: Ctx, q: string, r: Range | null): Promise<Answer> {
  const { rows, error } = await leads(ctx);
  if (error) return { title: DB_ERR, blocks: [] };
  const counts = Object.fromEntries(Object.keys(STAGE_LABEL).map((k) => [k, 0]));
  rows.forEach((l) => (counts[l.stage] = (counts[l.stage] ?? 0) + 1));
  const summary: Block = {
    heading: `Tổng hợp theo trạng thái${ctx.year ? ` (năm học ${ctx.year.name})` : ""}`,
    items: Object.entries(counts).map(([k, n]) => ({ text: STAGE_LABEL[k], badge: `${n} hồ sơ`, href: `/admissions/leads?stage=${k}` })),
    more: { label: "Mở Tuyển sinh", href: "/admissions" },
  };
  const mine = has(q, "cua toi", "toi phu trach");
  const range = r ?? (has(q, "moi") ? rangeOf("tuan nay") : null);
  if (range) {
    const list = rows.filter((l) => vnDay(l.created_at) >= range.from && vnDay(l.created_at) <= range.to && (!mine || l.owner_id === ctx.userId));
    return {
      title: `${rangeText(range)[0].toUpperCase()}${rangeText(range).slice(1)} có ${list.length} hồ sơ tuyển sinh mới${mine ? " do bạn phụ trách" : ""}.`,
      blocks: [{ heading: "Hồ sơ mới", items: list.slice(0, 30).map((l) => leadItem(l, dm(vnDay(l.created_at)))), empty: "Chưa có hồ sơ mới." }, summary],
    };
  }
  const open = rows.filter((l) => OPEN_STAGES.includes(l.stage) && (!mine || l.owner_id === ctx.userId));
  if (mine) {
    return {
      title: `Bạn đang phụ trách ${open.length} hồ sơ tuyển sinh đang chăm sóc.`,
      blocks: [{ heading: "Hồ sơ tôi phụ trách (đang chăm sóc)", items: open.slice(0, 40).map((l) => leadItem(l, l.next_follow_up ? `Hẹn ${dm(l.next_follow_up)}` : undefined)), empty: "Bạn chưa phụ trách hồ sơ nào đang chăm sóc.", more: { label: "Mở hồ sơ của tôi", href: "/admissions/leads?owner=me" } }],
    };
  }
  return {
    title: `Có tổng cộng ${rows.length} hồ sơ tuyển sinh, ${open.length} hồ sơ đang chăm sóc${mine ? " do bạn phụ trách" : ""}.`,
    blocks: [summary, await followUps(ctx)],
  };
}

async function answerStats(ctx: Ctx): Promise<Answer> {
  if (!ctx.year) return { title: "Chưa có năm học.", blocks: [] };
  const [sum, staff] = await Promise.all([
    ctx.supabase.rpc("report_enrollment_summary", { p_year: ctx.year.id }),
    allow(ctx, "staff") ? ctx.supabase.from("staff").select("id", { count: "exact", head: true }).eq("status", "working") : Promise.resolve({ count: null }),
  ]);
  const classes = (sum.data ?? []) as any[];
  const total = classes.reduce((s, c) => s + Number(c.student_count), 0);
  const byGrade = new Map<string, { n: number; lops: string[] }>();
  classes.forEach((c) => {
    const k = `${c.level_name} · ${c.grade_name}`;
    const g = byGrade.get(k) ?? { n: 0, lops: [] };
    g.n += Number(c.student_count);
    g.lops.push(`${c.class_name} (${c.student_count})`);
    byGrade.set(k, g);
  });
  const scope = ctx.role === "teacher" ? " (các lớp bạn được phân công)" : ctx.role === "head" ? " (trong phạm vi tổ)" : "";
  return {
    title: `Năm học ${ctx.year.name}${scope}: ${total} học sinh, ${classes.length} lớp${staff.count != null ? `, ${staff.count} nhân sự đang làm việc` : ""}.`,
    blocks: [{
      heading: "Sĩ số theo khối",
      items: [...byGrade.entries()].map(([k, g]) => ({ text: k, sub: g.lops.join(", "), badge: `${g.n} HS` })),
      empty: "Chưa có lớp nào.",
      more: { label: "Mở Lớp học", href: "/classes" },
    }],
  };
}

async function answerAttendance(ctx: Ctx, r: Range | null): Promise<Answer> {
  if (!allow(ctx, "attendance")) return noAccess("Điểm danh");
  if (!ctx.year) return { title: "Chưa có năm học.", blocks: [] };
  const day = r?.from ?? todayVN();
  const { data, error } = await ctx.supabase.rpc("report_attendance_day", { p_year: ctx.year.id, p_date: day });
  if (error) return { title: DB_ERR, blocks: [] };
  const rows = (data ?? []) as any[];
  const notDone = rows.filter((x) => x.session_status !== "confirmed");
  const n = (k: string) => rows.reduce((s, x) => s + Number(x[k]), 0);
  return {
    title: `Điểm danh ngày ${dm(day)}: ${rows.length - notDone.length}/${rows.length} lớp đã xác nhận. Có mặt ${n("present") + n("late")} (đi muộn ${n("late")}), nghỉ có phép ${n("excused")}, nghỉ không phép ${n("unexcused")}.`,
    blocks: [
      {
        heading: "Lớp chưa xác nhận điểm danh",
        items: notDone.map((x) => ({ text: `Lớp ${x.class_name}`, badge: x.session_status === "draft" ? "Đang nháp" : "Chưa điểm danh", tone: x.session_status === "draft" ? "warning" : "danger", href: `/attendance/take?class=${x.class_id}&date=${day}` })),
        empty: "Tất cả các lớp đã xác nhận.",
      },
      {
        heading: "Lớp có học sinh nghỉ",
        items: rows.filter((x) => Number(x.excused) + Number(x.unexcused) > 0).map((x) => ({ text: `Lớp ${x.class_name}`, badge: `${x.excused} có phép · ${x.unexcused} không phép`, href: `/attendance/take?class=${x.class_id}&date=${day}` })),
        empty: "Không có học sinh nghỉ.",
        more: { label: "Mở Điểm danh", href: "/attendance" },
      },
    ],
  };
}

async function answerAnnouncements(ctx: Ctx, r: Range | null): Promise<Answer> {
  if (!allow(ctx, "announcements")) return noAccess("Thông báo");
  const from = r?.from ?? addDays(todayVN(), -7);
  const nowIso = new Date().toISOString();
  const { data, error } = await ctx.supabase.from("announcements").select("id, title, priority, published_at")
    .in("status", ["published", "scheduled"]).or(`publish_at.is.null,publish_at.lte.${nowIso}`)
    .gte("published_at", vnStart(from)).order("published_at", { ascending: false }).limit(30);
  const list = (data ?? []) as any[];
  return {
    title: `Từ ${dm(from)} đến nay có ${list.length} thông báo đã phát hành.`,
    blocks: [{
      heading: "Thông báo",
      items: list.map((a) => ({ text: a.title, href: `/announcements/${a.id}`, badge: dm(vnDay(a.published_at)), tone: a.priority === "urgent" ? "danger" : a.priority === "high" ? "warning" : undefined, sub: a.priority !== "normal" ? PRIORITY[a.priority] : undefined })),
      empty: error ? DB_ERR : "Không có thông báo mới.",
      more: { label: "Mở Thông báo", href: "/announcements" },
    }],
  };
}

async function answerMenu(ctx: Ctx, r: Range | null): Promise<Answer> {
  if (!allow(ctx, "menus")) return noAccess("Thực đơn");
  const week = mondayOf(r?.from ?? todayVN());
  const { data } = await ctx.supabase.from("menus").select("items, note, status").eq("week_start", week).maybeSingle();
  if (!data) return { title: `Chưa có thực đơn tuần từ ${dm(week)}.`, blocks: [], note: undefined };
  const items = (data.items ?? {}) as Record<string, string>;
  const onlyDay = r && r.from === r.to ? WEEKDAYS[(new Date(r.from + "T00:00:00Z").getUTCDay() + 6) % 7]?.key : null;
  return {
    title: `Thực đơn tuần từ ${dm(week)}${data.status === "published" ? "" : " (bản nháp)"}:`,
    blocks: [{
      heading: "Thực đơn",
      items: WEEKDAYS.filter((w) => !onlyDay || w.key === onlyDay).map((w) => ({ text: w.label, sub: items[w.key] || "—" })),
      more: { label: "Mở Thực đơn", href: "/menus" },
    }],
    note: data.note ?? undefined,
  };
}

/** Lấy tên cần tìm: bỏ các từ hỏi thường gặp ở câu gốc (giữ dấu tiếng Việt để tìm đúng) */
function searchTerm(raw: string) {
  const stop = /(tìm|tra cứu|cho tôi|giúp|thông tin|số điện thoại|sđt|sdt|email|của|là ai|học lớp nào|lớp nào|dạy|môn gì|tổ nào|học sinh|giáo viên|cô giáo|thầy giáo|cô|thầy|bạn|em|anh|chị|nhân viên|ở đâu|\?)/gi;
  return cleanSearch(raw.replace(stop, " ").replace(/\s+/g, " ").trim());
}

async function answerSearch(ctx: Ctx, raw: string): Promise<Answer | null> {
  const term = searchTerm(raw);
  if (term.length < 2) return null;
  const like = `%${term}%`;
  const [stu, sta] = await Promise.all([
    allow(ctx, "students")
      ? ctx.supabase.from("students").select("id, code, full_name, date_of_birth, status, enrollments(status, academic_year_id, classes(name))").or(`full_name.ilike.${like},code.ilike.${like}`).order("full_name").limit(10)
      : Promise.resolve({ data: null }),
    allow(ctx, "staff")
      ? ctx.supabase.from("staff").select("id, code, full_name, position, status, work_phone, work_email, departments(name)").or(`full_name.ilike.${like},code.ilike.${like}`).order("full_name").limit(10)
      : Promise.resolve({ data: null }),
  ]);
  const blocks: Block[] = [];
  if (sta.data && (sta.data as any[]).length)
    blocks.push({
      heading: "Nhân sự",
      items: (sta.data as any[]).map((s) => ({
        text: s.full_name,
        sub: [s.position, s.departments?.name, s.work_phone && `ĐT: ${s.work_phone}`, s.work_email, s.status !== "working" ? STAFF_STATUS[s.status] : null].filter(Boolean).join(" · "),
        href: `/staff/${s.id}`,
        badge: s.code,
      })),
    });
  if (stu.data && (stu.data as any[]).length)
    blocks.push({
      heading: "Học sinh",
      items: (stu.data as any[]).map((s) => {
        const lop = (s.enrollments ?? []).find((e: any) => e.status === "active" && e.academic_year_id === ctx.year?.id)?.classes?.name;
        return {
          text: s.full_name,
          sub: [lop && `Lớp ${lop}`, s.date_of_birth && `Sinh ${s.date_of_birth.split("-").reverse().join("/")}`, s.status !== "studying" ? STUDENT_STATUS[s.status] : null].filter(Boolean).join(" · "),
          href: `/students/${s.id}`,
          badge: s.code,
        };
      }),
    });
  if (!blocks.length) return null;
  return { title: `Kết quả cho “${term}”:`, blocks, note: "Chỉ hiện người trong phạm vi bạn được xem." };
}

export async function answerQuestion(ctx: Ctx, raw: string): Promise<Answer> {
  const q = norm(raw);
  const r = rangeOf(q);
  const intent = intentOf(q);
  const today = todayVN();

  switch (intent) {
    case "summary":
      return answerSummary(ctx);
    case "tasks": {
      if (!allow(ctx, "tasks")) return noAccess("Công việc");
      const overdue = has(q, "qua han", "tre han") && !has(q, "den han", "sap den han");
      const b = await myTasks(ctx, overdue ? { overdueOnly: true, heading: "Việc quá hạn của tôi" } : { dueTo: r?.to, heading: r ? `Việc của tôi có hạn đến ${rangeText(r)}` : "Việc của tôi chưa xong" });
      const late = b.items.filter((i) => i.tone === "danger").length;
      return { title: b.items.length ? `Bạn có ${b.items.length} việc${late && !overdue ? `, trong đó ${late} việc quá hạn` : ""}.` : "Bạn không có việc nào cần làm. 🎉", blocks: [b] };
    }
    case "tasks_assigned": {
      if (!allow(ctx, "tasks")) return noAccess("Công việc");
      const b = await myTasks(ctx, { assignedByMe: true });
      const late = b.items.filter((i) => i.tone === "danger").length;
      return { title: `Có ${b.items.length} việc bạn đã giao chưa hoàn thành${late ? `, ${late} việc đã quá hạn` : ""}.`, blocks: [b] };
    }
    case "invites": {
      if (!allow(ctx, "events")) return noAccess("Lịch công tác");
      const b = await invites(ctx);
      return { title: b.items.length ? `Bạn có ${b.items.length} lời mời chưa trả lời.` : "Bạn đã trả lời hết các lời mời.", blocks: [b] };
    }
    case "calendar": {
      if (!allow(ctx, "events")) return noAccess("Lịch công tác");
      const range = r ?? { from: today, to: addDays(today, 6), label: "7 ngày tới" };
      // "lịch trường / sự kiện" → lịch chung; còn lại → lịch của tôi
      const school = has(q, "truong", "su kien", "toan truong", "chung", "ban giam hieu", "bgh");
      const b = await events(ctx, range, !school);
      return { title: b.items.length ? `${school ? "Lịch công tác" : "Bạn có"} ${b.items.length} lịch ${rangeText(range)}.` : `Không có lịch nào ${rangeText(range)}.`, blocks: [b] };
    }
    case "admissions":
      return ctx.admissionsRole ? answerAdmissions(ctx, q, r) : noAccess("Tuyển sinh");
    case "admissions_followup": {
      if (!ctx.admissionsRole) return noAccess("Tuyển sinh");
      const b = await followUps(ctx);
      return { title: b.items.length ? `Có ${b.items.length} hồ sơ cần gọi lại.` : "Không có hồ sơ nào cần gọi lại hôm nay.", blocks: [b] };
    }
    case "chat": {
      if (!allow(ctx, "chat")) return noAccess("Tin nhắn");
      const b = await unreadChats(ctx);
      const n = b.items.reduce((s, i) => s + parseInt(i.badge ?? "0"), 0);
      return { title: n ? `Bạn có ${n} tin nhắn chưa đọc.` : "Bạn đã đọc hết tin nhắn.", blocks: [b] };
    }
    case "finance":
      return answerFinance(ctx, r);
    case "stats":
      return answerStats(ctx);
    case "attendance":
      return answerAttendance(ctx, r);
    case "announcements":
      return answerAnnouncements(ctx, r);
    case "menu":
      return answerMenu(ctx, r);
  }
  // Không rõ loại câu hỏi: thử tìm người theo tên
  const found = await answerSearch(ctx, raw);
  if (found) return found;
  return {
    title: "Xin lỗi, trợ lý chưa hiểu câu hỏi này.",
    blocks: [],
    note: "Bạn thử bấm một câu hỏi gợi ý, hoặc hỏi ngắn gọn có từ khóa như: việc, lịch, lời mời, tuyển sinh, thu chi, điểm danh, thông báo, thực đơn, tin nhắn, hoặc “tìm + tên người”.",
    notUnderstood: true,
  };
}
