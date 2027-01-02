"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { dbError, guard, isErr, type ActionState, type Ctx } from "@/lib/auth";
import { MODULE_ACCESS } from "@/lib/roles";
import { APPROVAL_FILE_EXT, APPROVAL_FILE_MAX_MB } from "./config";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Tải tệp nhỏ đính kèm lên kho riêng tư: documents/approvals/<mã người gửi>/... */
async function uploadAttachment(ctx: Ctx, fd: FormData): Promise<{ path: string; name: string; size: number } | { error: string } | null> {
  const file = fd.get("file");
  if (!(file instanceof File) || file.size === 0) return null;
  const ext = (file.name.split(".").pop() ?? "").toLowerCase();
  if (!APPROVAL_FILE_EXT.includes(ext)) return { error: `Chỉ đính kèm được tệp ${APPROVAL_FILE_EXT.join(", ")}. Ảnh hoặc tệp lớn hãy để trên Google Drive rồi dán đường link.` };
  if (file.size > APPROVAL_FILE_MAX_MB * 1024 * 1024) return { error: `Tệp vượt quá ${APPROVAL_FILE_MAX_MB} MB. Hãy để tệp trên Google Drive rồi dán đường link.` };
  const safe = file.name.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/g, "d").replace(/Đ/g, "D").replace(/[^a-zA-Z0-9._-]+/g, "_").slice(-80);
  const path = `approvals/${ctx.userId}/${crypto.randomUUID()}-${safe}`;
  const { error } = await ctx.supabase.storage.from("documents").upload(path, file, { contentType: file.type || undefined, upsert: false });
  if (error) return { error: "Không tải được tệp lên: " + error.message };
  return { path, name: file.name.slice(-200), size: file.size };
}

