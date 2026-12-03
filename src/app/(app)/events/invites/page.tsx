import Link from "next/link";
import { requireModule } from "@/lib/auth";
import { fmtDateTime, fmtTime } from "@/lib/format";
import { ActionForm, SubmitButton } from "@/components/forms";
import { Badge, Card, EmptyState, PageHeader } from "@/components/ui";
import { ATTENDEE_LABEL, endOf, kindOf, type AttendeeStatus } from "@/lib/calendar";
import { respondInvite } from "../actions";
import { CalendarTabs } from "../tabs";

export default async function InvitesPage() {
  const ctx = await requireModule("events");
  const since = new Date(Date.now() - 864e5).toISOString();
  const [{ data: mine }, { data: sent }] = await Promise.all([
    ctx.supabase.from("event_attendees")
      .select("status, note, events!inner(id, title, start_at, end_at, location, kind, created_by, creator:profiles!events_created_by_fkey(full_name, email))")
      .eq("profile_id", ctx.userId).gte("events.start_at", since).order("created_at", { ascending: false }),
    ctx.supabase.from("events")
      .select("id, title, start_at, end_at, kind, event_attendees(profile_id, status)")
      .eq("created_by", ctx.userId).gte("start_at", since).order("start_at").limit(30),
  ]);
  const list = ((mine ?? []) as any[]).filter((a) => a.events.created_by !== ctx.userId);
  const pending = list.filter((a) => a.status === "pending").sort((a, b) => a.events.start_at.localeCompare(b.events.start_at));
  const answered = list.filter((a) => a.status !== "pending").sort((a, b) => a.events.start_at.localeCompare(b.events.start_at));
  const mySent = ((sent ?? []) as any[]).filter((e) => (e.event_attendees ?? []).some((a: any) => a.profile_id !== ctx.userId));

  const Row = ({ a, respond }: { a: any; respond?: boolean }) => {
    const e = a.events;
    return (
      <li className="space-y-2 py-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className={`h-2.5 w-2.5 rounded-full ${kindOf(e.kind).dot}`} />
          <Link href={`/events/${e.id}`} className="font-medium hover:underline">{e.title}</Link>
          {!respond && <Badge tone={a.status === "accepted" ? "success" : "danger"}>{ATTENDEE_LABEL[a.status as AttendeeStatus]}</Badge>}
        </div>
        <p className="text-xs text-muted">{fmtDateTime(e.start_at)}–{fmtTime(endOf(e))}{e.location ? ` · ${e.location}` : ""} · Mời bởi {e.creator?.full_name || e.creator?.email || "—"}</p>
        {respond && (
          <ActionForm action={respondInvite} className="flex flex-wrap items-center gap-2">
            <input type="hidden" name="event_id" value={e.id} />
            <input name="note" placeholder="Lời nhắn (không bắt buộc)" className="input min-w-0 flex-1 py-1 text-sm" />
            <SubmitButton name="status" value="accepted">Tham gia</SubmitButton>
            <SubmitButton name="status" value="declined" variant="secondary">Từ chối</SubmitButton>
          </ActionForm>
        )}
      </li>
    );
  };

  return (
    <>
      <PageHeader title="Lời mời" description="Lời mời tham gia lịch của đồng nghiệp và các lịch bạn đã mời người khác." />
      <CalendarTabs current="invites" pending={pending.length} />
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="space-y-4">
          <Card title={`Chờ bạn trả lời (${pending.length})`}>
            {pending.length ? <ul className="divide-y divide-line">{pending.map((a) => <Row key={a.events.id} a={a} respond />)}</ul>
              : <EmptyState title="Không có lời mời nào đang chờ" />}
          </Card>
          {answered.length > 0 && (
            <Card title="Đã trả lời">
              <ul className="divide-y divide-line">{answered.map((a) => <Row key={a.events.id} a={a} />)}</ul>
            </Card>
          )}
        </div>
        <Card title="Lịch bạn đã mời người khác">
          {mySent.length ? (
            <ul className="divide-y divide-line">
              {mySent.map((e) => {
                const others = (e.event_attendees as any[]).filter((a) => a.profile_id !== ctx.userId);
                const n = (s: string) => others.filter((a) => a.status === s).length;
                return (
                  <li key={e.id} className="py-3">
                    <Link href={`/events/${e.id}`} className="font-medium hover:underline">{e.title}</Link>
                    <p className="text-xs text-muted">{fmtDateTime(e.start_at)}–{fmtTime(endOf(e))}</p>
                    <div className="mt-1 flex flex-wrap gap-1.5">
                      <Badge tone="success">{n("accepted")} tham gia</Badge>
                      {n("pending") > 0 && <Badge tone="warning">{n("pending")} chờ trả lời</Badge>}
                      {n("declined") > 0 && <Badge tone="danger">{n("declined")} từ chối</Badge>}
                    </div>
                  </li>
                );
              })}
            </ul>
          ) : <EmptyState title="Bạn chưa mời ai" description="Khi đăng ký lịch, chọn đồng nghiệp ở mục “Mời đồng nghiệp tham gia”." />}
        </Card>
      </div>
    </>
  );
}
