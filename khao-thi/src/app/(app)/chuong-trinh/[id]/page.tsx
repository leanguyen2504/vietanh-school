import Link from "next/link";
import { notFound } from "next/navigation";
import { getCtx } from "@/lib/auth";
import { ActionForm, SubmitButton } from "@/components/forms";
import { Badge, ButtonLink, Card, EmptyState, Field, PageHeader } from "@/components/ui";
import { EXAM_STATUS, PURPOSES } from "@/lib/labels";
import { saveOutcome, saveProgram } from "../actions";

export default async function ProgramPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase, canManage, years } = await getCtx();
  const [{ data: p }, { data: raw }, { data: outcomes }, { data: exams }] = await Promise.all([
    supabase.from("exam_v_program").select("*").eq("id", id).maybeSingle(),
    supabase.from("exam_programs").select("kpi_mastery_pct, kpi_pass_rate, kpi_avg_pct").eq("id", id).maybeSingle(),
    supabase.from("exam_outcomes").select("*").eq("program_id", id).order("position"),
    supabase.from("exams").select("id, title, purpose, status, is_sample").eq("program_id", id).order("created_at", { ascending: false }),
  ]);
  if (!p || !raw) notFound();
  const y = years.find((v) => v.id === p.academic_year_id);
  const edit = canManage && y?.status !== "locked" && y?.status !== "archived";
  const total = (outcomes ?? []).reduce((s: number, o: any) => s + Number(o.weight), 0);
  const row = (o?: any) => (
    <ActionForm key={o?.id ?? "new"} action={saveOutcome} resetOnSuccess={!o} className="border-b border-line py-3 last:border-0">
      <fieldset disabled={!edit} className="grid gap-2 sm:grid-cols-[4rem_1fr_6rem_auto] sm:items-end">
        <input type="hidden" name="id" value={o?.id ?? ""} /><input type="hidden" name="program_id" value={id} />
        <Field label="Thứ tự"><input name="position" type="number" min={0} max={999} className="input" defaultValue={o?.position ?? (outcomes?.length ?? 0) + 1} /></Field>
        <Field label={o ? "Mạch nội dung / yêu cầu" : "Thêm mạch nội dung / yêu cầu"}><input name="title" required maxLength={300} className="input" defaultValue={o?.title} /></Field>
        <Field label="Trọng số"><input name="weight" inputMode="decimal" className="input" defaultValue={o?.weight ?? 1} /></Field>
        {edit && <SubmitButton variant={o ? "secondary" : "primary"}>{o ? "Lưu" : "Thêm"}</SubmitButton>}
        <label className="sm:col-span-4"><span className="sr-only">Yêu cầu cần đạt chi tiết</span>
          <textarea name="detail" rows={o?.detail ? 3 : 1} maxLength={4000} className="input" placeholder="Yêu cầu cần đạt chi tiết theo chương trình" defaultValue={o?.detail ?? ""} /></label>
        {o && total > 0 && <p className="text-xs text-muted sm:col-span-4">Chiếm {Math.round((o.weight / total) * 100)}% chương trình khi tính mức nắm kiến thức</p>}
      </fieldset>
    </ActionForm>
  );
  return (
    <>
      <PageHeader title={`${p.subject_name} – Lớp ${p.grade_number}`} description={`Năm học ${y?.name ?? ""}`} actions={edit && <ButtonLink href={`/de?tao=${id}#tao-de`}>Soạn đề cho môn này</ButtonLink>} />
      <div className="grid grid-cols-[minmax(0,1fr)] gap-5 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <Card title="Yêu cầu cần đạt">
          <p className="text-sm text-muted">Gắn từng câu hỏi vào các mục này để biết học sinh nắm bao nhiêu phần trăm chương trình và hổng ở đâu.</p>
          {(outcomes ?? []).map(row)}
          {edit && row()}
        </Card>
        <div className="space-y-5">
          <Card title="KPI riêng của môn">
            <ActionForm action={saveProgram} className="space-y-3">
              <fieldset disabled={!edit} className="space-y-3">
                <input type="hidden" name="id" value={id} />
                <p className="text-sm text-muted">Để trống thì dùng KPI chung của năm.</p>
                <Field label="Mức đáp ứng của một học sinh (%)"><input name="kpi_mastery_pct" inputMode="decimal" className="input" defaultValue={raw.kpi_mastery_pct ?? ""} placeholder={`Chung: ${p.kpi_mastery_pct}`} /></Field>
                <Field label="Tỉ lệ học sinh đáp ứng (%)"><input name="kpi_pass_rate" inputMode="decimal" className="input" defaultValue={raw.kpi_pass_rate ?? ""} placeholder={`Chung: ${p.kpi_pass_rate}`} /></Field>
                <Field label="Trung bình lớp (%)"><input name="kpi_avg_pct" inputMode="decimal" className="input" defaultValue={raw.kpi_avg_pct ?? ""} placeholder={`Chung: ${p.kpi_avg_pct}`} /></Field>
                <Field label="Ghi chú, yêu cầu riêng"><textarea name="requirements" rows={4} className="input" defaultValue={p.requirements ?? ""} /></Field>
                {edit && <SubmitButton>Lưu KPI môn</SubmitButton>}
              </fieldset>
            </ActionForm>
          </Card>
          <Card title="Đề của môn này">
            {!exams?.length ? <EmptyState title="Chưa có đề" /> : (
              <ul className="space-y-2 text-sm">{exams.map((e: any) => <li key={e.id} className="flex items-start justify-between gap-2"><span><Link className="link" href={`/de/${e.id}`}>{e.title}</Link><span className="block text-xs text-muted">{PURPOSES[e.purpose]}</span></span>{e.is_sample ? <Badge>Đề mẫu</Badge> : <Badge tone={EXAM_STATUS[e.status].tone}>{EXAM_STATUS[e.status].label}</Badge>}</li>)}</ul>
            )}
          </Card>
        </div>
      </div>
    </>
  );
}
