import Link from "next/link";
import { notFound } from "next/navigation";
import { getCtx } from "@/lib/auth";
import { Meter } from "@/components/quality-ui";
import { Badge, Card, EmptyState, PageHeader, StatCard, TableWrap } from "@/components/ui";
import { fmtDate } from "@/lib/format";
import { PURPOSES, num, pct } from "@/lib/labels";

export default async function StudentPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase, year } = await getCtx();
  const [{ data: st }, { data: rows }, { data: attempts }] = await Promise.all([
    supabase.from("students").select("id, code, full_name").eq("id", id).maybeSingle(),
    supabase.from("exam_v_student").select("*").eq("student_id", id).eq("academic_year_id", year?.id ?? "").order("subject_name"),
    supabase.from("exam_attempts").select("id, submitted_at, total_score, max_score, result_label, official, status, exams(title, purpose, subject, exam_programs(academic_year_id))").eq("student_id", id).neq("status", "in_progress").order("submitted_at", { ascending: false }).limit(200),
  ]);
  if (!st) notFound();
  const progs = (rows ?? []) as any[];
  const ids = progs.map((r) => r.program_id);
  const [{ data: outcomes }, { data: oc }, { data: cls }] = await Promise.all([
    ids.length ? supabase.from("exam_outcomes").select("id, program_id, title, position").in("program_id", ids).order("position") : Promise.resolve({ data: [] as any[] }),
    ids.length ? supabase.from("exam_v_outcome").select("program_id, outcome_id, pct").eq("student_id", id).in("program_id", ids) : Promise.resolve({ data: [] as any[] }),
    supabase.from("enrollments").select("classes(name)").eq("student_id", id).eq("academic_year_id", year?.id ?? "").eq("status", "active").maybeSingle(),
  ]);
  const p = new Map((oc ?? []).map((o: any) => [o.outcome_id, o.pct]));
  const avg = progs.length ? progs.reduce((s, r) => s + r.mastery_pct, 0) / progs.length : null;
  const history = ((attempts ?? []) as any[]).filter((a) => !a.exams?.exam_programs || a.exams.exam_programs.academic_year_id === year?.id);
  return (
    <>
      <PageHeader title={st.full_name} description={[(cls as any)?.classes?.name && `Lớp ${(cls as any).classes.name}`, st.code, `năm học ${year?.name}`].filter(Boolean).join(" · ")} />
      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-3">
        <StatCard label="Mức nắm kiến thức trung bình" value={pct(avg)} hint={`${progs.length} môn có kết quả`} />
        <StatCard label="Môn đáp ứng chương trình" value={`${progs.filter((r) => r.met).length}/${progs.length}`} />
      </div>
      {!progs.length ? <Card><EmptyState title="Chưa có bài thi chính thức trong năm này" /></Card> : (
        <div className="grid gap-5 lg:grid-cols-2">
          {progs.map((r) => (
            <Card key={r.program_id} title={r.subject_name} actions={<Badge tone={r.met ? "success" : "danger"}>{r.met ? "✓ Đáp ứng" : "! Chưa đáp ứng"}</Badge>}>
              <p className="text-3xl font-semibold">{pct(r.mastery_pct)}</p>
              <p className="mb-4 text-sm text-muted">KPI {pct(r.kpi_mastery_pct)} · đã kiểm tra {pct(r.coverage_pct)} chương trình{r.growth != null && ` · ${r.growth >= 0 ? "tăng" : "giảm"} ${num(Math.abs(r.growth))} điểm % so với đầu vào`}</p>
              <ul className="space-y-3">{(outcomes ?? []).filter((o: any) => o.program_id === r.program_id).map((o: any) => (
                <li key={o.id} className="text-sm"><div className="mb-1 flex justify-between gap-3"><span>{o.title}</span><span className="tabular-nums">{p.has(o.id) ? pct(p.get(o.id)) : <span className="text-muted">Chưa kiểm tra</span>}</span></div><Meter value={p.get(o.id) ?? null} target={r.kpi_mastery_pct} label={o.title} /></li>))}</ul>
            </Card>
          ))}
        </div>
      )}
      {!!history.length && (
        <Card title="Các bài đã làm" className="mt-5"><TableWrap><table className="table">
          <thead><tr><th>Ngày</th><th>Bài</th><th>Mục đích</th><th>Loại</th><th className="text-right">Điểm</th><th>Kết quả</th></tr></thead>
          <tbody>{history.map((a) => <tr key={a.id}><td>{fmtDate(a.submitted_at)}</td><td><Link className="link" href={`/cham/${a.id}`}>{a.exams?.title}</Link></td><td>{PURPOSES[a.exams?.purpose]}</td><td>{a.official ? "Chính thức" : "Thi thử"}</td><td className="text-right tabular-nums">{a.total_score == null ? "Chờ chấm" : `${num(a.total_score, 2)}/${num(a.max_score, 2)}`}</td><td>{a.result_label ?? "—"}</td></tr>)}</tbody>
        </table></TableWrap></Card>
      )}
    </>
  );
}
