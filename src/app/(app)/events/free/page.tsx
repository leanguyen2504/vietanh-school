import Link from "next/link";
import clsx from "clsx";
import { requireModule } from "@/lib/auth";
import { addDays, todayVN } from "@/lib/format";
import { Alert, Card, Field, PageHeader, btn } from "@/components/ui";
import { dayLabel, dowOf, freeGaps, hhmm, vnMinutes, vnAt } from "@/lib/calendar";
import { PeoplePicker } from "../people-picker";
import { loadPeople } from "../data";
import { CalendarTabs, pendingCount } from "../tabs";

const DURATIONS = [15, 30, 45, 60, 90, 120];
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
const toMin = (t: string) => +t.slice(0, 2) * 60 + +t.slice(3, 5);

export default async function FreeTimePage({ searchParams }: { searchParams: Promise<{ p?: string | string[]; d?: string; dur?: string; from?: string; to?: string; loc?: string }> }) {
  const sp = await searchParams;
  const ctx = await requireModule("events");
  const today = todayVN();
  const day = sp.d && /^\d{4}-\d{2}-\d{2}$/.test(sp.d) ? sp.d : today;
  const dur = DURATIONS.includes(Number(sp.dur)) ? Number(sp.dur) : 60;
  const from = sp.from && TIME.test(sp.from) ? sp.from : "07:00";
  const to = sp.to && TIME.test(sp.to) && sp.to > from ? sp.to : "17:00";
  const chosen = sp.p ? [...new Set(([] as string[]).concat(sp.p))].slice(0, 40) : [];

  // 6 ngày làm việc (bỏ Chủ nhật) bắt đầu từ ngày chọn
  const days: string[] = [];
  for (let d = day; days.length < 6; d = addDays(d, 1)) if (dowOf(d) !== 0) days.push(d);

  const [people, pending, busyRes, roomRes] = await Promise.all([
    loadPeople(ctx),
    pendingCount(ctx),
    chosen.length
      ? ctx.supabase.rpc("calendar_busy", { p_profiles: chosen, p_from: vnAt(days[0], "00:00"), p_to: vnAt(addDays(days[days.length - 1], 1), "00:00") })
      : Promise.resolve({ data: [] as any[], error: null }),
    sp.loc?.trim()
      ? ctx.supabase.rpc("calendar_location_busy", { p_location: sp.loc, p_from: vnAt(days[0], "00:00"), p_to: vnAt(addDays(days[days.length - 1], 1), "00:00") })
      : Promise.resolve({ data: [] as any[], error: null }),
  ]);
  const busy = (busyRes.data ?? []) as { profile_id: string; event_id: string; starts_at: string; ends_at: string; title: string }[];
  const roomBusy = ((roomRes.data ?? []) as any[]).map((r) => ({ ...r, profile_id: "__room" }));
  const all = [...busy, ...roomBusy];
  const nameOf = new Map(people.map((p) => [p.id, p.id === ctx.userId ? `${p.name} (bạn)` : p.name]));
  const rows = [...chosen.map((id) => ({ id, name: nameOf.get(id) ?? "?" })), ...(sp.loc?.trim() ? [{ id: "__room", name: `Phòng: ${sp.loc}` }] : [])];

  const winS = toMin(from), winE = toMin(to), span = winE - winS;
  const pct = (m: number) => `${(Math.min(Math.max(m - winS, 0), span) / span) * 100}%`;
  const dayBusy = (d: string) => all.filter((b) => b.starts_at < vnAt(addDays(d, 1), "00:00") && b.ends_at > vnAt(d, "00:00"));
  const minsIn = (iso: string, d: string) => (iso < vnAt(d, "00:00") ? 0 : iso >= vnAt(addDays(d, 1), "00:00") ? 1440 : vnMinutes(iso));
  const bookHref = (d: string, s: number) => {
    const p = new URLSearchParams();
    p.set("start", `${d}T${hhmm(s)}`);
    p.set("end", `${d}T${hhmm(s + dur)}`);
    if (sp.loc) p.set("loc", sp.loc);
    chosen.forEach((id) => p.append("p", id));
    return `/events/new?${p.toString()}`;
  };

  return (
    <>
      <PageHeader title="Tìm giờ trống" description="Chọn những người cần họp (và phòng nếu cần), hệ thống tìm khung giờ mọi người cùng trống rồi đặt lịch ngay." />
      <CalendarTabs current="free" pending={pending} />

      <Card className="mb-4">
        <form method="get" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
          <div className="sm:col-span-2 lg:col-span-6">
            <p className="mb-1 text-sm font-medium">Những người cần sắp lịch</p>
            <PeoplePicker people={people} name="p" defaultSelected={chosen.length ? chosen : [ctx.userId]} />
          </div>
          <Field label="Từ ngày"><input type="date" name="d" defaultValue={day} className="input" /></Field>
          <Field label="Thời lượng">
            <select name="dur" defaultValue={String(dur)} className="input">{DURATIONS.map((m) => <option key={m} value={m}>{m < 60 ? `${m} phút` : `${m / 60} giờ`.replace(".5 giờ", " giờ 30")}</option>)}</select>
          </Field>
          <Field label="Giờ làm từ"><input type="time" name="from" defaultValue={from} className="input" /></Field>
          <Field label="Đến"><input type="time" name="to" defaultValue={to} className="input" /></Field>
          <Field label="Phòng / địa điểm (nếu cần)"><input name="loc" defaultValue={sp.loc ?? ""} className="input" placeholder="VD: Phòng họp tầng 2" /></Field>
          <div className="flex items-end"><button className={btn("primary")}>Tìm giờ trống</button></div>
        </form>
      </Card>

      {busyRes.error && <Alert tone="danger">Không kiểm tra được lịch: {busyRes.error.message}</Alert>}

      {chosen.length > 0 && (
        <div className="space-y-4">
          <Card title={`Lịch bận ngày ${dayLabel(day)}`}>
            <div className="overflow-x-auto">
              <div className="min-w-[640px] space-y-1.5">
                <div className="relative ml-40 h-4 text-[10px] text-muted">
                  {Array.from({ length: Math.floor(span / 60) + 1 }, (_, i) => winS + i * 60).filter((m) => m <= winE).map((m) => (
                    <span key={m} className="absolute -translate-x-1/2" style={{ left: pct(m) }}>{hhmm(m).replace(/^0/, "")}</span>
                  ))}
                </div>
                {rows.map((r) => (
                  <div key={r.id} className="flex items-center gap-2">
                    <span className="w-40 shrink-0 truncate text-sm" title={r.name}>{r.name}</span>
                    <div className="relative h-7 flex-1 rounded bg-success/10">
                      {dayBusy(day).filter((b) => b.profile_id === r.id).map((b, i) => {
                        const s = minsIn(b.starts_at, day), e = minsIn(b.ends_at, day);
                        if (e <= winS || s >= winE) return null;
                        return (
                          <Link key={i} href={b.title === "Bận" ? "#" : `/events/${b.event_id}`} title={`${b.title} ${hhmm(s)}–${hhmm(e)}`}
                            className="absolute inset-y-0 truncate rounded bg-danger/80 px-1 text-[10px] leading-7 text-white"
                            style={{ left: pct(s), width: `calc(${pct(e)} - ${pct(s)})` }}>{b.title}</Link>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </div>
            <p className="mt-2 text-xs text-muted">Xanh: trống · Đỏ: bận. Lịch riêng tư của người khác chỉ hiện “Bận”.</p>
          </Card>

          <Card title={`Khung giờ mọi người cùng trống (ít nhất ${dur} phút)`}>
            <ul className="divide-y divide-line">
              {days.map((d) => {
                const gaps = freeGaps(d, dayBusy(d), from, to, dur);
                return (
                  <li key={d} className="grid gap-2 py-2.5 sm:grid-cols-[7rem_1fr]">
                    <p className={clsx("text-sm font-semibold", d === today && "text-brand-dark")}>{dayLabel(d)}</p>
                    {gaps.length ? (
                      <div className="flex flex-wrap gap-2">
                        {gaps.map((g) => {
                          const s = vnMinutes(new Date(g.s).toISOString()), e = vnMinutes(new Date(g.e).toISOString()) || 1440;
                          return (
                            <Link key={g.s} href={bookHref(d, s)} className="rounded-lg border border-success/40 bg-success/10 px-2.5 py-1 text-sm text-success hover:bg-success/20" title="Đặt lịch vào đầu khung giờ này">
                              {hhmm(s)}–{hhmm(e)} <span className="text-xs">· Đặt lịch</span>
                            </Link>
                          );
                        })}
                      </div>
                    ) : <p className="text-sm text-muted">{vnAt(d, to) < new Date().toISOString() ? "Đã qua giờ làm việc." : `Không có khung giờ chung đủ ${dur} phút.`}</p>}
                  </li>
                );
              })}
            </ul>
          </Card>
        </div>
      )}
    </>
  );
}
