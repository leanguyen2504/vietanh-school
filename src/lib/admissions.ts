import type { Ctx } from "@/lib/auth";
import { can, PERMS } from "@/lib/roles";

export const STAGES = [
  { key: "new", label: "Mới đăng ký", tone: "brand" },
  { key: "consulting", label: "Đang tư vấn", tone: "info" },
  { key: "visit", label: "Hẹn tham quan / kiểm tra", tone: "warning" },
  { key: "reserved", label: "Đã giữ chỗ", tone: "warning" },
  { key: "enrolled", label: "Nhập học", tone: "success" },
  { key: "lost", label: "Không theo học", tone: "neutral" },
] as const;
export type Stage = (typeof STAGES)[number]["key"];
export const STAGE_LABEL: Record<string, string> = Object.fromEntries(STAGES.map((s) => [s.key, s.label]));
export const STAGE_TONE: Record<string, any> = Object.fromEntries(STAGES.map((s) => [s.key, s.tone]));
/** Các bước còn đang chăm sóc (chưa kết thúc) */
export const OPEN_STAGES = ["new", "consulting", "visit", "reserved"];

export const SOURCES: Record<string, string> = {
  website: "Website / form đăng ký",
  referral: "Người giới thiệu",
  facebook: "Fanpage / mạng xã hội",
  walk_in: "Đến trực tiếp",
  phone: "Gọi điện / Zalo",
  event: "Hội thảo / sự kiện",
  other: "Khác",
};

export const ACTIVITY_KINDS: Record<string, string> = {
  call: "Gọi điện",
  zalo: "Nhắn Zalo / tin nhắn",
  meeting: "Gặp trực tiếp",
  visit: "Tham quan trường",
  test: "Kiểm tra đầu vào",
  note: "Ghi chú",
  stage: "Chuyển bước",
};

export const CREDIT_ROLE: Record<string, string> = { referrer: "Giới thiệu", consultant: "Tư vấn chốt" };

export const WEB_POST_STATUS: Record<string, string> = { idea: "Ý tưởng", drafting: "Đang soạn", review: "Chờ duyệt", published: "Đã đăng" };
export const WEB_CATEGORIES = ["Tin tức - Sự kiện", "Tuyển sinh", "Thông báo", "Công tác chuyên môn", "Thành tích nhà trường", "Giới thiệu"];

/** Website truyền thông của trường (thư mục site/, dự án Vercel "truong-vietanh"), tên miền chính thức vietanhhp.edu.vn. Đổi tên miền: đặt NEXT_PUBLIC_PUBLIC_SITE_URL. */
export const PUBLIC_SITE = (process.env.NEXT_PUBLIC_PUBLIC_SITE_URL || "https://vietanhhp.edu.vn").replace(/\/$/, "");
/** Cổng thông tin do Sở GD&ĐT Hải Phòng cung cấp: vẫn dùng cho nội dung công khai bắt buộc */
export const SCHOOL_SITE = "https://th-thcsvietanh.haiphong.edu.vn";
export const SCHOOL_SITE_ADMIN = "https://admintruong.haiphong.edu.vn/";
export const SCHOOL_FANPAGE = "https://www.facebook.com/vietanhschoolhaiphong";

/** Địa chỉ chính thức của cổng, dùng cho mọi link gửi cho người khác (giới thiệu, đăng ký, sơ đồ).
 * Link trong thư đặt lại mật khẩu dùng NEXT_PUBLIC_SITE_URL, vì Supabase phải cho phép địa chỉ đó trước. */
export const PORTAL_SITE = (process.env.NEXT_PUBLIC_PORTAL_URL || "https://quantri.vietanhhp.edu.vn").replace(/\/$/, "");
export function referralLink(code?: string | null) {
  return `${PORTAL_SITE}/dang-ky${code ? `?ref=${code}` : ""}`;
}

