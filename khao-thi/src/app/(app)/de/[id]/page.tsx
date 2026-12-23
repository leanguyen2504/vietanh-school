import Link from "next/link";
import { notFound } from "next/navigation";
import { getCtx } from "@/lib/auth";
import { ActionButton, ActionForm, SubmitButton } from "@/components/forms";
import { Alert, Badge, ButtonLink, Card, EmptyState, Field, PageHeader } from "@/components/ui";
import { COGNITIVE, EXAM_STATUS, KINDS, PURPOSES, num } from "@/lib/labels";
import { answerText } from "@/lib/parse-questions";
import { cloneExam, deleteQuestion, importQuestions, regradeExam, saveExam, saveQuestion, setExamStatus } from "../actions";

const SAMPLE = `# Phần I – Trắc nghiệm
Câu 1 (0,5 điểm) [NB] {Số và Đại số}: Giá trị của √49 là
A. 7
B. −7
C. ±7
D. 49
Đáp án: A

Câu 2 (1 điểm): 1 km bằng bao nhiêu mét?
Đáp án: 1000 | 1.000

# Phần II – Tự luận
Câu 3 (3 điểm) [VD]: Giải phương trình 2x − 6 = 0.
Hướng dẫn chấm: chuyển vế 1 điểm, tìm x 1 điểm, kết luận 1 điểm`;

