import Link from "next/link";
import clsx from "clsx";
import { CalendarClock, CheckCircle2, Inbox, Target, Users } from "lucide-react";
import { requireAdmissions } from "@/lib/auth";
import { fmtDate, todayVN } from "@/lib/format";
import {
  admissionSettings, admissionsPerms, fmtCount, gradeOptions, OPEN_STAGES, referralLink, SOURCES, STAGE_LABEL, STAGE_TONE, STAGES,
} from "@/lib/admissions";
import { Alert, Badge, ButtonLink, Card, EmptyState, PageHeader, StatCard, TableWrap } from "@/components/ui";
import { HBarList } from "@/components/charts";
import { CopyButton } from "@/components/copy-button";
import { AdmissionsTabs } from "./tabs";

const STAGE_DOT: Record<string, string> = {
  new: "bg-brand", consulting: "bg-info", visit: "bg-warning", reserved: "bg-warning", enrolled: "bg-success", lost: "bg-muted",
};

export default async function AdmissionsOverview({ searchParams }: { searchParams: Promise<{ denied?: string }> }) {
  const sp = await searchParams;
  const ctx = await requireAdmissions();
  const perms = admissionsPerms(ctx);
  const yearId = ctx.year?.id ?? null;
  const today = todayVN();
  const set = await admissionSettings(ctx);

  const [summaryRes, targetsRes, grades, staffRes, boardRes] = await Promise.all([
    perms.stats ? ctx.supabase.rpc("admission_summary", { p_year: yearId }) : Promise.resolve({ data: null } as any),
    yearId ? ctx.supabase.from("admission_targets").select("grade_id, target").eq("academic_year_id", yearId) : Promise.resolve({ data: [] } as any),
    gradeOptions(ctx),
    ctx.staffId ? ctx.supabase.from("staff").select("referral_code").eq("id", ctx.staffId).maybeSingle() : Promise.resolve({ data: null } as any),
    ctx.staffId ? ctx.supabase.rpc("admission_leaderboard", { p_year: yearId }) : Promise.resolve({ data: [] } as any),
  ]);
  const summary = (summaryRes.data ?? []) as { grade_id: string | null; source: string; stage: string; n: number }[];
  const byStage: Record<string, number> = {};
  const bySource: Record<string, number> = {};
  const enrolledByGrade: Record<string, number> = {};
  for (const r of summary) {
    byStage[r.stage] = (byStage[r.stage] ?? 0) + Number(r.n);
    bySource[r.source] = (bySource[r.source] ?? 0) + Number(r.n);
    if (r.stage === "enrolled" && r.grade_id) enrolledByGrade[r.grade_id] = (enrolledByGrade[r.grade_id] ?? 0) + Number(r.n);
  }
  const total = summary.reduce((s, r) => s + Number(r.n), 0);
  const open = OPEN_STAGES.reduce((s, k) => s + (byStage[k] ?? 0), 0);
  const targets: Record<string, number> = Object.fromEntries(((targetsRes.data ?? []) as any[]).map((t) => [t.grade_id, Number(t.target)]));
  const targetTotal = Object.values(targets).reduce((s, n) => s + n, 0);
  const mine = ((boardRes.data ?? []) as any[]).find((r) => r.staff_id === ctx.staffId);
  const code = (staffRes.data as any)?.referral_code as string | undefined;

  // Hồ sơ cần chăm sóc: đến hẹn, hoặc quá N ngày chưa liên hệ
  let followups: any[] = [];
  if (perms.leads) {
    const stale = new Date(Date.now() - set.followupDays * 86400000).toISOString();
    let q = ctx.supabase
      .from("admission_leads")
      .select("id, student_name, parent_name, parent_phone, stage, next_follow_up, last_contact_at, created_at, owner:owner_id(full_name)")
      .in("stage", OPEN_STAGES)
      .or(`next_follow_up.lte.${today},and(next_follow_up.is.null,last_contact_at.is.null,created_at.lt.${stale}),and(next_follow_up.is.null,last_contact_at.lt.${stale}),and(owner_id.is.null,stage.eq.new)`)
      .order("next_follow_up", { ascending: true, nullsFirst: true })
      .limit(15);
    if (!perms.manage) q = q.or(`owner_id.eq.${ctx.userId},created_by.eq.${ctx.userId}`);
    followups = (await q).data ?? [];
  }

  return (
    <>
      <PageHeader
        title="Tuyển sinh"
        description="Ghi nhận hồ sơ đăng ký, theo dõi tư vấn – chăm sóc và ghi công người tuyển sinh. Bài quảng bá vẫn đăng trên website chính của trường."
        actions={perms.leads ? <ButtonLink href="/admissions/leads/new">+ Thêm hồ sơ</ButtonLink> : undefined}
      />
      <AdmissionsTabs ctx={ctx} active="overview" />
      {sp.denied && <div className="mb-4"><Alert tone="warning">Bạn không có quyền xem trang đó.</Alert></div>}

      <Card title="Link đăng ký tuyển sinh" className="mb-4" actions={<a href={referralLink(null)} target="_blank" rel="noreferrer" className="link text-sm">Xem form</a>}>
        <p className="mb-3 text-sm text-muted">
          Link chung của nhà trường để gắn lên website, fanpage, tờ rơi. Phụ huynh điền form thì hồ sơ vào thẳng mục này và đội tuyển sinh nhận thông báo.
        </p>
        <ul className="space-y-2">
          {[
            { label: "Gắn lên website trường", url: `${referralLink(null)}?src=website` },
            { label: "Đăng lên fanpage / mạng xã hội", url: `${referralLink(null)}?src=facebook` },
            { label: "Dùng ở hội thảo, sự kiện tuyển sinh", url: `${referralLink(null)}?src=event` },
          ].map((r) => (
            <li key={r.url} className="flex flex-wrap items-center gap-2">
              <span className="w-full text-sm text-ink sm:w-56">{r.label}</span>
              <code className="min-w-0 break-all rounded-lg border border-line bg-page px-3 py-2 text-sm">{r.url}</code>
              <CopyButton text={r.url} label="Sao chép" />
            </li>
          ))}
        </ul>
      </Card>

      {code && (
        <Card title="Link giới thiệu của bạn" className="mb-4">
          <p className="mb-3 text-sm text-muted">
            Gửi link này cho phụ huynh qua Zalo, Facebook (cán bộ ngoài đội tuyển sinh lấy link của mình ở trang Tài khoản). Phụ huynh đăng ký qua link thì hồ sơ tự ghi tên bạn là người giới thiệu.
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <code className="rounded-lg border border-line bg-page px-3 py-2 text-sm">{referralLink(code)}</code>
            <CopyButton text={referralLink(code)} label="Sao chép link" />
          </div>
          {mine && (
            <p className="mt-3 text-sm text-ink">
              Năm học này: <b>{mine.leads_total}</b> hồ sơ bạn giới thiệu / phụ trách, <b>{fmtCount(mine.credit)}</b> học sinh nhập học được ghi công
              {Number(mine.confirmed) < Number(mine.credit) && <span className="text-muted"> ({fmtCount(mine.confirmed)} đã được BGH xác nhận)</span>}.
            </p>
          )}
        </Card>
      )}

      {perms.stats && (
        <>
          <div className="mb-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard label="Tổng hồ sơ" value={total} hint={ctx.year ? `Năm học ${ctx.year.name}` : undefined} icon={<Inbox className="h-5 w-5" />} href={perms.leads ? "/admissions/leads?stage=all" : undefined} />
            <StatCard label="Đang chăm sóc" value={open} hint="Chưa nhập học, chưa dừng" icon={<Users className="h-5 w-5" />} href={perms.leads ? "/admissions/leads" : undefined} />
            <StatCard label="Đã giữ chỗ" value={byStage.reserved ?? 0} icon={<CalendarClock className="h-5 w-5" />} href={perms.leads ? "/admissions/leads?stage=reserved" : undefined} />
            <StatCard label="Đã nhập học" value={`${byStage.enrolled ?? 0}${targetTotal ? ` / ${targetTotal}` : ""}`} hint={targetTotal ? `Đạt ${Math.round(((byStage.enrolled ?? 0) / targetTotal) * 100)}% chỉ tiêu` : "Chưa đặt chỉ tiêu"} icon={<CheckCircle2 className="h-5 w-5" />} />
          </div>

          <div className="mb-4 grid gap-4 lg:grid-cols-3">
            <Card title="Hồ sơ theo từng bước" className="lg:col-span-2">
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {STAGES.map((s) => (
                  <Link key={s.key} href={`/admissions/leads?stage=${s.key}`} className="flex min-w-0 flex-col justify-between rounded-lg border border-line p-3 hover:border-brand/40">
                    <span className="flex items-start gap-2 text-sm font-medium leading-snug text-ink">
                      <span className={clsx("mt-1.5 h-2 w-2 shrink-0 rounded-full", STAGE_DOT[s.key])} aria-hidden />
                      <span className="min-w-0 break-words">{s.label}</span>
                    </span>
                    <span className="mt-2 text-2xl font-semibold text-ink">{byStage[s.key] ?? 0}</span>
                  </Link>
                ))}
              </div>
            </Card>
            <Card title="Phụ huynh biết đến trường qua">
              <HBarList tone="brand" format={(n) => `${n}`} items={Object.entries(bySource).sort((a, b) => b[1] - a[1]).map(([k, v]) => ({ label: SOURCES[k] ?? k, value: v }))} />
            </Card>
          </div>

          <Card title={<span className="flex items-center gap-2"><Target className="h-4 w-4 text-brand" /> Chỉ tiêu theo khối</span>} className="mb-4"
            actions={<Link href="/admissions/programs" className="link text-sm">Đặt chỉ tiêu</Link>}>
            {!targetTotal ? <p className="text-sm text-muted">Chưa đặt chỉ tiêu cho năm học này.</p> : (
              <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {grades.filter((g) => targets[g.id]).map((g) => {
                  const done = enrolledByGrade[g.id] ?? 0;
                  const pct = Math.min(100, Math.round((done / targets[g.id]) * 100));
                  return (
                    <li key={g.id}>
                      <div className="flex justify-between text-sm"><span>{g.name}</span><span className="font-medium">{done} / {targets[g.id]}</span></div>
                      <div className="mt-1 h-2 rounded-full bg-page"><div className="h-2 rounded-full bg-brand" style={{ width: `${Math.max(2, pct)}%` }} /></div>
                    </li>
                  );
                })}
              </ul>
            )}
          </Card>
        </>
      )}

      {perms.leads && (
        <Card title="Cần chăm sóc" actions={<span className="text-xs text-muted">Đến hẹn gọi lại, chưa có người phụ trách, hoặc quá {set.followupDays} ngày chưa liên hệ</span>}>
          {!followups.length ? <EmptyState title="Không có hồ sơ nào cần nhắc" description="Mọi hồ sơ đều đã được chăm sóc đúng hẹn." /> : (
            <TableWrap>
              <table className="table">
                <thead><tr><th>Học sinh</th><th>Phụ huynh</th><th>Bước</th><th>Người phụ trách</th><th>Hẹn gọi lại</th><th>Liên hệ gần nhất</th></tr></thead>
                <tbody>
                  {followups.map((l) => (
                    <tr key={l.id} className="hover:bg-page">
                      <td><Link className="link" href={`/admissions/leads/${l.id}`}>{l.student_name}</Link></td>
                      <td>{l.parent_name ?? "—"} <span className="text-muted">{l.parent_phone ?? ""}</span></td>
                      <td><Badge tone={STAGE_TONE[l.stage]}>{STAGE_LABEL[l.stage]}</Badge></td>
                      <td>{l.owner?.full_name ?? <Badge tone="danger">Chưa giao</Badge>}</td>
                      <td className={l.next_follow_up && l.next_follow_up < today ? "font-medium text-danger" : ""}>{fmtDate(l.next_follow_up)}</td>
                      <td className="text-muted">{l.last_contact_at ? fmtDate(l.last_contact_at) : "Chưa liên hệ"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </TableWrap>
          )}
        </Card>
      )}
      
    </>
  );
}
