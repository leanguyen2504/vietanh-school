import Link from "next/link";
import { notFound } from "next/navigation";
import { getCtx } from "@/lib/auth";
import { ActionForm, SubmitButton } from "@/components/forms";
import { Badge, Card, Field, PageHeader } from "@/components/ui";
import { ATTEMPT_STATUS, KINDS, num, pct } from "@/lib/labels";
import { answerText } from "@/lib/parse-questions";
import { gradeAttempt } from "../../ky-thi/actions";

export default async function GradePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase, canGrade } = await getCtx();
  const { data: a } = await supabase.from("exam_attempts").select("*, classes(name), exam_sessions(id, title)").eq("id", id).maybeSingle();
  if (!a || a.status === "in_progress") notFound();
  const [{ data: sections }, { data: questions }, { data: answers }] = await Promise.all([
    supabase.from("exam_sections").select("id, title, passage, position").eq("exam_id", a.exam_id),
    supabase.from("exam_questions").select("*").eq("exam_id", a.exam_id).order("position"),
    supabase.from("exam_answers").select("question_id, response, score, feedback, is_correct").eq("attempt_id", id),
  ]);
  const sec = new Map((sections ?? []).map((s: any) => [s.id, s]));
  const ans = new Map((answers ?? []).map((x: any) => [x.question_id, x]));
  const paper = a.mode === "paper";
  const qs = ((questions ?? []) as any[]).sort((x, y) => (sec.get(x.section_id)?.position ?? 0) - (sec.get(y.section_id)?.position ?? 0) || x.position - y.position);
  const manual = (q: any) => paper || q.kind === "essay" || q.kind === "rubric";
  const show = (q: any, r: any) => (r == null || r === "" ? "Bỏ trống" : answerText(q.kind, r));
  return (
    <>
      <PageHeader title={a.candidate_name} description={[a.classes?.name && `Lớp ${a.classes.name}`, a.exam_sessions?.title, paper ? "Bài giấy" : "Bài làm trên máy"].filter(Boolean).join(" · ")}
        actions={<><Badge tone={ATTEMPT_STATUS[a.status].tone}>{ATTEMPT_STATUS[a.status].label}</Badge>{a.total_score != null && <span className="text-lg font-semibold">{num(a.total_score, 2)}/{num(a.max_score, 2)} ({pct((a.total_score / (a.max_score || 1)) * 100)}){a.result_label ? ` · ${a.result_label}` : ""}</span>}</>} />
      <Card title={paper ? "Nhập điểm từng câu" : "Chấm bài"}>
        <ActionForm action={gradeAttempt}>
          <input type="hidden" name="attempt_id" value={id} />
          <fieldset disabled={!canGrade}>
            <ol className="space-y-4">
              {qs.map((q, i) => { const x: any = ans.get(q.id); return (
                <li key={q.id} className="grid gap-3 border-b border-line pb-4 text-sm md:grid-cols-[1fr_16rem]">
                  <div>
                    <p className="whitespace-pre-line"><strong>Câu {i + 1}.</strong> {q.prompt}</p>
                    {!paper && <p className="mt-2 whitespace-pre-line rounded-lg bg-page p-3">{show(q, x?.response)}</p>}
                    {q.answer != null && <p className="mt-1 text-xs text-muted">Đáp án: {answerText(q.kind, q.answer)}</p>}
                    {q.explanation && <p className="mt-1 whitespace-pre-line text-xs text-muted">Hướng dẫn: {q.explanation}</p>}
                  </div>
                  <div className="space-y-2">
                    {manual(q) ? (<>
                      <Field label={`Điểm (tối đa ${num(q.points, 2)})`}>
                        {q.kind === "rubric" && q.options?.length ? <select name={`s:${q.id}`} className="input" defaultValue={x?.score ?? ""}><option value="">Chưa chấm</option>{q.options.map((o: any) => <option key={o.key} value={o.score}>{o.text}</option>)}</select>
                          : <input name={`s:${q.id}`} inputMode="decimal" className="input" defaultValue={x?.score ?? ""} />}
                      </Field>
                      {!paper && <Field label="Nhận xét"><textarea name={`f:${q.id}`} rows={2} maxLength={2000} className="input" defaultValue={x?.feedback ?? ""} /></Field>}
                    </>) : <p><Badge tone={x?.is_correct ? "success" : "danger"}>{x?.is_correct ? "✓ Đúng" : "✗ Sai"}</Badge> <span className="ml-1">{num(x?.score ?? 0, 2)}/{num(q.points, 2)} điểm</span></p>}
                    <p className="text-xs text-muted">{KINDS[q.kind]}</p>
                  </div>
                </li>); })}
            </ol>
            <Field label="Nhận xét chung" className="my-4"><textarea name="comment" rows={3} maxLength={2000} className="input" defaultValue={a.comment ?? ""} /></Field>
            {canGrade && <SubmitButton>Lưu điểm</SubmitButton>}
          </fieldset>
        </ActionForm>
      </Card>
      {a.exam_sessions && <p className="mt-4 text-sm"><Link className="link" href={`/ky-thi/${a.exam_sessions.id}`}>Quay lại kỳ thi</Link></p>}
    </>
  );
}