const linkSchema = z
  .string()
  .trim()
  .max(1000)
  .optional()
  .transform((v) => v || null)
  .refine((v) => !v || /^https?:\/\//i.test(v), "Đường link phải bắt đầu bằng http:// hoặc https://");

export async function submitApproval(_: ActionState, fd: FormData): Promise<ActionState> {
  const ctx = await guard(MODULE_ACCESS.approvals);
  if (isErr(ctx)) return ctx;
  const p = z
    .object({
      title: z.string().trim().min(2, "Cần tiêu đề văn bản").max(200),
      doc_type: z.string().trim().max(40).optional(),
      summary: z.string().trim().max(4000, "Nội dung tối đa 4.000 ký tự").optional(),
      link_url: linkSchema,
      final_level: z.enum(["head", "principal", "director", "owner"], { message: "Chọn cấp duyệt cuối cùng" }),
      priority: z.enum(["normal", "high", "urgent"]).default("normal"),
      due_date: z.string().optional().transform((v) => v || null),
    })
    .safeParse(Object.fromEntries([...fd.entries()].filter(([, v]) => typeof v === "string")));
  if (!p.success) return { error: p.error.issues[0].message };
  const up = await uploadAttachment(ctx, fd);
  if (up && "error" in up) return { error: up.error };
  if (!p.data.summary && !p.data.link_url && !up) return { error: "Hãy nhập nội dung, dán đường link hoặc đính kèm tệp." };

  const { data, error } = await ctx.supabase.rpc("doc_approval_submit", {
    p_title: p.data.title,
    p_doc_type: p.data.doc_type ?? "Khác",
    p_summary: p.data.summary ?? null,
    p_link: p.data.link_url,
    p_file_path: up?.path ?? null,
    p_file_name: up?.name ?? null,
    p_file_size: up?.size ?? null,
    p_final: p.data.final_level,
    p_priority: p.data.priority,
    p_due: p.data.due_date,
  });
  if (error) {
    if (up) await ctx.supabase.storage.from("documents").remove([up.path]);
    return { error: dbError(error) };
  }
  revalidatePath("/approvals");
  redirect(`/approvals/${data}?sent=1`);
}

export async function actOnApproval(_: ActionState, fd: FormData): Promise<ActionState> {
  const ctx = await guard(MODULE_ACCESS.approvals);
  if (isErr(ctx)) return ctx;
  const id = String(fd.get("id") ?? "");
  const action = String(fd.get("decision") ?? "");
  const note = String(fd.get("note") ?? "").trim().slice(0, 2000);
  if (!UUID.test(id) || !["approve", "return", "reject"].includes(action)) return { error: "Thao tác không hợp lệ." };
  if (action !== "approve" && !note) return { error: "Hãy ghi lý do để người gửi biết cần sửa gì." };
  const { data, error } = await ctx.supabase.rpc("doc_approval_act", { p_id: id, p_action: action, p_note: note || null });
  if (error) return { error: dbError(error) };
  revalidatePath("/approvals");
  revalidatePath(`/approvals/${id}`);
  revalidatePath("/", "layout");
  const msg: Record<string, string> = {
    forwarded: "Đã duyệt và chuyển lên cấp tiếp theo.",
    approved: "Đã duyệt. Đây là cấp cuối cùng, văn bản đã hoàn tất.",
    returned: "Đã trả lại văn bản cho người gửi.",
    rejected: "Đã ghi nhận không duyệt.",
  };
  return { ok: true, message: msg[data as string] ?? "Đã lưu." };
}

export async function resubmitApproval(_: ActionState, fd: FormData): Promise<ActionState> {
  const ctx = await guard(MODULE_ACCESS.approvals);
  if (isErr(ctx)) return ctx;
  const p = z
    .object({
      id: z.string().regex(UUID, "Thao tác không hợp lệ."),
      title: z.string().trim().min(2, "Cần tiêu đề văn bản").max(200),
      summary: z.string().trim().max(4000, "Nội dung tối đa 4.000 ký tự").optional(),
      link_url: linkSchema,
      note: z.string().trim().max(2000).optional(),
    })
    .safeParse(Object.fromEntries([...fd.entries()].filter(([, v]) => typeof v === "string")));
  if (!p.success) return { error: p.error.issues[0].message };
  const { data: old } = await ctx.supabase.from("doc_approvals").select("file_path").eq("id", p.data.id).maybeSingle();
  const up = await uploadAttachment(ctx, fd);
  if (up && "error" in up) return { error: up.error };
  const { error } = await ctx.supabase.rpc("doc_approval_resubmit", {
    p_id: p.data.id,
    p_title: p.data.title,
    p_summary: p.data.summary ?? null,
    p_link: p.data.link_url,
    p_file_path: up?.path ?? null,
    p_file_name: up?.name ?? null,
    p_file_size: up?.size ?? null,
    p_note: p.data.note ?? null,
  });
  if (error) {
    if (up) await ctx.supabase.storage.from("documents").remove([up.path]);
    return { error: dbError(error) };
  }
  // Thay tệp mới thì xóa tệp cũ cho đỡ tốn dung lượng
  if (up && old?.file_path) await ctx.supabase.storage.from("documents").remove([old.file_path]);
  revalidatePath("/approvals");
  revalidatePath(`/approvals/${p.data.id}`);
  return { ok: true, message: "Đã gửi lại. Văn bản được duyệt lại từ cấp đầu tiên." };
}

export async function withdrawApproval(_: ActionState, fd: FormData): Promise<ActionState> {
  const ctx = await guard(MODULE_ACCESS.approvals);
  if (isErr(ctx)) return ctx;
  const id = String(fd.get("id") ?? "");
  if (!UUID.test(id)) return { error: "Thao tác không hợp lệ." };
  const { error } = await ctx.supabase.rpc("doc_approval_withdraw", { p_id: id });
  if (error) return { error: dbError(error) };
  revalidatePath("/approvals");
  revalidatePath(`/approvals/${id}`);
  return { ok: true, message: "Đã rút lại văn bản." };
}

export async function deleteApproval(_: ActionState, fd: FormData): Promise<ActionState> {
  const ctx = await guard(MODULE_ACCESS.approvals);
  if (isErr(ctx)) return ctx;
  const id = String(fd.get("id") ?? "");
  if (!UUID.test(id)) return { error: "Thao tác không hợp lệ." };
  const { data: path, error } = await ctx.supabase.rpc("doc_approval_delete", { p_id: id });
  if (error) return { error: dbError(error) };
  if (typeof path === "string" && path) await ctx.supabase.storage.from("documents").remove([path]);
  revalidatePath("/approvals");
  redirect("/approvals?tab=mine");
}
