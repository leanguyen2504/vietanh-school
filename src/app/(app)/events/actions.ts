"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { dbError, getCtx, type ActionState } from "@/lib/auth";
import { can, MODULE_ACCESS } from "@/lib/roles";
import { vnLocalToISO, fmtDateTime, fmtTime } from "@/lib/format";
import { LEADERSHIP_ROLES } from "@/lib/calendar";

const Schema = z.object({
  id: z.string().optional().transform((v) => v || null),
  title: z.string().trim().min(2, "Cần nội dung lịch").max(200),
  kind: z.enum(["meeting", "work", "school", "personal", "leadership"]).default("work"),
  visibility: z.enum(["public", "private"]).default("public"),
  description: z.string().trim().max(2000).optional().transform((v) => v || null),
  start_at: z.string().min(1, "Cần thời gian bắt đầu"),
  end_at: z.string().min(1, "Cần thời gian kết thúc"),
  location: z.string().trim().max(120).optional().transform((v) => v || null),
  owner_staff_id: z.string().optional().transform((v) => v || null),
  participants: z.string().trim().max(300).optional().transform((v) => v || null),
  document_id: z.string().optional().transform((v) => v || null),
});

export type Conflict = { who: string; title: string; time: string };
export type EventFormState = ActionState & { conflicts?: Conflict[]; checked?: boolean };

async function staffCtx() {
  const ctx = await getCtx();
  if (!can(ctx.role, MODULE_ACCESS.events)) return null;
  return ctx;
}

/** Tạo hoặc sửa lịch. Kiểm tra trùng lịch người tham gia và địa điểm trước khi lưu. */
export async function saveEvent(_: EventFormState, fd: FormData): Promise<EventFormState> {
  const ctx = await staffCtx();
  if (!ctx) return { error: "Bạn không có quyền thực hiện thao tác này." };
  const p = Schema.safeParse(Object.fromEntries(fd));
  if (!p.success) return { error: p.error.issues[0].message };
  const { id, ...data } = p.data;
  if (data.kind === "leadership" && !can(ctx.role, [...LEADERSHIP_ROLES])) {
    return { error: "Chỉ Ban Giám hiệu mới tạo được Lịch Ban Giám hiệu." };
  }
  const start = vnLocalToISO(data.start_at);
  const end = vnLocalToISO(data.end_at);
  if (end <= start) return { error: "Giờ kết thúc phải sau giờ bắt đầu." };

  const join = fd.get("join") === "1";
  const invitees = [...new Set(fd.getAll("attendees").map(String).filter(Boolean))].filter((x) => x !== ctx.userId);
  const people = join ? [...invitees, ctx.userId] : invitees;

  // ---- Kiểm tra trùng lịch ----
  const [{ data: busy }, { data: room }, { data: names }] = await Promise.all([
    people.length
      ? ctx.supabase.rpc("calendar_busy", { p_profiles: people, p_from: start, p_to: end })
      : Promise.resolve({ data: [] as any[] }),
    data.location
      ? ctx.supabase.rpc("calendar_location_busy", { p_location: data.location, p_from: start, p_to: end })
      : Promise.resolve({ data: [] as any[] }),
    people.length ? ctx.supabase.from("profiles").select("id, full_name, email").in("id", people) : Promise.resolve({ data: [] as any[] }),
  ]);
  const nameOf = new Map((names ?? []).map((n: any) => [n.id, n.id === ctx.userId ? "Bạn" : n.full_name || n.email]));
  const span = (s: string, e: string) => `${fmtDateTime(s)}–${fmtTime(e)}`;
  const conflicts: Conflict[] = [
    ...((busy ?? []) as any[]).filter((b) => b.event_id !== id).map((b) => ({ who: nameOf.get(b.profile_id) ?? "Đồng nghiệp", title: b.title, time: span(b.starts_at, b.ends_at) })),
    ...((room ?? []) as any[]).filter((b) => b.event_id !== id).map((b) => ({ who: `Phòng/địa điểm "${data.location}"`, title: b.title, time: span(b.starts_at, b.ends_at) })),
  ];

  if (fd.get("check") === "1") {
    return conflicts.length
      ? { conflicts, checked: true }
      : { ok: true, checked: true, message: "Không trùng lịch: mọi người được mời và địa điểm đều trống giờ này." };
  }
  if (conflicts.length && fd.get("force") !== "1") return { conflicts };

  const row = { ...data, start_at: start, end_at: end };
  let eventId = id;
  if (id) {
    const { error, count } = await ctx.supabase.from("events").update(row, { count: "exact" }).eq("id", id);
    if (error) return { error: dbError(error) };
    if (!count) return { error: "Bạn chỉ sửa được lịch do mình tạo." };
  } else {
    const { data: ins, error } = await ctx.supabase.from("events").insert(row).select("id").single();
    if (error) return { error: dbError(error) };
    eventId = ins.id;
  }

  // ---- Cập nhật danh sách người tham gia ----
  const { data: current } = await ctx.supabase.from("event_attendees").select("profile_id").eq("event_id", eventId!);
  const have = new Set((current ?? []).map((a: any) => a.profile_id as string));
  const want = new Set(people);
  const toRemove = [...have].filter((x) => !want.has(x));
  const toAdd = [...want].filter((x) => !have.has(x));
  if (toRemove.length) {
    const { error } = await ctx.supabase.from("event_attendees").delete().eq("event_id", eventId!).in("profile_id", toRemove);
    if (error) return { error: dbError(error) };
  }
  if (toAdd.length) {
    const { error } = await ctx.supabase.from("event_attendees").insert(
      toAdd.map((pid) => ({ event_id: eventId, profile_id: pid, status: pid === ctx.userId ? "accepted" : "pending" })),
    );
    if (error) return { error: dbError(error) };
  }

  revalidatePath("/events");
  redirect(`/events/${eventId}?saved=1`);
}

