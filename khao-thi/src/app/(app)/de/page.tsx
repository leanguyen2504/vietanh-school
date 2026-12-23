import Link from "next/link";
import { getCtx } from "@/lib/auth";
import { ActionForm, SubmitButton } from "@/components/forms";
import { AutoSelect } from "@/components/nav";
import { Alert, Badge, Card, EmptyState, Field, PageHeader, TableWrap, btn } from "@/components/ui";
import { EXAM_STATUS, PURPOSES } from "@/lib/labels";
import { createExam } from "./actions";

type SP = { mon?: string; khoi?: string; loai?: string; tao?: string };

export default async function ExamsPage({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const { supabase, year, canManage, yearLocked } = await getCtx();
  if (!year) return <EmptyState title="Chưa có năm học" />;
  const [{ data: programs }, { data: frameworks }, { data: all, error }] = await Promise.all([
    supabase.from("exam_v_program").select("id, subject_code, subject_name, grade_number, sort_order").eq("academic_year_id", year.id).order("grade_number").order("sort_order"),
    supabase.from("exam_frameworks").select("code, name, kind").eq("is_active", true).order("sort_order"),
    supabase.from("exams").select("id, title, subject, grade_label, purpose, status, is_sample, target, duration_min, program_id, exam_programs(academic_year_id, subject_code, grade_number), exam_questions(count)").order("created_at", { ascending: false }).limit(1000),
  ]);
  // Đề của năm đang chọn + đề giáo viên và đề mẫu không gắn năm
  const list = (all ?? []).filter((e: any) => !e.exam_programs || e.exam_programs.academic_year_id === year.id)
    .filter((e: any) => (!sp.mon || e.exam_programs?.subject_code === sp.mon) && (!sp.khoi || String(e.exam_programs?.grade_number) === sp.khoi)
      && (!sp.loai || (sp.loai === "mau" ? e.is_sample : e.purpose === sp.loai && !e.is_sample)));
  const subjects = [...new Map((programs ?? []).map((p: any) => [p.subject_code, p.subject_name])).entries()];
  const grades = [...new Set((programs ?? []).map((p: any) => p.grade_number))];
  return (
    <>
      <PageHeader title="Kho đề" description={`Đề năm học ${year.name}. Muốn xem đề năm khác, đổi năm ở thanh trên cùng.`} />
      {error && <Alert tone="danger">Không tải được danh sách đề.</Alert>}
      {canManage && !yearLocked && (
        <details id="tao-de" open={!!sp.tao} className="mb-5 rounded-xl border border-line bg-surface p-4">
          <summary className="cursor-pointer font-medium text-brand-dark">Soạn đề mới</summary>
          {!programs?.length ? <p className="mt-3 text-sm">Năm học này chưa có chương trình. <Link className="link" href="/chuong-trinh">Tạo chương trình và KPI</Link> trước.</p> : (
            <ActionForm action={createExam} className="mt-4 grid gap-4 md:grid-cols-2">
              <Field label="Tên đề"><input name="title" required maxLength={300} className="input" placeholder="Kiểm tra cuối học kỳ 1 – Toán 6" /></Field>
              <Field label="Môn và khối" hint="Đề dành cho giáo viên thì để trống"><select name="program_id" className="input" defaultValue={sp.tao ?? ""}><option value="">Chọn môn và khối</option>{programs.map((p: any) => <option key={p.id} value={p.id}>Lớp {p.grade_number} – {p.subject_name}</option>)}</select></Field>
              <Field label="Mục đích"><select name="purpose" className="input" defaultValue="periodic">{Object.entries(PURPOSES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Field>
              <Field label="Khung đánh giá"><select name="framework_code" className="input" defaultValue="moet_periodic">{(frameworks ?? []).map((f: any) => <option key={f.code} value={f.code}>{f.name}</option>)}</select></Field>
              <Field label="Thời gian làm bài (phút)"><input name="duration_min" inputMode="numeric" className="input" defaultValue="45" /></Field>
              <Field label="Hướng dẫn cho thí sinh"><textarea name="instructions" rows={2} maxLength={5000} className="input" /></Field>
              <div><SubmitButton>Tạo đề và nhập câu hỏi</SubmitButton></div>
            </ActionForm>
          )}
        </details>
      )}
      <Card title={`${list.length} đề`} actions={
        <form className="flex flex-wrap gap-2">
          <AutoSelect name="mon" defaultValue={sp.mon ?? ""} aria-label="Môn"><option value="">Mọi môn</option>{subjects.map(([c, n]) => <option key={c} value={c}>{n}</option>)}</AutoSelect>
          <AutoSelect name="khoi" defaultValue={sp.khoi ?? ""} aria-label="Khối"><option value="">Mọi khối</option>{grades.map((g) => <option key={g} value={g}>Khối {g}</option>)}</AutoSelect>
          <AutoSelect name="loai" defaultValue={sp.loai ?? ""} aria-label="Loại đề"><option value="">Mọi loại</option>{Object.entries(PURPOSES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}<option value="mau">Đề mẫu</option></AutoSelect>
        </form>}>
        {!list.length ? <EmptyState title="Không có đề phù hợp" action={(sp.mon || sp.khoi || sp.loai) && <Link className={btn("secondary")} href="/de">Bỏ lọc</Link>} /> : (
          <TableWrap>
            <table className="table">
              <thead><tr><th>Đề</th><th>Môn</th><th>Lớp</th><th>Mục đích</th><th className="text-right">Số câu</th><th className="text-right">Phút</th><th>Trạng thái</th></tr></thead>
              <tbody>{list.map((e: any) => (
                <tr key={e.id}>
                  <td className="min-w-56"><Link className="link" href={`/de/${e.id}`}>{e.title}</Link></td>
                  <td className="whitespace-nowrap">{e.subject ?? "—"}</td><td className="whitespace-nowrap">{e.target === "teacher" ? "Giáo viên" : e.grade_label ?? "—"}</td><td className="whitespace-nowrap">{e.is_sample ? "—" : PURPOSES[e.purpose]}</td>
                  <td className="text-right tabular-nums">{e.exam_questions?.[0]?.count ?? 0}</td><td className="text-right tabular-nums">{e.duration_min ?? "—"}</td>
                  <td>{e.is_sample ? <Badge>Đề mẫu</Badge> : <Badge tone={EXAM_STATUS[e.status].tone}>{EXAM_STATUS[e.status].label}</Badge>}</td>
                </tr>))}</tbody>
            </table>
          </TableWrap>
        )}
      </Card>
    </>
  );
}
