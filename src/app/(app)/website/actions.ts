"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { dbError, guard, isErr, type ActionState } from "@/lib/auth";
import { can, MODULE_ACCESS, PERMS } from "@/lib/roles";
import { PUBLIC_SITE } from "@/lib/admissions";
import { SITE_CONTENT_KEYS } from "./content-keys";

const Schema = z.object({
  title: z.string().trim().min(3, "Tiêu đề quá ngắn").max(200),
  category: z.string().trim().max(60).default("Tin tức - Sự kiện"),
  summary: z.string().trim().max(500, "Tóm tắt tối đa 500 ký tự").optional().transform((v) => v || null),
  content: z.string().trim().max(20000).optional().transform((v) => v || null),
  cover_url: z.string().trim().max(500).optional()
    .transform((v) => v || null)
    .refine((v) => !v || /^https?:\/\//.test(v), "Link ảnh không hợp lệ"),
  status: z.enum(["idea", "drafting", "review", "published"]).default("idea"),
  planned_date: z.string().optional().transform((v) => (v && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : null)),
  assignee_id: z.string().optional().transform((v) => (v && /^[0-9a-f-]{36}$/i.test(v) ? v : null)),
  pinned: z.string().optional().transform((v) => v === "on"),
});

/** Tạo đường dẫn bài từ tiêu đề: "Lễ khai giảng 2026" -> "le-khai-giang-2026-ab12" */
function makeSlug(title: string) {
  const base = title.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[đĐ]/g, "d").toLowerCase()
    .replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 80).replace(/-+$/, "");
  return `${base || "bai-viet"}-${crypto.randomUUID().slice(0, 4)}`;
}

function revalidate() {
  revalidatePath("/website");
}

export async function saveWebPost(_: ActionState, fd: FormData): Promise<ActionState> {
  const ctx = await guard(MODULE_ACCESS.website);
  if (isErr(ctx)) return ctx;
  const p = Schema.safeParse(Object.fromEntries(fd));
  if (!p.success) return { error: p.error.issues[0]?.message ?? "Dữ liệu không hợp lệ" };
  const d = p.data;
  const manage = can(ctx.role, PERMS.manageWebsite);
  if (d.status === "published" && !manage) return { error: "Chỉ Ban Giám hiệu, Văn phòng hoặc Quản trị được đăng bài lên website. Hãy chọn \"Chờ duyệt\"." };
  if (d.status === "published" && !d.content && !d.summary) return { error: "Bài đăng lên website cần có nội dung." };

  const id = String(fd.get("id") ?? "");
  const row: Record<string, unknown> = { ...d, pinned: manage ? d.pinned : false };
  if (d.status === "published") {
    let slug: string | null = null;
    if (id) {
      const { data: cur } = await ctx.supabase.from("web_posts").select("slug").eq("id", id).maybeSingle();
      slug = cur?.slug ?? null;
    }
    slug ??= makeSlug(d.title);
    row.slug = slug;
    row.published_url = `${PUBLIC_SITE}/tin-tuc/${slug}`;
  }
  const { error, count } = id
    ? await ctx.supabase.from("web_posts").update(row, { count: "exact" }).eq("id", id)
    : await ctx.supabase.from("web_posts").insert({ ...row, created_by: ctx.userId }, { count: "exact" });
  if (error) return { error: dbError(error) };
  if (!count) return { error: "Bạn không có quyền sửa bài này." };
  revalidate();
  if (d.status === "published") return { ok: true, message: "Đã đăng lên website. Bài hiện trên web sau khoảng 1 phút." };
  return { ok: true, message: id ? "Đã lưu." : "Đã lưu bài." };
}

/** Gỡ bài khỏi website (đưa về Chờ duyệt), không xóa nội dung */
export async function unpublishWebPost(_: ActionState, fd: FormData): Promise<ActionState> {
  const ctx = await guard(PERMS.manageWebsite);
  if (isErr(ctx)) return ctx;
  const { error, count } = await ctx.supabase.from("web_posts").update({ status: "review" }, { count: "exact" }).eq("id", String(fd.get("id")));
  if (error) return { error: dbError(error) };
  if (!count) return { error: "Không tìm thấy bài." };
  revalidate();
  return { ok: true, message: "Đã gỡ bài khỏi website." };
}

export async function deleteWebPost(_: ActionState, fd: FormData): Promise<ActionState> {
  const ctx = await guard(MODULE_ACCESS.website);
  if (isErr(ctx)) return ctx;
  const { error, count } = await ctx.supabase.from("web_posts").delete({ count: "exact" }).eq("id", String(fd.get("id")));
  if (error) return { error: dbError(error) };
  if (!count) return { error: "Bạn không có quyền xóa bài này." };
  revalidate();
  return { ok: true, message: "Đã xóa." };
}

/** Lưu nội dung các trang tĩnh của website (Giới thiệu, Liên hệ, Tuyển sinh, Trang chủ) */
export async function saveSiteContent(_: ActionState, fd: FormData): Promise<ActionState> {
  const ctx = await guard(PERMS.manageWebsite);
  if (isErr(ctx)) return ctx;
  const rows = SITE_CONTENT_KEYS
    .filter((k) => fd.has(k.key))
    .map((k) => ({ key: k.key, value: String(fd.get(k.key) ?? "").trim().slice(0, k.long ? 20000 : 500) }));
  for (const r of rows) {
    if (["facebook", "hero_image"].includes(r.key) && r.value && !/^https?:\/\//.test(r.value)) return { error: "Link phải bắt đầu bằng http:// hoặc https://" };
  }
  if (!rows.length) return { error: "Không có gì để lưu." };
  const { error } = await ctx.supabase.from("site_content").upsert(rows, { onConflict: "key" });
  if (error) return { error: dbError(error) };
  revalidate();
  return { ok: true, message: "Đã lưu. Website cập nhật sau khoảng 1 phút." };
}
