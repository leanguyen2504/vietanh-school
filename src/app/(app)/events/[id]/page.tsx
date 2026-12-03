import Link from "next/link";
import { notFound } from "next/navigation";
import { CalendarDays, Lock, MapPin, User, Users, FileText, TriangleAlert } from "lucide-react";
import { requireModule } from "@/lib/auth";
import { can } from "@/lib/roles";
import { fmtDateTime, fmtTime, toVNLocalInput } from "@/lib/format";
import { ActionButton, ActionForm, SubmitButton } from "@/components/forms";
import { Alert, Badge, Card, PageHeader, btn } from "@/components/ui";
import { ATTENDEE_LABEL, endOf, kindOf, LEADERSHIP_ROLES, vnDay, type AttendeeStatus } from "@/lib/calendar";
import { deleteEvent, reinvite, respondInvite } from "../actions";
import { EventForm } from "../event-form";
import { loadPeople } from "../data";
import { CalendarTabs, pendingCount } from "../tabs";

const TONE: Record<AttendeeStatus, "warning" | "success" | "danger"> = { pending: "warning", accepted: "success", declined: "danger" };

export default async function EventDetailPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ saved?: string; edit?: string }> }) {
  const { id } = await params;
  const sp = await searchParams;
  const ctx = await requireModule("events");
  const { data: e } = await ctx.supabase
    .from("events")
    .select("*, staff:owner_staff_id(full_name), creator:profiles!events_created_by_fkey(full_name, email), event_attendees(profile_id, status, note, responded_at, profile:profiles!event_attendees_profile_id_fkey(full_name, email))")
    .eq("id", id)
    .maybeSingle();
  if (!e) notFound();

  const ev = e as any;
  const attendees = ((ev.event_attendees ?? []) as any[]).sort((a, b) => (a.profile?.full_name ?? "").localeCompare(b.profile?.full_name ?? "", "vi"));
  const me = attendees.find((a) => a.profile_id === ctx.userId);
  const canEdit = ev.created_by === ctx.userId || can(ctx.role, ["admin", "principal"]);
  const k = kindOf(ev.kind);
  const end = endOf(ev);

  // Kiểm tra trùng lịch của từng người tham gia (trừ chính lịch này)
  const active = attendees.filter((a) => a.status !== "declined").map((a) => a.profile_id);
  const [{ data: busy }, { data: room }, pending] = await Promise.all([
    active.length ? ctx.supabase.rpc("calendar_busy", { p_profiles: active, p_from: ev.start_at, p_to: end }) : Promise.resolve({ data: [] as any[] }),
    ev.location ? ctx.supabase.rpc("calendar_location_busy", { p_location: ev.location, p_from: ev.start_at, p_to: end }) : Promise.resolve({ data: [] as any[] }),
    pendingCount(ctx),
  ]);
  const clashBy = new Map<string, any[]>();
  ((busy ?? []) as any[]).filter((b) => b.event_id !== ev.id).forEach((b) => clashBy.set(b.profile_id, [...(clashBy.get(b.profile_id) ?? []), b]));
  const roomClash = ((room ?? []) as any[]).filter((b) => b.event_id !== ev.id);
  const counts = { accepted: 0, pending: 0, declined: 0 } as Record<AttendeeStatus, number>;
  attendees.forEach((a) => counts[a.status as AttendeeStatus]++);

  let editor: React.ReactNode = null;
  if (canEdit) {
    const [people, { data: staff }, { data: docs }] = await Promise.all([
      loadPeople(ctx),
      ctx.supabase.from("staff").select("id, full_name").eq("status", "working").order("full_name"),
      ctx.supabase.from("documents").select("id, title").order("created_at", { ascending: false }).limit(50),
    ]);
    editor = (
      <EventForm meId={ctx.userId} people={people} staff={(staff ?? []) as any[]} docs={(docs ?? []) as any[]}
        canLeadership={can(ctx.role, [...LEADERSHIP_ROLES])}
        defaults={{
          id: ev.id, title: ev.title, kind: ev.kind, visibility: ev.visibility,
          start: toVNLocalInput(ev.start_at), end: toVNLocalInput(end),
          location: ev.location, owner_staff_id: ev.owner_staff_id, participants: ev.participants,
          document_id: ev.document_id, description: ev.description,
          attendees: attendees.filter((a) => a.profile_id !== ctx.userId).map((a) => a.profile_id),
          join: !!me,
        }} />
    );
  }

  return (
    <>
      <PageHeader title={ev.title} description={`${k.label}${ev.visibility === "private" ? " · Riêng tư" : ""}`}
        actions={<Link className={btn("secondary")} href={`/events?view=week&d=${vnDay(ev.start_at)}`}><CalendarDays className="h-4 w-4" />Xem trên lịch</Link>} />
      <CalendarTabs current="none" pending={pending} />
      {sp.saved && <div className="mb-3"><Alert tone="success">Đã lưu lịch. Người được mời đã nhận thông báo.</Alert></div>}

      <div className="grid gap-4 lg:grid-cols-[1fr_380px]">
        <div className="space-y-4">
          <Card>
            <ul className="space-y-2 text-sm">
              <li className="flex items-center gap-2"><span className={`h-3 w-3 rounded-full ${k.dot}`} /><b>{fmtDateTime(ev.start_at)} – {vnDay(end) === vnDay(ev.start_at) ? fmtTime(end) : fmtDateTime(end)}</b></li>
              {ev.location && <li className="flex items-center gap-2"><MapPin className="h-4 w-4 text-muted" />{ev.location}</li>}
              {ev.staff?.full_name && <li className="flex items-center gap-2"><User className="h-4 w-4 text-muted" />Chủ trì: {ev.staff.full_name}</li>}
              {ev.participants && <li className="flex items-center gap-2"><Users className="h-4 w-4 text-muted" />Thành phần: {ev.participants}</li>}
              {ev.document_id && <li className="flex items-center gap-2"><FileText className="h-4 w-4 text-muted" /><a className="link" href={`/api/files/document/${ev.document_id}`}>Tài liệu liên quan</a></li>}
              {ev.visibility === "private" && <li className="flex items-center gap-2 text-muted"><Lock className="h-4 w-4" />Chỉ người được mời xem được nội dung; người khác chỉ thấy “Bận”.</li>}
              {ev.description && <li className="whitespace-pre-wrap rounded-lg bg-page p-2">{ev.description}</li>}
              <li className="text-xs text-muted">Người tạo: {ev.creator?.full_name || ev.creator?.email || "—"}</li>
            </ul>
            {roomClash.length > 0 && (
              <div className="mt-3"><Alert tone="warning">Địa điểm này đang có lịch khác cùng giờ: {roomClash.map((b) => `${b.title} (${fmtTime(b.starts_at)}–${fmtTime(b.ends_at)})`).join("; ")}</Alert></div>
            )}
          </Card>

          {me && (
            <Card title="Trả lời lời mời">
              <p className="mb-2 text-sm">Trạng thái của bạn: <Badge tone={TONE[me.status as AttendeeStatus]}>{ATTENDEE_LABEL[me.status as AttendeeStatus]}</Badge></p>
              {clashBy.get(ctx.userId) && (
                <p className="mb-2 flex items-center gap-1 text-sm text-danger"><TriangleAlert className="h-4 w-4" />Bạn đang có lịch khác cùng giờ: {clashBy.get(ctx.userId)!.map((b) => b.title).join(", ")}</p>
              )}
              <ActionForm action={respondInvite} className="flex flex-wrap items-center gap-2">
                <input type="hidden" name="event_id" value={ev.id} />
                <input name="note" defaultValue={me.note ?? ""} placeholder="Lời nhắn (không bắt buộc), VD: xin đến muộn 15 phút" className="input min-w-0 flex-1" />
                <SubmitButton name="status" value="accepted">Tham gia</SubmitButton>
                <SubmitButton name="status" value="declined" variant="secondary">Từ chối</SubmitButton>
              </ActionForm>
            </Card>
          )}

          {canEdit && (
            <Card title="Sửa lịch" actions={<ActionButton action={deleteEvent} fields={{ id: ev.id, back: `/events?d=${vnDay(ev.start_at)}` }} variant="danger" confirm="Xóa lịch này? Người tham gia sẽ được báo lịch bị hủy.">Xóa lịch</ActionButton>}>
              <details open={!!sp.edit}>
                <summary className="cursor-pointer text-sm text-brand">Mở biểu mẫu sửa (đổi giờ, địa điểm, mời thêm người…)</summary>
                <div className="mt-3">{editor}</div>
              </details>
            </Card>
          )}
        </div>

        <Card title={`Người tham gia (${attendees.length})`}>
          <p className="mb-3 text-xs text-muted">{counts.accepted} tham gia · {counts.pending} chờ trả lời · {counts.declined} từ chối</p>
          {attendees.length === 0 ? <p className="text-sm text-muted">Chưa mời ai.</p> : (
            <ul className="divide-y divide-line">
              {attendees.map((a) => {
                const c = clashBy.get(a.profile_id);
                return (
                  <li key={a.profile_id} className="py-2 text-sm">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-medium">{a.profile?.full_name || a.profile?.email}{a.profile_id === ctx.userId && " (bạn)"}</span>
                      <Badge tone={TONE[a.status as AttendeeStatus]}>{ATTENDEE_LABEL[a.status as AttendeeStatus]}</Badge>
                    </div>
                    {a.note && <p className="text-xs text-muted">“{a.note}”</p>}
                    {c && <p className="text-xs text-danger">⚠ Trùng: {c.map((b) => `${b.title} (${fmtTime(b.starts_at)}–${fmtTime(b.ends_at)})`).join("; ")}</p>}
                    {canEdit && a.status === "declined" && a.profile_id !== ctx.userId && (
                      <ActionButton action={reinvite} fields={{ event_id: ev.id, profile_id: a.profile_id }} variant="ghost">Mời lại</ActionButton>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
          {active.length > 1 && (
            <Link className="link mt-3 block text-sm" href={`/events/free?${new URLSearchParams([...active.map((p) => ["p", p]), ["d", vnDay(ev.start_at)]]).toString()}`}>
              Tìm giờ khác mà mọi người cùng trống →
            </Link>
          )}
        </Card>
      </div>
    </>
  );
}
