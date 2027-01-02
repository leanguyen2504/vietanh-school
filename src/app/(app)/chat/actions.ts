"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { dbError, guard, isErr, type ActionState } from "@/lib/auth";
import { MODULE_ACCESS } from "@/lib/roles";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const uuid = { safeParse: (x: string) => (UUID.test(x) ? { success: true as const, data: x } : { success: false as const }) };
const ids = (fd: FormData, key: string) => fd.getAll(key).map(String).filter((x) => uuid.safeParse(x).success);

/** Mở (hoặc tạo) cuộc trò chuyện 1-1 */
export async function openDirect(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const ctx = await guard(MODULE_ACCESS.chat);
  if (isErr(ctx)) return ctx;
  const other = uuid.safeParse(String(fd.get("profile_id") ?? ""));
  if (!other.success) return { error: "Hãy chọn người muốn nhắn." };
  const { data, error } = await ctx.supabase.rpc("chat_open_direct", { p_other: other.data });
  if (error) return { error: dbError(error) };
  redirect(`/chat/${data}`);
}

/** Tạo nhóm trò chuyện */
export async function createGroup(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const ctx = await guard(MODULE_ACCESS.chat);
  if (isErr(ctx)) return ctx;
  const name = String(fd.get("name") ?? "").trim();
  if (!name) return { error: "Hãy đặt tên nhóm." };
  if (name.length > 80) return { error: "Tên nhóm tối đa 80 ký tự." };
  const members = ids(fd, "members").filter((x) => x !== ctx.userId);
  if (!members.length) return { error: "Hãy chọn ít nhất một thành viên." };
  const { data, error } = await ctx.supabase.rpc("chat_create_group", { p_name: name, p_members: members });
  if (error) return { error: dbError(error) };
  redirect(`/chat/${data}`);
}

export async function addMembers(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const ctx = await guard(MODULE_ACCESS.chat);
  if (isErr(ctx)) return ctx;
  const room = String(fd.get("room_id") ?? "");
  const members = ids(fd, "members");
  if (!uuid.safeParse(room).success || !members.length) return { error: "Hãy chọn người cần thêm." };
  const { data, error } = await ctx.supabase.rpc("chat_add_members", { p_room: room, p_members: members });
  if (error) return { error: dbError(error) };
  revalidatePath(`/chat/${room}`);
  return { ok: true, message: data ? `Đã thêm ${data} người vào nhóm.` : "Những người này đã ở trong nhóm." };
}

export async function removeMember(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const ctx = await guard(MODULE_ACCESS.chat);
  if (isErr(ctx)) return ctx;
  const room = String(fd.get("room_id") ?? "");
  const who = String(fd.get("profile_id") ?? "");
  if (!uuid.safeParse(room).success || !uuid.safeParse(who).success) return { error: "Dữ liệu không hợp lệ." };
  const { error } = await ctx.supabase.rpc("chat_remove_member", { p_room: room, p_profile: who });
  if (error) return { error: dbError(error) };
  if (who === ctx.userId) redirect("/chat");
  revalidatePath(`/chat/${room}`);
  return { ok: true, message: "Đã mời ra khỏi nhóm." };
}

export async function renameGroup(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const ctx = await guard(MODULE_ACCESS.chat);
  if (isErr(ctx)) return ctx;
  const room = String(fd.get("room_id") ?? "");
  const name = String(fd.get("name") ?? "").trim();
  if (!uuid.safeParse(room).success || !name) return { error: "Hãy nhập tên nhóm." };
  const { error } = await ctx.supabase.rpc("chat_rename_group", { p_room: room, p_name: name });
  if (error) return { error: dbError(error) };
  revalidatePath("/chat", "layout");
  return { ok: true, message: "Đã đổi tên nhóm." };
}

/** Tùy chọn riêng: tắt thông báo, ghim lên đầu */
export async function setPrefs(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const ctx = await guard(MODULE_ACCESS.chat);
  if (isErr(ctx)) return ctx;
  const room = String(fd.get("room_id") ?? "");
  if (!uuid.safeParse(room).success) return { error: "Dữ liệu không hợp lệ." };
  const flag = (k: string) => (fd.has(k) ? fd.get(k) === "1" : null);
  const { error } = await ctx.supabase.rpc("chat_set_prefs", { p_room: room, p_muted: flag("muted"), p_pinned: flag("pinned") });
  if (error) return { error: dbError(error) };
  revalidatePath("/chat", "layout");
  return { ok: true };
}

/** Xóa cuộc trò chuyện ở phía mình (người khác vẫn thấy) */
export async function clearRoom(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const ctx = await guard(MODULE_ACCESS.chat);
  if (isErr(ctx)) return ctx;
  const room = String(fd.get("room_id") ?? "");
  if (!uuid.safeParse(room).success) return { error: "Dữ liệu không hợp lệ." };
  const { error } = await ctx.supabase.rpc("chat_clear_room", { p_room: room });
  if (error) return { error: dbError(error) };
  revalidatePath("/chat", "layout");
  redirect("/chat");
}

/** Giải tán nhóm với mọi người (chỉ người tạo nhóm; database kiểm tra lại) */
export async function deleteGroup(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const ctx = await guard(MODULE_ACCESS.chat);
  if (isErr(ctx)) return ctx;
  const room = String(fd.get("room_id") ?? "");
  if (!uuid.safeParse(room).success) return { error: "Dữ liệu không hợp lệ." };
  const { error } = await ctx.supabase.rpc("chat_delete_group", { p_room: room });
  if (error) return { error: dbError(error) };
  revalidatePath("/chat", "layout");
  redirect("/chat");
}

export async function setAdmin(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const ctx = await guard(MODULE_ACCESS.chat);
  if (isErr(ctx)) return ctx;
  const room = String(fd.get("room_id") ?? "");
  const who = String(fd.get("profile_id") ?? "");
  if (!uuid.safeParse(room).success || !uuid.safeParse(who).success) return { error: "Dữ liệu không hợp lệ." };
  const { error } = await ctx.supabase.rpc("chat_set_admin", { p_room: room, p_profile: who, p_admin: fd.get("admin") === "1" });
  if (error) return { error: dbError(error) };
  revalidatePath(`/chat/${room}`);
  return { ok: true };
}
