import Link from "next/link";
import { fetchAll, getCtx } from "@/lib/auth";
import { AutoSelect } from "@/components/nav";
import { Meter } from "@/components/quality-ui";
import { Badge, Card, EmptyState, PageHeader, TableWrap } from "@/components/ui";
import { num, pct } from "@/lib/labels";

export default async function ResultsPage({ searchParams }: { searchParams: Promise<{ lop?: string; chuong_trinh?: string }> }) {
  const sp = await searchParams;
  const { supabase, year } = await getCtx();
  if (!year) return <EmptyState title="Chưa có năm học" />;
  const { data: classes } = await supabase.from("classes").select("id, name, grades(grade_number)").eq("academic_year_id", year.id);
  const cl = ((classes ?? []) as any[]).sort((a, b) => a.grades.grade_number - b.grades.grade_number || a.name.localeCompare(b.name, "vi"));
  const cls = cl.find((c) => c.id === sp.lop) ?? cl[0];
  if (!cls) return <EmptyState title="Chưa có lớp trong năm học này" />;
  const [{ data: programs }, { data: enr }, rows] = await Promise.all([
    supabase.from("exam_v_program").select("id, subject_name, kpi_mastery_pct").eq("academic_year_id", year.id).eq("grade_number", cls.grades.grade_number).order("sort_order"),
    supabase.from("enrollments").select("student_id, students(id, code, full_name)").eq("class_id", cls.id).eq("status", "active"),
    fetchAll((a, b) => supabase.from("exam_v_student").select("*").eq("class_id", cls.id).order("student_id").order("program_id").range(a, b)),
  ]);
  const prog = programs?.find((p: any) => p.id === sp.chuong_trinh);
  const students = ((enr ?? []) as any[]).map((e) => e.students).filter(Boolean).sort((a, b) => a.full_name.split(" ").pop().localeCompare(b.full_name.split(" ").pop(), "vi"));
  return (
    <>
      <PageHeader title="Kết quả học sinh" description="Mức nắm kiến thức là phần trăm yêu cầu cần đạt học sinh làm được, tính theo trọng số chương trình và lấy bài chính thức mới nhất." />
      <Card title={`Lớp ${cls.name}`} actions={
        <form className="flex flex-wrap gap-2">
          <AutoSelect name="lop" defaultValue={cls.id} aria-label="Lớp">{cl.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</AutoSelect>
          <AutoSelect name="chuong_trinh" defaultValue={prog?.id ?? ""} aria-label="Môn"><option value="">Mọi môn</option>{(programs ?? []).map((p: any) => <option key={p.id} value={p.id}>{p.subject_name}</option>)}</AutoSelect>
        </form>}>
        {!students.length ? <EmptyState title="Lớp chưa có học sinh" /> : prog ? (
          <TableWrap><table className="table">
            <thead><tr><th>Học sinh</th><th className="w-1/4">Mức nắm kiến thức</th><th className="text-right">%</th><th className="text-right">Phần đã kiểm tra</th><th className="text-right">So với đầu vào</th><th>Đáp ứng</th></tr></thead>
            <tbody>{students.map((s) => { const r: any = rows.find((x: any) => x.student_id === s.id && x.program_id === prog.id); return (
              <tr key={s.id}>
                <td className="whitespace-nowrap"><Link className="link" href={`/ket-qua/${s.id}`}>{s.full_name}</Link></td>
                <td className="align-middle">{r && <Meter value={r.mastery_pct} target={r.kpi_mastery_pct} label={s.full_name} />}</td>
                <td className="text-right tabular-nums">{pct(r?.mastery_pct)}</td><td className="text-right tabular-nums">{pct(r?.coverage_pct)}</td>
                <td className="text-right tabular-nums">{r?.growth == null ? "—" : `${r.growth > 0 ? "+" : ""}${num(r.growth)}`}</td>
                <td>{!r ? <span className="text-muted">Chưa có bài</span> : <Badge tone={r.met ? "success" : "danger"}>{r.met ? "✓ Đáp ứng" : "! Chưa đáp ứng"}</Badge>}</td>
              </tr>); })}</tbody>
          </table><p className="mt-3 text-xs text-muted">Vạch đen là mức KPI {pct(prog.kpi_mastery_pct)}.</p></TableWrap>
        ) : (
          <TableWrap><table className="table">
            <thead><tr><th>Học sinh</th>{(programs ?? []).map((p: any) => <th key={p.id} className="text-right">{p.subject_name}</th>)}</tr></thead>
            <tbody>{students.map((s) => (
              <tr key={s.id}><td className="whitespace-nowrap"><Link className="link" href={`/ket-qua/${s.id}`}>{s.full_name}</Link></td>
                {(programs ?? []).map((p: any) => { const r: any = rows.find((x: any) => x.student_id === s.id && x.program_id === p.id); return <td key={p.id} className="whitespace-nowrap text-right tabular-nums">{r ? <span className={r.met ? "" : "font-semibold text-danger"}>{num(r.mastery_pct, 0)}%{r.met ? "" : " !"}</span> : <span className="text-muted">—</span>}</td>; })}
              </tr>))}</tbody>
          </table><p className="mt-3 text-xs text-muted">Dấu ! là dưới mức đáp ứng của môn. Dấu gạch là chưa có bài chính thức.</p></TableWrap>
        )}
      </Card>
    </>
  );
}
