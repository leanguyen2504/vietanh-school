import Link from "next/link";
import { getCtx } from "@/lib/auth";
import { ActionButton, ActionForm, SubmitButton } from "@/components/forms";
import { Badge, Card, EmptyState, Field, PageHeader, TableWrap } from "@/components/ui";
import { fmtDateTime } from "@/lib/format";
import { num } from "@/lib/labels";
import { approvePlan, initYear, savePlan } from "./actions";

export default async function ProgramsPage({ searchParams }: { searchParams: Promise<{ khoi?: string }> }) {
  const { supabase, year, years, canManage, yearLocked } = await getCtx();
  const { khoi } = await searchParams;
  if (!year) return <EmptyState title="Chưa có năm học" />;
  const [{ data: plan }, { data: programs }, { data: planned }] = await Promise.all([
    supabase.from("exam_year_plans").select("*, profiles(full_name)").eq("academic_year_id", year.id).maybeSingle(),
    supabase.from("exam_v_program").select("*").eq("academic_year_id", year.id).order("grade_number").order("sort_order"),
    supabase.from("exam_year_plans").select("academic_year_id"),
  ]);
  const edit = canManage && !yearLocked;
  const sources = years.filter((y) => y.id !== year.id && (planned ?? []).some((p: any) => p.academic_year_id === y.id));
  if (!plan) return (
    <>
      <PageHeader title="Chương trình và KPI" description={`Năm học ${year.name}`} />
      <Card>
        {!edit ? <EmptyState title="Năm học này chưa có chương trình" /> : (
          <ActionForm action={initYear} className="mx-auto max-w-lg space-y-4 py-4">
            <p className="text-sm">Mỗi năm có bộ yêu cầu, KPI và đề riêng. Bạn có thể bắt đầu từ bộ môn học chuẩn hoặc chép từ một năm đã có rồi sửa theo quy định mới của Bộ GD&ĐT.</p>
            <Field label="Bắt đầu từ">
              <select name="from" className="input" defaultValue={sources[0]?.id ?? ""}>
                {sources.map((y) => <option key={y.id} value={y.id}>Chép từ năm học {y.name}</option>)}
                <option value="">Bộ môn học chuẩn (Chương trình GDPT 2018)</option>
              </select>
            </Field>
            <SubmitButton>Tạo cho năm {year.name}</SubmitButton>
          </ActionForm>
        )}
      </Card>
    </>
  );
  const grades = [...new Set((programs ?? []).map((p: any) => p.grade_number as number))];
  const shown = (programs ?? []).filter((p: any) => !khoi || String(p.grade_number) === khoi);
  return (
    <>
      <PageHeader title="Chương trình và KPI" description={`Năm học ${year.name}. Mỗi năm một bộ riêng, năm cũ được giữ nguyên.`}
        actions={plan.status === "approved" ? <Badge tone="success">Đã duyệt {fmtDateTime(plan.approved_at)}{plan.profiles?.full_name ? ` · ${plan.profiles.full_name}` : ""}</Badge> : <><Badge tone="warning">KPI bản nháp</Badge>{edit && <ActionButton action={approvePlan} fields={{}} variant="primary" confirm={`Duyệt KPI năm học ${year.name}? Nếu sửa sau khi duyệt, KPI sẽ quay về bản nháp.`}>Duyệt KPI</ActionButton>}</>} />
      <Card title="Yêu cầu và KPI chung của năm" className="mb-5">
        <ActionForm action={savePlan} className="space-y-4">
          <fieldset disabled={!edit} className="space-y-4">
            <div className="grid gap-4 md:grid-cols-3">
              <Field label="Mức đáp ứng của một học sinh (%)" hint="Học sinh nắm từ mức này trở lên là đáp ứng chương trình"><input name="kpi_mastery_pct" className="input" inputMode="decimal" defaultValue={plan.kpi_mastery_pct} required /></Field>
              <Field label="Tỉ lệ học sinh đáp ứng trong lớp (%)" hint="Ít nhất bao nhiêu phần trăm học sinh phải đáp ứng"><input name="kpi_pass_rate" className="input" inputMode="decimal" defaultValue={plan.kpi_pass_rate} required /></Field>
              <Field label="Mức nắm kiến thức trung bình lớp (%)" hint="Trung bình cả lớp phải đạt"><input name="kpi_avg_pct" className="input" inputMode="decimal" defaultValue={plan.kpi_avg_pct} required /></Field>
            </div>
            <div className="grid gap-4 md:grid-cols-2">
              <Field label="Căn cứ: văn bản của Bộ GD&ĐT áp dụng cho năm này"><textarea name="legal_basis" rows={7} maxLength={5000} className="input" defaultValue={plan.legal_basis ?? ""} /></Field>
              <Field label="Yêu cầu của nhà trường trong năm"><textarea name="requirements" rows={7} maxLength={10000} className="input" defaultValue={plan.requirements ?? ""} /></Field>
            </div>
            {edit && <SubmitButton>Lưu</SubmitButton>}
          </fieldset>
        </ActionForm>
      </Card>
      <Card title="Chương trình từng môn" actions={
        <nav className="flex flex-wrap gap-1 text-sm" aria-label="Lọc theo khối">
          <Link href="/chuong-trinh" className={!khoi ? "rounded-full bg-brand-soft px-2.5 py-0.5 font-medium text-brand-dark" : "px-2.5 py-0.5 text-muted hover:text-ink"}>Tất cả</Link>
          {grades.map((g) => <Link key={g} href={`?khoi=${g}`} className={khoi === String(g) ? "rounded-full bg-brand-soft px-2.5 py-0.5 font-medium text-brand-dark" : "px-2.5 py-0.5 text-muted hover:text-ink"}>Khối {g}</Link>)}
        </nav>}>
        <TableWrap>
          <table className="table">
            <thead><tr><th>Khối</th><th>Môn</th><th className="text-right">Đáp ứng</th><th className="text-right">Tỉ lệ học sinh</th><th className="text-right">Trung bình</th><th className="text-right">Yêu cầu cần đạt</th><th className="text-right">Đề sẵn sàng</th></tr></thead>
            <tbody>
              {shown.map((p: any) => (
                <tr key={p.id}>
                  <td>{p.grade_number}</td>
                  <td><Link className="link" href={`/chuong-trinh/${p.id}`}>{p.subject_name}</Link>{!p.scored && <span className="ml-2 text-xs text-muted">đánh giá bằng nhận xét</span>}{p.has_own_kpi && <span className="ml-2"><Badge tone="info">KPI riêng</Badge></span>}</td>
                  <td className="text-right tabular-nums">{num(p.kpi_mastery_pct)}%</td><td className="text-right tabular-nums">{num(p.kpi_pass_rate)}%</td><td className="text-right tabular-nums">{num(p.kpi_avg_pct)}%</td>
                  <td className="text-right tabular-nums">{p.outcomes_count}</td>
                  <td className="text-right tabular-nums">{p.ready_exams || <span className="text-muted">Chưa có</span>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </TableWrap>
      </Card>
    </>
  );
}
