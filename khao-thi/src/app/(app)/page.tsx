import Link from "next/link";
import clsx from "clsx";
import { fetchAll, getCtx } from "@/lib/auth";
import { Alert, Card, EmptyState, PageHeader, StatCard, TableWrap, btn } from "@/components/ui";
import { STATUS, classStatus, type ClassRow, type StatusKey } from "@/lib/quality";
import { num, pct } from "@/lib/labels";

const CELL: Record<string, string> = {
  neutral: "bg-page text-muted", info: "bg-info/10 text-ink", success: "bg-success/15 text-ink", warning: "bg-warning/15 text-ink", danger: "bg-danger/10 text-ink",
};

export default async function Dashboard() {
  const { supabase, year, canManage } = await getCtx();
  if (!year) return <EmptyState title="Chưa có năm học" description="Tạo năm học trong Cổng quản trị, mục Cấu hình." />;
  const [rows, { data: programs }, { data: plan }, { count: pending }, { count: open }] = await Promise.all([
    fetchAll<ClassRow>((a, b) => supabase.from("exam_v_class").select("*").eq("academic_year_id", year.id).order("program_id").order("class_id").range(a, b)),
    supabase.from("exam_v_program").select("id, ready_exams").eq("academic_year_id", year.id),
    supabase.from("exam_year_plans").select("status").eq("academic_year_id", year.id).maybeSingle(),
    supabase.from("exam_attempts").select("id", { count: "exact", head: true }).eq("status", "submitted"),
    supabase.from("exam_sessions").select("id", { count: "exact", head: true }).eq("status", "open"),
  ]);
  if (!plan) return (
    <EmptyState title={`Năm học ${year.name} chưa có chương trình và KPI`} description="Tạo bộ môn học, yêu cầu cần đạt và KPI cho năm này trước khi soạn đề."
      action={canManage && <Link className={btn("primary")} href="/chuong-trinh">Tạo cho năm {year.name}</Link>} />
  );
  const withData = rows.filter((r) => r.assessed > 0);
  const total = withData.reduce((s, r) => s + r.assessed, 0);
  const avg = total ? withData.reduce((s, r) => s + (r.avg_pct ?? 0) * r.assessed, 0) / total : null;
  const passed = total ? (withData.reduce((s, r) => s + r.met_count, 0) / total) * 100 : null;
  const st = rows.map(classStatus);
  const concluded = st.filter((s) => s === "met" || s === "near" || s === "below").length;
  const ready = (programs ?? []).filter((p: any) => p.ready_exams > 0).length;

  const classes = [...new Map(rows.map((r) => [r.class_id, r])).values()].sort((a, b) => a.grade_number - b.grade_number || a.class_name.localeCompare(b.class_name, "vi"));
  const subjects = [...new Map(rows.map((r) => [r.subject_code, r])).values()].sort((a, b) => a.sort_order - b.sort_order);
  const at = new Map(rows.map((r) => [`${r.subject_code}|${r.class_id}`, r]));

  return (
    <>
      <PageHeader title="Tổng quan chất lượng đào tạo" description={`Năm học ${year.name}. Chỉ tính bài thi chính thức đã chấm xong.`} />
      {plan.status !== "approved" && <div className="mb-4"><Alert tone="warning">KPI năm {year.name} đang là bản nháp. Kết luận đạt hay chưa đạt chỉ có giá trị sau khi KPI được duyệt. <Link className="link" href="/chuong-trinh">Xem KPI</Link></Alert></div>}
      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Mức nắm kiến thức trung bình" value={pct(avg)} hint={total ? `${total} kết quả học sinh – môn` : "Chưa có bài chính thức"} href="/ket-qua" />
        <StatCard label="Học sinh đáp ứng chương trình" value={pct(passed)} hint="Tỉ lệ đạt mức KPI của môn" href="/ket-qua" />
        <StatCard label="Lớp – môn đạt KPI" value={`${st.filter((s) => s === "met").length}/${concluded}`} hint={`${rows.length} lớp – môn trong năm`} />
        <StatCard label="Chương trình đã có đề" value={`${ready}/${programs?.length ?? 0}`} hint={`${open ?? 0} kỳ thi đang mở, ${num(pending ?? 0)} bài chờ chấm`} href="/de" />
      </div>
      <Card title="Mức nắm kiến thức theo môn và lớp">
        {classes.length === 0 ? <EmptyState title="Chưa có lớp trong năm học này" /> : (
          <>
            <div className="mb-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
              {(Object.keys(STATUS) as StatusKey[]).map((k) => <span key={k} className="inline-flex items-center gap-1.5"><span className={clsx("inline-flex h-5 w-5 items-center justify-center rounded font-semibold", CELL[STATUS[k].tone])}>{STATUS[k].mark}</span>{STATUS[k].label}</span>)}
            </div>
            <TableWrap>
              <table data-nosort="" className="w-full border-separate border-spacing-0.5 text-sm">
                <thead><tr><th className="px-2 py-1 text-left font-medium text-muted">Môn</th>{classes.map((c) => <th key={c.class_id} className="px-2 py-1 font-medium text-muted">{c.class_name}</th>)}</tr></thead>
                <tbody>
                  {subjects.map((s) => (
                    <tr key={s.subject_code}>
                      <th scope="row" className="whitespace-nowrap px-2 py-1 text-left font-medium">{s.subject_name}</th>
                      {classes.map((c) => {
                        const r = at.get(`${s.subject_code}|${c.class_id}`);
                        if (!r) return <td key={c.class_id} aria-label="Không học môn này" />;
                        const k = STATUS[classStatus(r)];
                        const tip = `${s.subject_name} ${c.class_name}: ${k.label}. Trung bình ${pct(r.avg_pct)} (KPI ${pct(r.kpi_avg_pct)}), học sinh đạt ${pct(r.pass_rate)} (KPI ${pct(r.kpi_pass_rate)}), ${r.assessed}/${r.enrolled} học sinh có kết quả`;
                        return (
                          <td key={c.class_id} className="p-0">
                            <Link href={`/ket-qua?chuong_trinh=${r.program_id}&lop=${c.class_id}`} title={tip} aria-label={tip} className={clsx("flex h-9 min-w-16 items-center justify-center gap-1 rounded tabular-nums hover:ring-2 hover:ring-brand/40", CELL[k.tone])}>
                              <span aria-hidden className="font-semibold">{k.mark}</span>{r.avg_pct != null && <span>{num(r.avg_pct, 0)}%</span>}
                            </Link>
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </TableWrap>
          </>
        )}
      </Card>
    </>
  );
}
