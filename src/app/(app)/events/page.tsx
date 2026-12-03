import Link from "next/link";
import clsx from "clsx";
import { Lock, MapPin, TriangleAlert } from "lucide-react";
import { requireModule } from "@/lib/auth";
import { addDays, fmtTime, mondayOf, todayVN } from "@/lib/format";
import { Alert, Card, PageHeader, btn } from "@/components/ui";
import { endOf, kindOf, KINDS, layoutDay, overlaps, vnDay, vnMinutes, dayLabel, DOW_SHORT, dowOf } from "@/lib/calendar";
import { CalendarTabs, pendingCount } from "./tabs";

type View = "day" | "week" | "month" | "list";
const VIEWS: { key: View; label: string }[] = [
  { key: "day", label: "Ngày" }, { key: "week", label: "Tuần" }, { key: "month", label: "Tháng" }, { key: "list", label: "Danh sách" },
];
const START_H = 6;
const END_H = 20;
const HOUR_PX = 48;

export default async function EventsPage({ searchParams }: { searchParams: Promise<{ view?: string; d?: string; scope?: string; hide?: string }> }) {
  const sp = await searchParams;
  const ctx = await requireModule("events");
  const view: View = VIEWS.some((v) => v.key === sp.view) ? (sp.view as View) : "week";
  const base = sp.d && /^\d{4}-\d{2}-\d{2}$/.test(sp.d) ? sp.d : todayVN();
  const today = todayVN();
  const scope = sp.scope === "mine" ? "mine" : "all";
  const hidden = new Set((sp.hide ?? "").split(",").filter(Boolean));

  // ---- Khoảng ngày theo kiểu xem ----
  let start: string, days: number, prev: string, next: string, title: string;
  if (view === "day") {
    start = base; days = 1; prev = addDays(base, -1); next = addDays(base, 1);
    title = `${dayLabel(base)}/${base.slice(0, 4)}`;
  } else if (view === "week") {
    start = mondayOf(base); days = 7; prev = addDays(start, -7); next = addDays(start, 7);
    const e = addDays(start, 6);
    title = `Tuần ${start.slice(8, 10)}/${start.slice(5, 7)} – ${e.slice(8, 10)}/${e.slice(5, 7)}/${e.slice(0, 4)}`;
  } else if (view === "month") {
    const first = base.slice(0, 8) + "01";
    start = mondayOf(first);
    const nextMonth = new Date(Date.UTC(+base.slice(0, 4), +base.slice(5, 7), 1)).toISOString().slice(0, 10);
    days = Math.ceil(((new Date(addDays(nextMonth, -1)).getTime() - new Date(start).getTime()) / 864e5 + 1) / 7) * 7;
    prev = new Date(Date.UTC(+base.slice(0, 4), +base.slice(5, 7) - 2, 1)).toISOString().slice(0, 10);
    next = nextMonth;
    title = `Tháng ${base.slice(5, 7)}/${base.slice(0, 4)}`;
  } else {
    start = base; days = 30; prev = addDays(base, -30); next = addDays(base, 30);
    title = `30 ngày từ ${base.slice(8, 10)}/${base.slice(5, 7)}/${base.slice(0, 4)}`;
  }
  const end = addDays(start, days);

  const [{ data: events, error }, pending] = await Promise.all([
    ctx.supabase.from("events")
      .select("id, title, start_at, end_at, location, kind, visibility, created_by, owner_staff_id, staff:owner_staff_id(full_name), event_attendees(profile_id, status)")
      .gte("start_at", new Date(addDays(start, -1) + "T00:00:00+07:00").toISOString())
      .lt("start_at", new Date(end + "T00:00:00+07:00").toISOString())
      .order("start_at"),
    pendingCount(ctx),
  ]);

  const myStatus = (e: any) => (e.event_attendees ?? []).find((a: any) => a.profile_id === ctx.userId)?.status as string | undefined;
  const isMine = (e: any) => e.created_by === ctx.userId || (ctx.staffId && e.owner_staff_id === ctx.staffId) || (myStatus(e) && myStatus(e) !== "declined");

  const all = ((events ?? []) as any[]).filter((e) => vnDay(endOf(e)) >= start || vnDay(e.start_at) >= start);
  const shown = all.filter((e) => !hidden.has(e.kind) && (scope === "all" || isMine(e)));

  // Lịch của tôi bị trùng giờ với nhau → đánh dấu ⚠
  const mine = all.filter(isMine).map((e) => ({ id: e.id, s: new Date(e.start_at).getTime(), e: new Date(endOf(e)).getTime() }));
  const clash = new Set<string>();
  mine.forEach((a, i) => mine.slice(i + 1).forEach((b) => { if (overlaps(a, b)) { clash.add(a.id); clash.add(b.id); } }));

  const byDay = new Map<string, any[]>();
  shown.forEach((e) => { const k = vnDay(e.start_at); byDay.set(k, [...(byDay.get(k) ?? []), e]); });
  const dates = Array.from({ length: days }, (_, i) => addDays(start, i));
  const month = base.slice(0, 7);

  const q = (o: Record<string, string | undefined>) => {
    const p = new URLSearchParams();
    const merged = { view, d: base, scope: scope === "mine" ? "mine" : undefined, hide: [...hidden].join(",") || undefined, ...o };
    Object.entries(merged).forEach(([k, v]) => { if (v) p.set(k, v); });
    return `?${p.toString()}`;
  };
  const toggleKind = (k: string) => {
    const h = new Set(hidden);
    if (h.has(k)) h.delete(k); else h.add(k);
    return q({ hide: [...h].join(",") || "" });
  };

  const Chip = ({ e, compact }: { e: any; compact?: boolean }) => {
    const k = kindOf(e.kind);
    const st = myStatus(e);
    return (
      <Link href={`/events/${e.id}`} title={e.title}
        className={clsx("block truncate rounded px-1 text-[11px]", k.chip, st === "pending" && "outline outline-1 outline-dashed outline-current", st === "declined" && "line-through opacity-60")}>
        {clash.has(e.id) && "⚠ "}{!compact && fmtTime(e.start_at) + " "}{e.title}
      </Link>
    );
  };

  const TimeGrid = ({ cols }: { cols: string[] }) => (
    <div className="overflow-x-auto rounded-xl border border-line bg-surface">
      <div className={clsx("grid", cols.length > 1 && "min-w-[760px]")} style={{ gridTemplateColumns: `3rem repeat(${cols.length}, minmax(0, 1fr))` }}>
        <div className="border-b border-line" />
        {cols.map((d) => (
          <Link key={d} href={q({ view: "day", d })} className={clsx("border-b border-l border-line p-2 text-center text-sm font-semibold hover:bg-page", d === today && "text-brand-dark")}>
            <span className={clsx(d === today && "rounded-full bg-brand px-2 text-white")}>{DOW_SHORT[dowOf(d)]} {d.slice(8, 10)}/{d.slice(5, 7)}</span>
          </Link>
        ))}
        <div className="relative" style={{ height: (END_H - START_H) * HOUR_PX }}>
          {Array.from({ length: END_H - START_H }, (_, i) => (
            <span key={i} className="absolute right-1 -translate-y-1/2 text-[10px] text-muted" style={{ top: i * HOUR_PX }}>{i ? `${START_H + i}:00` : ""}</span>
          ))}
        </div>
        {cols.map((d) => (
          <div key={d} className={clsx("relative border-l border-line", d === today && "bg-brand-soft/20")} style={{ height: (END_H - START_H) * HOUR_PX }}>
            {Array.from({ length: END_H - START_H }, (_, i) => <div key={i} className="absolute inset-x-0 border-t border-line/60" style={{ top: i * HOUR_PX }} />)}
            <Link href={`/events/new?d=${d}`} className="absolute inset-0" aria-label={`Đăng ký lịch ngày ${d}`} />
            {layoutDay(byDay.get(d) ?? []).map(({ it: e, lane, lanes }) => {
              const k = kindOf(e.kind);
              const s = Math.max(vnMinutes(e.start_at), START_H * 60);
              const endDay = vnDay(endOf(e));
              const en = Math.min(endDay > d ? END_H * 60 : vnMinutes(endOf(e)), END_H * 60);
              const top = ((s - START_H * 60) / 60) * HOUR_PX;
              const h = Math.max(22, ((en - s) / 60) * HOUR_PX - 2);
              const st = myStatus(e);
              return (
                <Link key={e.id} href={`/events/${e.id}`} title={e.title}
                  className={clsx("absolute z-10 overflow-hidden rounded-md border-l-4 px-1.5 py-0.5 text-[11px] leading-tight shadow-sm hover:z-20 hover:shadow", k.block,
                    st === "pending" && "border-dashed", st === "declined" && "opacity-50 line-through")}
                  style={{ top, height: h, left: `calc(${(lane / lanes) * 100}% + 2px)`, width: `calc(${100 / lanes}% - 4px)` }}>
                  <p className="font-semibold">
                    {clash.has(e.id) && <TriangleAlert className="mr-0.5 inline h-3 w-3 text-danger" aria-label="Trùng lịch" />}
                    {e.visibility === "private" && <Lock className="mr-0.5 inline h-3 w-3" aria-label="Riêng tư" />}
                    {fmtTime(e.start_at)}–{fmtTime(endOf(e))}
                  </p>
                  <p className="font-medium">{e.title}</p>
                  {e.location && h > 50 && <p className="flex items-center gap-0.5 opacity-80"><MapPin className="h-3 w-3" />{e.location}</p>}
                </Link>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );

  return (
    <>
      <PageHeader title="Lịch công tác" description="Mọi cán bộ đăng ký lịch, mời đồng nghiệp tham gia, kiểm tra trùng lịch và tìm giờ trống chung. Giờ Việt Nam." />
      <CalendarTabs current="cal" pending={pending} />
      {pending > 0 && (
        <div className="mb-3"><Alert tone="warning">Bạn có {pending} lời mời chưa trả lời. <Link className="link" href="/events/invites">Xem lời mời</Link></Alert></div>
      )}

      <div className="mb-3 flex flex-wrap items-center gap-2">
        <Link className={btn("secondary")} href={q({ d: prev })} aria-label="Trước">‹</Link>
        <Link className={btn("secondary")} href={q({ d: today })}>Hôm nay</Link>
        <Link className={btn("secondary")} href={q({ d: next })} aria-label="Sau">›</Link>
        <h2 className="ml-2 font-semibold">{title}</h2>
        <div className="ml-auto flex rounded-lg border border-line bg-white p-0.5 text-sm">
          {VIEWS.map((v) => (
            <Link key={v.key} href={q({ view: v.key })} className={clsx("rounded-md px-3 py-1", view === v.key ? "bg-brand text-white" : "text-muted")}>{v.label}</Link>
          ))}
        </div>
      </div>

      <div className="mb-4 flex flex-wrap items-center gap-2 text-sm">
        <div className="flex rounded-lg border border-line bg-white p-0.5">
          <Link href={q({ scope: undefined })} className={clsx("rounded-md px-3 py-1", scope === "all" ? "bg-ink text-white" : "text-muted")}>Toàn trường</Link>
          <Link href={q({ scope: "mine" })} className={clsx("rounded-md px-3 py-1", scope === "mine" ? "bg-ink text-white" : "text-muted")}>Lịch của tôi</Link>
        </div>
        {KINDS.map((k) => (
          <Link key={k.key} href={toggleKind(k.key)} aria-pressed={!hidden.has(k.key)}
            className={clsx("inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs", hidden.has(k.key) ? "border-line text-muted line-through" : "border-line bg-white text-ink")}>
            <span className={clsx("h-2.5 w-2.5 rounded-full", k.dot, hidden.has(k.key) && "opacity-30")} />{k.label}
          </Link>
        ))}
        {clash.size > 0 && <span className="inline-flex items-center gap-1 text-xs text-danger"><TriangleAlert className="h-3.5 w-3.5" />Bạn có {clash.size} lịch trùng giờ</span>}
      </div>

      {error && <Alert tone="danger">Không tải được lịch: {error.message}</Alert>}

      {view === "week" && <TimeGrid cols={dates} />}
      {view === "day" && <TimeGrid cols={[base]} />}

      {view === "month" && (
        <div className="overflow-x-auto">
          <div className="grid min-w-[700px] grid-cols-7 gap-px overflow-hidden rounded-xl border border-line bg-line">
            {["T2", "T3", "T4", "T5", "T6", "T7", "CN"].map((d) => <div key={d} className="bg-page p-2 text-center text-xs font-semibold text-muted">{d}</div>)}
            {dates.map((d) => {
              const list = byDay.get(d) ?? [];
              return (
                <div key={d} className={clsx("min-h-24 space-y-0.5 bg-surface p-1.5", d.slice(0, 7) !== month && "bg-page/60 text-muted")}>
                  <Link href={q({ view: "day", d })} className={clsx("text-xs font-semibold hover:underline", d === today && "inline-block rounded-full bg-brand px-1.5 text-white")}>{+d.slice(8, 10)}</Link>
                  {list.slice(0, 3).map((e) => <Chip key={e.id} e={e} />)}
                  {list.length > 3 && <Link href={q({ view: "day", d })} className="block text-[11px] text-muted hover:underline">+{list.length - 3} lịch khác</Link>}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {view === "list" && (
        <Card>
          {dates.filter((d) => byDay.has(d)).length === 0 ? (
            <p className="py-6 text-center text-sm text-muted">Không có lịch nào trong 30 ngày này.</p>
          ) : (
            <ul className="divide-y divide-line">
              {dates.filter((d) => byDay.has(d)).map((d) => (
                <li key={d} className="grid gap-2 py-3 sm:grid-cols-[8rem_1fr]">
                  <p className={clsx("text-sm font-semibold", d === today && "text-brand-dark")}>{dayLabel(d)}/{d.slice(0, 4)}</p>
                  <ul className="space-y-1.5">
                    {byDay.get(d)!.map((e) => {
                      const k = kindOf(e.kind);
                      const st = myStatus(e);
                      return (
                        <li key={e.id}>
                          <Link href={`/events/${e.id}`} className="flex flex-wrap items-center gap-x-2 gap-y-0.5 rounded-md px-2 py-1 text-sm hover:bg-page">
                            <span className={clsx("h-2.5 w-2.5 rounded-full", k.dot)} />
                            <span className="w-24 text-muted">{fmtTime(e.start_at)}–{fmtTime(endOf(e))}</span>
                            <span className={clsx("font-medium", st === "declined" && "line-through")}>{e.title}</span>
                            {e.visibility === "private" && <Lock className="h-3 w-3 text-muted" />}
                            {clash.has(e.id) && <span className="text-xs text-danger">⚠ trùng lịch</span>}
                            {st === "pending" && <span className="text-xs text-warning">Chờ bạn trả lời</span>}
                            {e.location && <span className="text-xs text-muted">· {e.location}</span>}
                            {e.staff?.full_name && <span className="text-xs text-muted">· Chủ trì: {e.staff.full_name}</span>}
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                </li>
              ))}
            </ul>
          )}
        </Card>
      )}

      <p className="mt-3 text-xs text-muted">
        Bấm vào ô trống trong lịch tuần/ngày để đăng ký lịch vào ngày đó. Viền nét đứt: lời mời chờ bạn trả lời. ⚠: lịch của bạn bị trùng giờ.
      </p>
    </>
  );
}
