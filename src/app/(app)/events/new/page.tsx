import { requireModule } from "@/lib/auth";
import { can } from "@/lib/roles";
import { todayVN } from "@/lib/format";
import { Card, PageHeader } from "@/components/ui";
import { LEADERSHIP_ROLES } from "@/lib/calendar";
import { EventForm } from "../event-form";
import { loadPeople } from "../data";
import { CalendarTabs, pendingCount } from "../tabs";

const LOCAL = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/;

export default async function NewEventPage({ searchParams }: { searchParams: Promise<{ d?: string; start?: string; end?: string; p?: string | string[]; loc?: string }> }) {
  const sp = await searchParams;
  const ctx = await requireModule("events");
  const day = sp.d && /^\d{4}-\d{2}-\d{2}$/.test(sp.d) ? sp.d : todayVN();
  const [people, { data: staff }, { data: docs }, pending] = await Promise.all([
    loadPeople(ctx),
    ctx.supabase.from("staff").select("id, full_name").eq("status", "working").order("full_name"),
    ctx.supabase.from("documents").select("id, title").order("created_at", { ascending: false }).limit(50),
    pendingCount(ctx),
  ]);
  const invite = ([] as string[]).concat(sp.p ?? []).filter((x) => x !== ctx.userId);
  return (
    <>
      <PageHeader title="Đăng ký lịch" description="Điền thông tin, mời đồng nghiệp và bấm “Kiểm tra trùng lịch” trước khi lưu." />
      <CalendarTabs current="none" pending={pending} />
      <Card>
        <EventForm
          meId={ctx.userId}
          people={people}
          staff={(staff ?? []) as any[]}
          docs={(docs ?? []) as any[]}
          canLeadership={can(ctx.role, [...LEADERSHIP_ROLES])}
          defaults={{
            start: sp.start && LOCAL.test(sp.start) ? sp.start : `${day}T08:00`,
            end: sp.end && LOCAL.test(sp.end) ? sp.end : `${day}T09:00`,
            location: sp.loc ?? "",
            attendees: invite,
            kind: invite.length ? "meeting" : "work",
            join: true,
          }}
        />
      </Card>
    </>
  );
}
