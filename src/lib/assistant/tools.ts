import "server-only";
import type Anthropic from "@anthropic-ai/sdk";
import type { Ctx } from "@/lib/auth";
import { can, MODULE_ACCESS, PERMS, type ModuleKey } from "@/lib/roles";
import { addDays, mondayOf, todayVN } from "@/lib/format";
import { kindOf, vnDay } from "@/lib/calendar";
import { STAGE_LABEL, OPEN_STAGES } from "@/lib/admissions";
import { cleanSearch } from "@/lib/queries";
import { TASK_STATUS, STAFF_STATUS, STUDENT_STATUS, PRIORITY, ANN_STATUS } from "@/lib/labels";

/**
 * Công cụ tra cứu cho Trợ lý AI.
 * MỌI truy vấn đều chạy bằng ctx.supabase = phiên đăng nhập của chính người hỏi,
 * nên RLS trong database quyết định họ được thấy gì (giống hệt khi họ mở các trang của web).
 * Ngoài ra chỉ đưa cho AI những công cụ thuộc mục mà vai trò đó được vào, và không trả về
 * số điện thoại / email / địa chỉ phụ huynh hay nội dung tin nhắn.
 */

type Tool = Anthropic.Beta.BetaTool;
type Runner = (ctx: Ctx, input: any) => Promise<unknown>;
type Def = { tool: Tool; allowed: (ctx: Ctx) => boolean; run: Runner };

const DATE = { type: "string", description: "Ngày dạng YYYY-MM-DD (giờ Việt Nam)" } as const;
const isDate = (s: unknown): s is string => typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s);
const vnStart = (day: string) => new Date(day + "T00:00:00+07:00").toISOString();
const hm = (iso?: string | null) =>
  iso ? new Date(iso).toLocaleTimeString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh", hour: "2-digit", minute: "2-digit" }) : null;
const allow = (m: ModuleKey) => (ctx: Ctx) => can(ctx.role, MODULE_ACCESS[m]);
const clampRange = (from: unknown, to: unknown, defDays: number, maxDays = 62) => {
  const today = todayVN();
  const f = isDate(from) ? from : today;
  let t = isDate(to) ? to : addDays(f, defDays - 1);
  if (t < f) t = f;
  if (t > addDays(f, maxDays)) t = addDays(f, maxDays);
  return { from: f, to: t };
};
const fail = (e: { message?: string } | null) => (e ? { loi: "Không đọc được dữ liệu (có thể bạn không có quyền xem mục này)." } : null);

