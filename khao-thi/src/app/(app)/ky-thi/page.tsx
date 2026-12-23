import Link from "next/link";
import { getCtx } from "@/lib/auth";
import { ActionForm, SubmitButton } from "@/components/forms";
import { Badge, Card, EmptyState, Field, PageHeader, TableWrap } from "@/components/ui";
import { fmtDateTime, toVNLocalInput } from "@/lib/format";
import { SESSION_STATUS } from "@/lib/labels";
import { createSession } from "./actions";

export default async function SessionsPage({ searchParams }: { searchParams: Promise<{ de?: string }> }) {
  const { de } = await searchParams;
  const { supabase, year, canManage, yearLocked } = await getCtx();
  if (!year) return <EmptyState title="Chưa có năm học" />;
  const [{ data: sessions }, { data: exams }] = await Promise.all([
    supabase.from("exam_sessions").select("id, title, opens_at, closes_at, official, status, audience, exams(title, subject, grade_label, exam_programs(academic_year_id)), exam_tickets(count), exam_attempts(status)").order("opens_at", { ascending: false }).limit(500),
    supabase.from("exams").select("id, title, subject, grade_label, exam_programs(academic_year_id)").eq("status", "ready").eq("is_sample", false).order("created_at", { ascending: false }),
  ]);
  const inYear = (e: any) => !e?.exam_programs || e.exam_programs.academic_year_id === year.id;
  const list = (sessions ?? []).filter((s: any) => inYear(s.exams));
  const ready = (exams ?? []).filter(inYear);
  const now = new Date();
  return (
    <>
      <PageHeader title="Kỳ thi" description={`Năm học ${year.name}. Thi trên máy bằng mã dự thi, hoặc thi giấy rồi nhập điểm từng câu.`} />
      {canManage && !yearLocked && (
        <details id="tao-ky-thi" open={!!de} className="mb-5 rounded-xl border border-line bg-surface p-4">
          <summary className="cursor-pointer font-medium text-brand-dark">Tạo kỳ thi</summary>
          {!ready.length ? <p className="mt-3 text-sm">Chưa có đề nào sẵn sàng. <Link className="link" href="/de">Mở kho đề</Link></p> : (
            <ActionForm action={createSession} className="mt-4 grid gap-4 md:grid-cols-2">
              <Field label="Tên kỳ thi"><input name="title" required maxLength={200} className="input" placeholder="Cuối học kỳ 1 – Toán 6" /></Field>
              <Field label="Đề"><select name="exam_id" required className="input" defaultValue={de ?? ""}><option value="">Chọn đề</option>{ready.map((e: any) => <option key={e.id} value={e.id}>{e.title}{e.grade_label ? ` (${e.grade_label})` : ""}</option>)}</select></Field>
              <Field label="Mở lúc (giờ Việt Nam)"><input type="datetime-local" name="opens_at" required className="input" defaultValue={toVNLocalInput(now.toISOString())} /></Field>
              <Field label="Đóng lúc (giờ Việt Nam)"><input type="datetime-local" name="closes_at" required className="input" defaultValue={toVNLocalInput(new Date(now.getTime() + 2 * 3600e3).toISOString())} /></Field>
              <Field label="Cách tính"><select name="official" className="input"><option value="1">Thi chính thức, tính vào KPI</option><option value="0">Thi thử, không tính vào KPI</option></select></Field>
              <label className="flex items-center gap-2 self-end pb-2 text-sm"><input type="checkbox" name="show_result" className="h-4 w-4 accent-[var(--brand-orange)]" /> Cho thí sinh xem điểm sau khi nộp</label>
              <div><SubmitButton>Tạo kỳ thi</SubmitButton></div>
            </ActionForm>
          )}
        </details>
      )}
      <Card>
        {!list.length ? <EmptyState title="Chưa có kỳ thi nào" /> : (
          <TableWrap><table className="table">
            <thead><tr><th>Kỳ thi</th><th>Môn</th><th>Thời gian</th><th>Loại</th><th className="text-right">Đã nộp</th><th className="text-right">Chờ chấm</th><th>Trạng thái</th></tr></thead>
            <tbody>{list.map((s: any) => {
              const a = s.exam_attempts as { status: string }[];
              return (
                <tr key={s.id}>
                  <td className="min-w-48"><Link className="link" href={`/ky-thi/${s.id}`}>{s.title}</Link></td>
                  <td className="whitespace-nowrap">{[s.exams?.subject, s.audience === "staff" ? "Giáo viên" : s.exams?.grade_label].filter(Boolean).join(" · ")}</td>
                  <td className="whitespace-nowrap">{fmtDateTime(s.opens_at)}</td><td className="whitespace-nowrap">{s.official ? "Chính thức" : "Thi thử"}</td>
                  <td className="text-right tabular-nums">{a.filter((x) => x.status !== "in_progress").length}/{s.exam_tickets?.[0]?.count ?? 0}</td>
                  <td className="text-right tabular-nums">{a.filter((x) => x.status === "submitted").length}</td>
                  <td><Badge tone={SESSION_STATUS[s.status].tone}>{SESSION_STATUS[s.status].label}</Badge></td>
                </tr>); })}</tbody>
          </table></TableWrap>
        )}
      </Card>
    </>
  );
}