export async function deleteEvent(_: ActionState, fd: FormData): Promise<ActionState> {
  const ctx = await staffCtx();
  if (!ctx) return { error: "Bạn không có quyền thực hiện thao tác này." };
  const { error, count } = await ctx.supabase.from("events").delete({ count: "exact" }).eq("id", String(fd.get("id")));
  if (error) return { error: dbError(error) };
  if (!count) return { error: "Bạn chỉ xóa được lịch do mình tạo." };
  revalidatePath("/events");
  if (fd.get("back")) redirect(String(fd.get("back")));
  return { ok: true, message: "Đã xóa lịch." };
}

/** Người được mời nhận / từ chối lời mời */
export async function respondInvite(_: ActionState, fd: FormData): Promise<ActionState> {
  const ctx = await staffCtx();
  if (!ctx) return { error: "Bạn không có quyền thực hiện thao tác này." };
  const status = String(fd.get("status"));
  if (!["accepted", "declined"].includes(status)) return { error: "Trạng thái không hợp lệ." };
  const note = String(fd.get("note") ?? "").trim().slice(0, 500) || null;
  const { error, count } = await ctx.supabase
    .from("event_attendees")
    .update({ status, note }, { count: "exact" })
    .eq("event_id", String(fd.get("event_id")))
    .eq("profile_id", ctx.userId);
  if (error) return { error: dbError(error) };
  if (!count) return { error: "Không tìm thấy lời mời." };
  revalidatePath("/events");
  return { ok: true, message: status === "accepted" ? "Đã nhận lời mời." : "Đã từ chối lời mời." };
}

/** Người tạo lịch nhắc lại một người (đưa lời mời về trạng thái chờ, gửi lại thông báo) */
export async function reinvite(_: ActionState, fd: FormData): Promise<ActionState> {
  const ctx = await staffCtx();
  if (!ctx) return { error: "Bạn không có quyền thực hiện thao tác này." };
  const { error, count } = await ctx.supabase
    .from("event_attendees")
    .update({ status: "pending" }, { count: "exact" })
    .eq("event_id", String(fd.get("event_id")))
    .eq("profile_id", String(fd.get("profile_id")));
  if (error) return { error: dbError(error) };
  if (!count) return { error: "Bạn chỉ mời lại được trong lịch do mình tạo." };
  revalidatePath("/events");
  return { ok: true, message: "Đã gửi lại lời mời." };
}