const DEFS: Def[] = [
  {
    allowed: allow("events"),
    tool: {
      name: "xem_lich",
      description:
        "Lịch công tác trong một khoảng ngày (tối đa ~2 tháng). Dùng cho câu hỏi về lịch hôm nay, tuần này, cuộc họp, sự kiện. " +
        "chi_cua_toi=true chỉ lấy lịch do tôi tạo, tôi phụ trách hoặc tôi được mời (không tính lời mời đã từ chối).",
      input_schema: {
        type: "object",
        properties: { tu_ngay: DATE, den_ngay: DATE, chi_cua_toi: { type: "boolean" } },
        required: ["tu_ngay", "den_ngay"],
      },
    },
    run: async (ctx, i) => {
      const { from, to } = clampRange(i.tu_ngay, i.den_ngay, 1);
      const { data, error } = await ctx.supabase
        .from("events")
        .select("id, title, start_at, end_at, location, kind, visibility, created_by, owner_staff_id, staff:owner_staff_id(full_name), event_attendees(profile_id, status)")
        .gte("start_at", vnStart(from))
        .lt("start_at", vnStart(addDays(to, 1)))
        .order("start_at")
        .limit(200);
      if (error) return fail(error);
      const rows = ((data ?? []) as any[]).map((e) => {
        const me = (e.event_attendees ?? []).find((a: any) => a.profile_id === ctx.userId)?.status as string | undefined;
        const mine = e.created_by === ctx.userId || (!!ctx.staffId && e.owner_staff_id === ctx.staffId) || (!!me && me !== "declined");
        return {
          ngay: vnDay(e.start_at), bat_dau: hm(e.start_at), ket_thuc: hm(e.end_at), tieu_de: e.title, dia_diem: e.location ?? undefined,
          loai: kindOf(e.kind).label, rieng_tu: e.visibility === "private" || undefined, phu_trach: e.staff?.full_name ?? undefined,
          cua_toi: mine, loi_moi_cua_toi: me ?? undefined, so_nguoi_moi: (e.event_attendees ?? []).length || undefined,
          link: `/events?d=${vnDay(e.start_at)}`,
        };
      });
      const list = i.chi_cua_toi ? rows.filter((r) => r.cua_toi) : rows;
      return { tu_ngay: from, den_ngay: to, so_lich: list.length, lich: list };
    },
  },
  {
    allowed: allow("events"),
    tool: {
      name: "loi_moi_cho_tra_loi",
      description: "Các lời mời họp/lịch người khác gửi cho tôi mà tôi chưa trả lời (từ hôm nay trở đi).",
      input_schema: { type: "object", properties: {} },
    },
    run: async (ctx) => {
      const { data, error } = await ctx.supabase
        .from("event_attendees")
        .select("status, events!inner(id, title, start_at, location, created_by, creator:profiles!events_created_by_fkey(full_name))")
        .eq("profile_id", ctx.userId)
        .eq("status", "pending")
        .gte("events.start_at", vnStart(todayVN()))
        .limit(50);
      if (error) return fail(error);
      const list = ((data ?? []) as any[])
        .filter((a) => a.events.created_by !== ctx.userId)
        .map((a) => ({ tieu_de: a.events.title, luc: `${vnDay(a.events.start_at)} ${hm(a.events.start_at)}`, dia_diem: a.events.location ?? undefined, nguoi_moi: a.events.creator?.full_name }))
        .sort((a, b) => a.luc.localeCompare(b.luc));
      return { so_loi_moi: list.length, loi_moi: list, link: "/events/invites" };
    },
  },
  {
    allowed: allow("tasks"),
    tool: {
      name: "xem_cong_viec",
      description:
        "Danh sách công việc. pham_vi: 'cua_toi' = việc giao cho tôi, 'toi_giao' = việc tôi giao cho người khác, 'tat_ca' = mọi việc tôi được xem. " +
        "trang_thai: 'chua_xong' (mặc định) | 'da_xong' | 'tat_ca'. han_den: chỉ lấy việc có hạn đến hết ngày này (bỏ trống = không lọc).",
      input_schema: {
        type: "object",
        properties: {
          pham_vi: { type: "string", enum: ["cua_toi", "toi_giao", "tat_ca"] },
          trang_thai: { type: "string", enum: ["chua_xong", "da_xong", "tat_ca"] },
          han_den: DATE,
        },
        required: ["pham_vi"],
      },
    },
    run: async (ctx, i) => {
      let q = ctx.supabase
        .from("tasks")
        .select("id, title, status, due_date, assignee:assignee_id(full_name), assigner:assigner_id(full_name), departments(name)")
        .order("due_date", { ascending: true, nullsFirst: false })
        .limit(60);
      if (i.pham_vi === "cua_toi") q = q.eq("assignee_id", ctx.userId);
      if (i.pham_vi === "toi_giao") q = q.eq("assigner_id", ctx.userId);
      const st = i.trang_thai ?? "chua_xong";
      if (st === "chua_xong") q = q.neq("status", "done");
      if (st === "da_xong") q = q.eq("status", "done");
      if (isDate(i.han_den)) q = q.lte("due_date", i.han_den);
      const { data, error } = await q;
      if (error) return fail(error);
      const today = todayVN();
      const list = ((data ?? []) as any[]).map((t) => ({
        tieu_de: t.title, trang_thai: TASK_STATUS[t.status] ?? t.status, han: t.due_date ?? undefined,
        qua_han: !!t.due_date && t.due_date < today && t.status !== "done" ? true : undefined,
        nguoi_lam: t.assignee?.full_name ?? undefined, nguoi_giao: t.assigner?.full_name ?? undefined, to: t.departments?.name ?? undefined,
        link: `/tasks/${t.id}`,
      }));
      return { hom_nay: today, so_viec: list.length, viec: list };
    },
  },
  {
    allowed: (ctx) => !!ctx.admissionsRole,
    tool: {
      name: "xem_tuyen_sinh",
      description:
        "Hồ sơ tuyển sinh (học sinh dự tuyển) mà tôi được xem. Trả về tổng số theo trạng thái và danh sách hồ sơ phù hợp bộ lọc. " +
        "dang_ky_tu: lấy hồ sơ tạo từ ngày này (vd hồ sơ mới tuần này). trang_thai: new | consulting | visit | reserved | enrolled | lost | dang_cham_soc. " +
        "can_goi_lai=true: hồ sơ đang chăm sóc có lịch hẹn gọi lại đến hôm nay hoặc đã trễ. cua_toi=true: hồ sơ tôi phụ trách.",
      input_schema: {
        type: "object",
        properties: {
          dang_ky_tu: DATE,
          trang_thai: { type: "string", enum: ["new", "consulting", "visit", "reserved", "enrolled", "lost", "dang_cham_soc"] },
          can_goi_lai: { type: "boolean" },
          cua_toi: { type: "boolean" },
        },
      },
    },
    run: async (ctx, i) => {
      // Không lấy số điện thoại, email, địa chỉ phụ huynh để không đưa ra ngoài hệ thống
      let q = ctx.supabase
        .from("admission_leads")
        .select("id, student_name, stage, source, next_follow_up, created_at, owner_id, grades(name), owner:owner_id(full_name)")
        .order("created_at", { ascending: false })
        .limit(2000);
      if (ctx.year) q = q.or(`academic_year_id.eq.${ctx.year.id},academic_year_id.is.null`);
      const { data, error } = await q;
      if (error) return fail(error);
      const all = (data ?? []) as any[];
      const today = todayVN();
      const counts: Record<string, number> = {};
      all.forEach((l) => (counts[STAGE_LABEL[l.stage] ?? l.stage] = (counts[STAGE_LABEL[l.stage] ?? l.stage] ?? 0) + 1));
      let list = all;
      if (isDate(i.dang_ky_tu)) list = list.filter((l) => vnDay(l.created_at) >= i.dang_ky_tu);
      if (i.trang_thai === "dang_cham_soc") list = list.filter((l) => OPEN_STAGES.includes(l.stage));
      else if (i.trang_thai) list = list.filter((l) => l.stage === i.trang_thai);
      if (i.can_goi_lai) list = list.filter((l) => OPEN_STAGES.includes(l.stage) && l.next_follow_up && l.next_follow_up <= today);
      if (i.cua_toi) list = list.filter((l) => l.owner_id === ctx.userId);
      return {
        nam_hoc: ctx.year?.name, tong_ho_so: all.length, theo_trang_thai: counts, so_phu_hop: list.length,
        ho_so: list.slice(0, 40).map((l) => ({
          hoc_sinh: l.student_name, khoi: l.grades?.name ?? undefined, trang_thai: STAGE_LABEL[l.stage] ?? l.stage,
          ngay_dang_ky: vnDay(l.created_at), goi_lai: l.next_follow_up ?? undefined, phu_trach: l.owner?.full_name ?? undefined,
          link: `/admissions/leads/${l.id}`,
        })),
      };
    },
  },
  {
    allowed: allow("finance"),
    tool: {
      name: "tong_hop_thu_chi",
      description: "Tổng thu, tổng chi, chênh lệch (đã duyệt) trong khoảng ngày, chia theo hạng mục; kèm số khoản đang chờ duyệt.",
      input_schema: { type: "object", properties: { tu_ngay: DATE, den_ngay: DATE }, required: ["tu_ngay", "den_ngay"] },
    },
    run: async (ctx, i) => {
      const { from, to } = clampRange(i.tu_ngay, i.den_ngay, 30, 400);
      const [{ data, error }, pending] = await Promise.all([
        ctx.supabase.from("finance_entries").select("kind, amount, finance_categories(name)")
          .eq("status", "approved").gte("entry_date", from).lte("entry_date", to).limit(10000),
        ctx.supabase.from("finance_entries").select("id", { count: "exact", head: true }).eq("status", "pending"),
      ]);
      if (error) return fail(error);
      const sum = { thu: 0, chi: 0 };
      const byCat: Record<string, number> = {};
      ((data ?? []) as any[]).forEach((r) => {
        const k = r.kind === "income" ? "thu" : "chi";
        sum[k] += Number(r.amount);
        const key = `${k === "thu" ? "Thu" : "Chi"} - ${r.finance_categories?.name ?? "Khác"}`;
        byCat[key] = (byCat[key] ?? 0) + Number(r.amount);
      });
      return {
        tu_ngay: from, den_ngay: to, don_vi: "VNĐ", tong_thu: sum.thu, tong_chi: sum.chi, chenh_lech: sum.thu - sum.chi,
        theo_hang_muc: byCat, so_khoan_cho_duyet: pending.count ?? 0, link: "/finance",
      };
    },
  },
  {
    allowed: allow("dashboard"),
    tool: {
      name: "so_lieu_truong",
      description: "Số liệu chung trong phạm vi tôi được xem: sĩ số theo lớp/khối, tổng học sinh, số nhân sự đang làm việc, tình hình điểm danh một ngày (mặc định hôm nay).",
      input_schema: { type: "object", properties: { ngay_diem_danh: DATE } },
    },
    run: async (ctx, i) => {
      if (!ctx.year) return { loi: "Chưa có năm học." };
      const day = isDate(i.ngay_diem_danh) ? i.ngay_diem_danh : todayVN();
      const [sum, att, staff] = await Promise.all([
        ctx.supabase.rpc("report_enrollment_summary", { p_year: ctx.year.id }),
        ctx.role === "board" || ctx.role === "health" ? Promise.resolve({ data: null }) : ctx.supabase.rpc("report_attendance_day", { p_year: ctx.year.id, p_date: day }),
        ctx.supabase.from("staff").select("id", { count: "exact", head: true }).eq("status", "working"),
      ]);
      const classes = (sum.data ?? []) as any[];
      const attRows = (att.data ?? null) as any[] | null;
      return {
        nam_hoc: ctx.year.name,
        tong_hoc_sinh: classes.reduce((s, c) => s + Number(c.student_count), 0),
        so_lop: classes.length,
        si_so_lop: classes.map((c) => ({ cap: c.level_name, khoi: c.grade_name, lop: c.class_name, si_so: Number(c.student_count) })),
        nhan_su_dang_lam: staff.count ?? undefined,
        diem_danh: attRows && {
          ngay: day,
          lop_chua_xac_nhan: attRows.filter((r) => r.session_status !== "confirmed").map((r) => r.class_name),
          co_mat: attRows.reduce((s, r) => s + Number(r.present) + Number(r.late), 0),
          nghi_co_phep: attRows.reduce((s, r) => s + Number(r.excused), 0),
          nghi_khong_phep: attRows.reduce((s, r) => s + Number(r.unexcused), 0),
        },
      };
    },
  },
  {
    allowed: allow("students"),
    tool: {
      name: "tim_hoc_sinh",
      description: "Tìm học sinh theo một phần họ tên hoặc mã học sinh (trong phạm vi tôi được xem). Trả về mã, ngày sinh, lớp, trạng thái.",
      input_schema: { type: "object", properties: { tu_khoa: { type: "string" } }, required: ["tu_khoa"] },
    },
    run: async (ctx, i) => {
      const q = cleanSearch(String(i.tu_khoa ?? ""));
      if (q.length < 2) return { loi: "Từ khóa quá ngắn." };
      const { data, error } = await ctx.supabase
        .from("students")
        .select("id, code, full_name, date_of_birth, status, enrollments(status, academic_year_id, classes(name))")
        .or(`full_name.ilike.%${q}%,code.ilike.%${q}%`)
        .order("full_name")
        .limit(15);
      if (error) return fail(error);
      return {
        hoc_sinh: ((data ?? []) as any[]).map((s) => ({
          ho_ten: s.full_name, ma: s.code, ngay_sinh: s.date_of_birth ?? undefined, trang_thai: STUDENT_STATUS[s.status] ?? s.status,
          lop: (s.enrollments ?? []).find((e: any) => e.status === "active" && e.academic_year_id === ctx.year?.id)?.classes?.name,
          link: `/students/${s.id}`,
        })),
      };
    },
  },
  {
    allowed: allow("staff"),
    tool: {
      name: "tim_nhan_su",
      description: "Tìm cán bộ, giáo viên, nhân viên theo một phần họ tên, mã hoặc chức vụ. Trả về chức vụ, tổ/bộ phận, liên hệ công việc.",
      input_schema: { type: "object", properties: { tu_khoa: { type: "string" } }, required: ["tu_khoa"] },
    },
    run: async (ctx, i) => {
      const q = cleanSearch(String(i.tu_khoa ?? ""));
      if (q.length < 2) return { loi: "Từ khóa quá ngắn." };
      const { data, error } = await ctx.supabase
        .from("staff")
        .select("id, code, full_name, position, status, work_phone, work_email, departments(name)")
        .or(`full_name.ilike.%${q}%,code.ilike.%${q}%,position.ilike.%${q}%`)
        .order("full_name")
        .limit(15);
      if (error) return fail(error);
      return {
        nhan_su: ((data ?? []) as any[]).map((s) => ({
          ho_ten: s.full_name, ma: s.code, chuc_vu: s.position ?? undefined, to: s.departments?.name ?? undefined,
          trang_thai: STAFF_STATUS[s.status] ?? s.status, dien_thoai_cong_viec: s.work_phone ?? undefined, email_cong_viec: s.work_email ?? undefined,
          link: `/staff/${s.id}`,
        })),
      };
    },
  },
  {
    allowed: allow("announcements"),
    tool: {
      name: "xem_thong_bao",
      description: "Thông báo đã phát hành trong N ngày gần đây (mặc định 7); nếu tôi có quyền duyệt thì kèm thông báo đang chờ duyệt.",
      input_schema: { type: "object", properties: { so_ngay: { type: "integer", minimum: 1, maximum: 60 } } },
    },
    run: async (ctx, i) => {
      const days = Math.min(60, Math.max(1, Number(i.so_ngay) || 7));
      const nowIso = new Date().toISOString();
      const [pub, pend] = await Promise.all([
        ctx.supabase.from("announcements").select("id, title, priority, published_at")
          .in("status", ["published", "scheduled"]).or(`publish_at.is.null,publish_at.lte.${nowIso}`)
          .gte("published_at", new Date(Date.now() - days * 864e5).toISOString()).order("published_at", { ascending: false }).limit(30),
        can(ctx.role, PERMS.approveAnnouncement)
          ? ctx.supabase.from("announcements").select("id, title, created_at, status").eq("status", "pending").order("created_at").limit(30)
          : Promise.resolve({ data: null }),
      ]);
      if (pub.error) return fail(pub.error);
      return {
        thong_bao: ((pub.data ?? []) as any[]).map((a) => ({ tieu_de: a.title, muc_do: PRIORITY[a.priority] ?? a.priority, ngay: vnDay(a.published_at), link: `/announcements/${a.id}` })),
        cho_duyet: pend.data ? (pend.data as any[]).map((a) => ({ tieu_de: a.title, trang_thai: ANN_STATUS[a.status], ngay_tao: vnDay(a.created_at), link: `/announcements/${a.id}` })) : undefined,
      };
    },
  },
  {
    allowed: allow("menus"),
    tool: {
      name: "xem_thuc_don",
      description: "Thực đơn bán trú của tuần chứa ngày được hỏi (mặc định tuần này).",
      input_schema: { type: "object", properties: { ngay: DATE } },
    },
    run: async (ctx, i) => {
      const week = mondayOf(isDate(i.ngay) ? i.ngay : todayVN());
      const { data, error } = await ctx.supabase.from("menus").select("week_start, items, note, status").eq("week_start", week).maybeSingle();
      if (error) return fail(error);
      if (!data) return { tuan_tu: week, thuc_don: null, ghi_chu: "Chưa có thực đơn tuần này." };
      return { tuan_tu: week, trang_thai: data.status === "published" ? "Đã công bố" : "Bản nháp", thuc_don: data.items, ghi_chu: data.note ?? undefined, link: "/menus" };
    },
  },
  {
    allowed: allow("chat"),
    tool: {
      name: "tin_nhan_chua_doc",
      description: "Các cuộc trò chuyện nội bộ có tin nhắn tôi chưa đọc (chỉ tên cuộc trò chuyện và số tin, không có nội dung).",
      input_schema: { type: "object", properties: {} },
    },
    run: async (ctx) => {
      const { data, error } = await ctx.supabase.rpc("chat_my_rooms");
      if (error) return fail(error);
      const rooms = ((data ?? []) as any[]).filter((r) => Number(r.unread) > 0);
      return {
        tong_chua_doc: rooms.reduce((s, r) => s + Number(r.unread), 0),
        cuoc_tro_chuyen: rooms.map((r) => ({ ten: r.title, loai: r.kind === "group" ? "Nhóm" : "1-1", chua_doc: Number(r.unread), tin_cuoi_luc: r.last_at, link: `/chat/${r.room_id}` })),
      };
    },
  },
];

/** Các công cụ người này được dùng (theo vai trò). Thứ tự cố định để tận dụng bộ nhớ đệm của API. */
export function toolsFor(ctx: Ctx) {
  const defs = DEFS.filter((d) => d.allowed(ctx));
  return {
    tools: defs.map((d) => d.tool),
    run: async (name: string, input: unknown) => {
      const d = defs.find((x) => x.tool.name === name);
      if (!d) return { loi: "Bạn không có quyền dùng công cụ này." };
      try {
        return await d.run(ctx, (input ?? {}) as any);
      } catch {
        return { loi: "Có lỗi khi đọc dữ liệu." };
      }
    },
  };
}
