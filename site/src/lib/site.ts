import { cache } from "react";
import { db } from "./supabase";

export const LOGO_URL =
  "https://admintruong.haiphong.shieldix.app/UploadImages/config/haiphong/2024/th-thcsvietanh/logo-new_31720241537.png";
/** Cổng thông tin do Sở GD&ĐT Hải Phòng cấp: vẫn là nơi đăng các nội dung công khai bắt buộc */
export const SO_PORTAL = "https://th-thcsvietanh.haiphong.edu.vn";

export function siteUrl() {
  const vercel = process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "";
  return (process.env.NEXT_PUBLIC_SITE_URL || vercel || "http://localhost:3001").replace(/\/$/, "");
}

/** Chuyên mục bài viết, khớp với danh sách chuyên mục trong hệ thống quản trị */
export const CATEGORIES = [
  { slug: "tin-tuc-su-kien", name: "Tin tức - Sự kiện" },
  { slug: "thong-bao", name: "Thông báo" },
  { slug: "tuyen-sinh", name: "Tuyển sinh" },
  { slug: "cong-tac-chuyen-mon", name: "Công tác chuyên môn" },
  { slug: "thanh-tich", name: "Thành tích nhà trường" },
  { slug: "gioi-thieu", name: "Giới thiệu" },
] as const;
export const categoryBySlug = (s?: string) => CATEGORIES.find((c) => c.slug === s);
export const categorySlug = (name: string) => CATEGORIES.find((c) => c.name === name)?.slug;

export type SiteContent = Record<string, string>;
const DEFAULTS: SiteContent = {
  school_name: "Trường Tiểu học và THCS Việt-Anh",
  address: "751 Nguyễn Văn Linh, An Biên, Hải Phòng",
  phone: "0904 399 929",
  email: "hethonggiaoducvas@gmail.com",
  facebook: "https://www.facebook.com/vietanhschoolhaiphong",
  hero_title: "Trường Tiểu học và THCS Việt-Anh",
};

/** Nội dung các trang (Giới thiệu, Liên hệ…) do nhà trường sửa trong mục Website trường */
export const getContent = cache(async (): Promise<SiteContent> => {
  try {
    const { data } = await db().from("site_content").select("key, value");
    const out: SiteContent = { ...DEFAULTS };
    for (const r of data ?? []) if (r.value?.trim()) out[r.key] = r.value.trim();
    return out;
  } catch {
    return { ...DEFAULTS };
  }
});

export type PostSummary = {
  slug: string; title: string; category: string; summary: string | null; cover_url: string | null; published_at: string; pinned: boolean;
};
export type Post = PostSummary & { content: string | null; updated_at: string };

export async function listPosts(category?: string | null, limit = 12, offset = 0): Promise<PostSummary[]> {
  try {
    const { data, error } = await db().rpc("site_posts", { p_category: category ?? null, p_limit: limit, p_offset: offset });
    if (error) return [];
    return (data ?? []) as PostSummary[];
  } catch {
    return [];
  }
}

export async function countPosts(category?: string | null): Promise<number> {
  try {
    const { data } = await db().rpc("site_post_count", { p_category: category ?? null });
    return Number(data ?? 0);
  } catch {
    return 0;
  }
}

export const getPost = cache(async (slug: string): Promise<Post | null> => {
  try {
    const { data } = await db().rpc("site_post", { p_slug: slug });
    return ((data ?? [])[0] as Post) ?? null;
  } catch {
    return null;
  }
});

export type AdmissionOptions = {
  grades: { id: string; name: string; level: string }[];
  programs: { id: string; name: string; description: string | null; tuition_note: string | null }[];
};
export async function admissionOptions(): Promise<AdmissionOptions> {
  try {
    const { data } = await db().rpc("admission_public_options");
    return (data ?? { grades: [], programs: [] }) as AdmissionOptions;
  } catch {
    return { grades: [], programs: [] };
  }
}

export function fmtDate(iso: string | null | undefined) {
  if (!iso) return "";
  return new Intl.DateTimeFormat("vi-VN", { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "Asia/Ho_Chi_Minh" }).format(new Date(iso));
}

export function telHref(phone: string) {
  return "tel:" + phone.replace(/[^0-9+]/g, "");
}

export type JobSummary = {
  slug: string; title: string; category: string; quantity: number | null; employment_type: string | null;
  salary: string | null; work_location: string | null;
  subject: string | null; school_level: string | null; work_mode: string | null; academic_year: string | null; deadline: string | null; published_at: string;
};
export type Job = JobSummary & {
  description: string | null; requirements: string | null; benefits: string | null; how_to_apply: string | null; is_open: boolean;
};

export async function listJobs(): Promise<JobSummary[]> {
  try {
    const { data, error } = await db().rpc("site_jobs");
    if (error) return [];
    return (data ?? []) as JobSummary[];
  } catch {
    return [];
  }
}

export const getJob = cache(async (slug: string): Promise<Job | null> => {
  try {
    const { data } = await db().rpc("site_job", { p_slug: slug });
    return ((data ?? [])[0] as Job) ?? null;
  } catch {
    return null;
  }
});

/** Ngày dạng YYYY-MM-DD -> dd/mm/yyyy */
export function fmtDay(d: string | null | undefined) {
  if (!d) return "";
  const [y, m, day] = d.slice(0, 10).split("-");
  return `${day}/${m}/${y}`;
}

export type PublicDish = { name: string; category: string; description: string | null; image_url: string | null; kcal: number | null };
export type PublicMenu = {
  week_start: string;
  note: string | null;
  items: Record<string, string>;
  meals: { day: string; slot: string; dishes: PublicDish[] }[];
  weeks: string[];
  /** tên món (chữ thường) -> ảnh */
  dish_images?: Record<string, string>;
};

/** Thực đơn bán trú đã phát hành (tuần gần nhất hoặc tuần chọn). Không có giá. */
export async function getMenu(week?: string | null): Promise<PublicMenu | null> {
  try {
    const { data, error } = await db().rpc("site_menu", { p_week: week && /^\d{4}-\d{2}-\d{2}$/.test(week) ? week : null });
    if (error || !data) return null;
    return data as PublicMenu;
  } catch {
    return null;
  }
}