export default async function ExamPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase, canManage, year } = await getCtx();
  const [{ data: e }, { data: sections }, { data: questions }, { count: attempts }, { data: programs }] = await Promise.all([
    supabase.from("exams").select("*, exam_frameworks(name), exam_programs(academic_year_id, academic_years:exam_year_plans(academic_years(name)))").eq("id", id).maybeSingle(),
    supabase.from("exam_sections").select("*").eq("exam_id", id).order("position"),
    supabase.from("exam_questions").select("*").eq("exam_id", id).order("position"),
    supabase.from("exam_attempts").select("id", { count: "exact", head: true }).eq("exam_id", id),
    supabase.from("exam_v_program").select("id, subject_name, grade_number, sort_order").eq("academic_year_id", year?.id ?? "").order("grade_number").order("sort_order"),
  ]);
  if (!e) notFound();
  const { data: outcomes } = e.program_id ? await supabase.from("exam_outcomes").select("id, title, weight").eq("program_id", e.program_id).order("position") : { data: [] as any[] };
  const locked = (attempts ?? 0) > 0;
  const edit = canManage && !e.is_sample;
  const qs = (questions ?? []) as any[];
  const total = qs.reduce((s, q) => s + Number(q.points), 0);
  const mapped = qs.filter((q) => q.outcome_id).length;
  const oname = new Map((outcomes ?? []).map((o: any) => [o.id, o.title]));
  const groups = [...(sections ?? []).map((s: any) => ({ s, items: qs.filter((q) => q.section_id === s.id) })), { s: null as any, items: qs.filter((q) => !q.section_id) }].filter((g) => g.s || g.items.length);
  let no = 0;
  const yearName = e.exam_programs?.academic_years?.academic_years?.name;

  return (
    <>
      <PageHeader title={e.title} description={[e.subject, e.target === "teacher" ? "Dành cho giáo viên" : e.grade_label, yearName && `năm học ${yearName}`, `${qs.length} câu`, `${num(total, 2)} điểm`, e.duration_min && `${e.duration_min} phút`].filter(Boolean).join(" · ")}
        actions={<>
          {e.is_sample ? <Badge>Đề mẫu</Badge> : <Badge tone={EXAM_STATUS[e.status].tone}>{EXAM_STATUS[e.status].label}</Badge>}
          {edit && e.status === "draft" && <ActionButton action={setExamStatus} fields={{ id, status: "ready" }} variant="primary">Chuyển sang sẵn sàng</ActionButton>}
          {edit && e.status === "ready" && !locked && <ActionButton action={setExamStatus} fields={{ id, status: "draft" }}>Về bản nháp để sửa</ActionButton>}
          {edit && e.status === "ready" && <ButtonLink href={`/ky-thi?de=${id}#tao-ky-thi`}>Tổ chức thi</ButtonLink>}
        </>} />
      <div className="mb-4 space-y-2">
        {e.is_sample && <Alert>Đề mẫu chỉ để tham khảo cấu trúc. Nhân bản để có đề dùng thật rồi sửa trên bản sao.</Alert>}
        {locked && !e.is_sample && <Alert tone="warning">Đề đã có {attempts} bài làm nên nội dung và điểm từng câu bị khóa. Bạn vẫn sửa được đáp án, yêu cầu cần đạt rồi bấm Chấm lại. Muốn đổi nội dung, hãy nhân bản đề.</Alert>}
        {!e.is_sample && e.program_id && qs.length > 0 && mapped < qs.length && <Alert tone="warning">{qs.length - mapped} câu chưa gắn yêu cầu cần đạt. Các câu này không được tính vào mức nắm kiến thức theo mạch nội dung.</Alert>}
      </div>
      <div className="grid grid-cols-[minmax(0,1fr)] gap-5 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="space-y-5">
          {edit && e.status === "draft" && !locked && (
            <Card title="Dán đề từ Word">
              <ActionForm action={importQuestions} resetOnSuccess className="space-y-3">
                <input type="hidden" name="exam_id" value={id} />
                <label className="block"><span className="sr-only">Nội dung đề</span><textarea name="text" required rows={8} maxLength={200000} className="input font-mono text-xs" placeholder={SAMPLE} /></label>
                <details className="text-sm text-muted"><summary className="cursor-pointer text-brand-dark">Cách viết để hệ thống hiểu</summary>
                  <ul className="mt-2 list-disc space-y-1 pl-5">
                    <li>Mỗi câu bắt đầu bằng “Câu 1”, “Câu 2”. Phần mới bắt đầu bằng dấu #.</li>
                    <li>Điểm ghi trong ngoặc: (0,5 điểm). Không ghi thì tính 1 điểm.</li>
                    <li>Mức độ: [NB] nhận biết, [TH] thông hiểu, [VD] vận dụng.</li>
                    <li>Yêu cầu cần đạt ghi trong ngoặc nhọn, đúng tên trong chương trình{outcomes?.length ? `: ${outcomes.map((o: any) => `{${o.title}}`).join(", ")}` : ""}.</li>
                    <li>Đáp án: B; nhiều đáp án: A, C; Đúng hoặc Sai; trả lời ngắn: 1000 | 1.000. Không ghi đáp án là câu tự luận.</li>
                  </ul>
                </details>
                <SubmitButton pendingText="Đang đọc đề…">Thêm câu hỏi vào đề</SubmitButton>
              </ActionForm>
            </Card>
          )}
          {!qs.length ? <Card><EmptyState title="Đề chưa có câu hỏi" /></Card> : groups.map((g, gi) => (
            <Card key={g.s?.id ?? gi} title={g.s?.title ?? (groups.length > 1 ? "Câu ngoài các phần" : "Câu hỏi")}>
              {g.s?.passage && <p className="mb-4 whitespace-pre-line rounded-lg bg-page p-3 text-sm">{g.s.passage}</p>}
              <ol className="space-y-4">
                {g.items.map((q: any) => { no++; return (
                  <li key={q.id} className="border-b border-line pb-4 text-sm last:border-0 last:pb-0">
                    <p className="whitespace-pre-line"><strong>Câu {no}.</strong> {q.prompt}</p>
                    {q.options?.length > 0 && <ul className="mt-2 grid gap-1 sm:grid-cols-2">{q.options.map((o: any) => { const ok = Array.isArray(q.answer) ? q.answer.includes(o.key) : q.answer === o.key; return <li key={o.key} className={ok ? "font-semibold text-success" : ""}>{o.key}. {o.text}{ok && " ✓"}</li>; })}</ul>}
                    {!q.options?.length && q.answer != null && <p className="mt-2 font-semibold text-success">Đáp án: {answerText(q.kind, q.answer)}</p>}
                    <p className="mt-2 flex flex-wrap gap-x-3 text-xs text-muted"><span>{KINDS[q.kind]}</span><span>{num(q.points, 2)} điểm</span>{q.cognitive && <span>{COGNITIVE[q.cognitive]}</span>}{q.outcome_id && <span>{oname.get(q.outcome_id)}</span>}</p>
                    {edit && (
                      <details className="mt-2"><summary className="cursor-pointer text-xs font-medium text-brand-dark">Sửa câu {no}</summary>
                        <ActionForm action={saveQuestion} className="mt-3 grid gap-3 sm:grid-cols-2">
                          <input type="hidden" name="id" value={q.id} /><input type="hidden" name="exam_id" value={id} />
                          <Field label="Nội dung" className="sm:col-span-2"><textarea name="prompt" rows={3} readOnly={locked} className="input" defaultValue={q.prompt} /></Field>
                          {q.kind !== "rubric" && <><Field label="Phương án, mỗi dòng một phương án"><textarea name="options" rows={4} readOnly={locked} className="input" defaultValue={q.options.map((o: any) => `${o.key}. ${o.text}`).join("\n")} /></Field>
                          <Field label="Đáp án" hint="Để trống nếu là tự luận"><input name="answer" className="input" defaultValue={answerText(q.kind, q.answer)} /></Field></>}
                          <Field label="Điểm"><input name="points" readOnly={locked} inputMode="decimal" className="input" defaultValue={q.points} /></Field>
                          <Field label="Mức độ"><select name="cognitive" className="input" defaultValue={q.cognitive ?? ""}><option value="">Chưa chọn</option>{Object.entries(COGNITIVE).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Field>
                          <Field label="Yêu cầu cần đạt"><select name="outcome_id" className="input" defaultValue={q.outcome_id ?? ""}><option value="">Chưa gắn</option>{(outcomes ?? []).map((o: any) => <option key={o.id} value={o.id}>{o.title}</option>)}</select></Field>
                          <Field label="Lời giải / hướng dẫn chấm"><textarea name="explanation" rows={2} className="input" defaultValue={q.explanation ?? ""} /></Field>
                          <div><SubmitButton>Lưu câu hỏi</SubmitButton></div>
                        </ActionForm>
                        {!locked && e.status === "draft" && <div className="mt-2"><ActionButton action={deleteQuestion} fields={{ id: q.id, exam_id: id }} variant="ghost" confirm={`Xóa câu ${no} khỏi đề?`}>Xóa câu này</ActionButton></div>}
                      </details>
                    )}
                  </li>); })}
              </ol>
            </Card>
          ))}
        </div>
        <div className="space-y-5">
          <Card title="Thông tin đề">
            <ActionForm action={saveExam} className="space-y-3">
              <fieldset disabled={!edit} className="space-y-3">
                <input type="hidden" name="id" value={id} />
                <Field label="Tên đề"><input name="title" className="input" defaultValue={e.title} /></Field>
                <Field label="Mục đích"><select name="purpose" className="input" defaultValue={e.purpose}>{Object.entries(PURPOSES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Field>
                <Field label="Thời gian (phút)"><input name="duration_min" className="input" inputMode="numeric" defaultValue={e.duration_min ?? ""} /></Field>
                <Field label="Hướng dẫn"><textarea name="instructions" rows={3} className="input" defaultValue={e.instructions ?? ""} /></Field>
                {edit && <SubmitButton variant="secondary">Lưu thông tin</SubmitButton>}
              </fieldset>
            </ActionForm>
            <p className="mt-3 text-xs text-muted">Khung: {e.exam_frameworks?.name}</p>
          </Card>
          {canManage && (
            <Card title="Nhân bản đề">
              <ActionForm action={cloneExam} className="space-y-3">
                <input type="hidden" name="id" value={id} />
                {e.target === "student" && <Field label={`Đưa vào chương trình năm ${year?.name ?? ""}`} hint="Để trống thì giữ chương trình cũ"><select name="program_id" className="input"><option value="">Giữ nguyên</option>{(programs ?? []).map((p: any) => <option key={p.id} value={p.id}>Lớp {p.grade_number} – {p.subject_name}</option>)}</select></Field>}
                <SubmitButton variant="secondary">Nhân bản</SubmitButton>
              </ActionForm>
            </Card>
          )}
          {edit && locked && <Card title="Sửa đáp án sai"><p className="mb-3 text-sm text-muted">Sau khi sửa đáp án, chấm lại để cập nhật điểm mọi bài đã nộp.</p><ActionButton action={regradeExam} fields={{ id }} confirm="Chấm lại mọi bài của đề này?">Chấm lại</ActionButton></Card>}
          {edit && e.status !== "archived" && <ActionButton action={setExamStatus} fields={{ id, status: "archived" }} variant="ghost" confirm="Lưu trữ đề này? Đề không bị xóa.">Lưu trữ đề</ActionButton>}
          <p className="text-sm"><Link className="link" href="/de">Quay lại kho đề</Link></p>
        </div>
      </div>
    </>
  );
}