export function admissionsPerms(ctx: Ctx) {
  const r = ctx.admissionsRole;
  /** Quản trị hệ thống: "viewer" = xem mọi thứ như Chủ đầu tư nhưng không thao tác */
  const editor = !!r && r !== "viewer";
  return {
    /** Xem mọi hồ sơ: đội tuyển sinh, Chủ đầu tư, Quản trị hệ thống (chỉ xem) */
    seeAll: !!r,
    /** Đội tuyển sinh + Chủ đầu tư: nhập, chăm sóc, phân công, nhập học */
    manage: editor,
    /** Người duyệt + Chủ đầu tư: xác nhận ghi công, đặt chỉ tiêu */
    confirm: r === "owner" || r === "approver",
    stats: !!r,
    payout: can(ctx.role, PERMS.admissionPayout),
    leads: !!r,
    /** Thêm hồ sơ mới */
    create: editor,
    /** Chỉ Chủ đầu tư thêm / bớt người trong đội tuyển sinh */
    team: r === "owner",
  };
}

export const TEAM_ROLE: Record<string, string> = { member: "Làm tuyển sinh", approver: "Làm tuyển sinh + duyệt", viewer: "Chỉ xem (Quản trị hệ thống)" };

/** Người có thể được giao phụ trách hồ sơ: Chủ đầu tư và đội tuyển sinh */
export async function admissionPeople(ctx: Ctx) {
  const [{ data: team }, { data: owners }] = await Promise.all([
    ctx.supabase.from("admission_team").select("profile:profile_id(id, full_name, is_active)"),
    ctx.supabase.from("profiles").select("id, full_name").eq("role", "owner").eq("is_active", true),
  ]);
  const list = [
    ...((owners ?? []) as any[]),
    ...((team ?? []) as any[]).map((t) => t.profile).filter((p: any) => p?.is_active),
  ].map((p: any) => ({ id: p.id as string, full_name: p.full_name as string }));
  return Array.from(new Map(list.map((p) => [p.id, p])).values()).sort((a, b) => a.full_name.localeCompare(b.full_name, "vi"));
}

export async function admissionSettings(ctx: Ctx) {
  const { data } = await ctx.supabase.from("app_settings").select("key, value").like("key", "admission_%");
  const m = Object.fromEntries((data ?? []).map((r: any) => [r.key, r.value]));
  const split = (m.admission_default_split ?? {}) as { referrer?: number; consultant?: number };
  return {
    bonus: Number(m.admission_bonus_per_student ?? 0) || 0,
    referrerPct: Number(split.referrer ?? 50),
    consultantPct: Number(split.consultant ?? 50),
    followupDays: Number(m.admission_followup_days ?? 3) || 3,
  };
}

export async function gradeOptions(ctx: Ctx) {
  const { data } = await ctx.supabase
    .from("grades")
    .select("id, name, grade_number, school_levels!inner(name, is_active, sort_order)")
    .eq("school_levels.is_active", true);
  return ((data ?? []) as any[])
    .map((g) => ({ id: g.id as string, name: g.name as string, n: g.grade_number as number, level: g.school_levels?.name as string, ls: g.school_levels?.sort_order ?? 0 }))
    .sort((a, b) => a.ls - b.ls || a.n - b.n);
}

export async function programOptions(ctx: Ctx, onlyActive = true) {
  let q = ctx.supabase.from("admission_programs").select("id, name, level_id, description, tuition_note, is_active, sort_order");
  if (onlyActive) q = q.eq("is_active", true);
  const { data } = await q.order("sort_order").order("name");
  return (data ?? []) as { id: string; name: string; level_id: string | null; description: string | null; tuition_note: string | null; is_active: boolean; sort_order: number }[];
}

export async function staffOptions(ctx: Ctx) {
  const { data } = await ctx.supabase.from("staff").select("id, full_name").eq("status", "working").order("full_name");
  return (data ?? []) as { id: string; full_name: string }[];
}

/** 0.5 → "0,5" ; 2 → "2" */
export function fmtCount(n: number) {
  return Number(n).toLocaleString("vi-VN", { maximumFractionDigits: 2 });
}
