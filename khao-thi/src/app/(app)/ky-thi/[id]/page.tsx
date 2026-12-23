import Link from "next/link";
import { notFound } from "next/navigation";
import { getCtx } from "@/lib/auth";
import { ActionButton, ActionForm, SubmitButton } from "@/components/forms";
import { Alert, Badge, ButtonLink, Card, EmptyState, Field, PageHeader, TableWrap, btn } from "@/components/ui";
import { fmtDateTime, toVNLocalInput } from "@/lib/format";
import { ATTEMPT_STATUS, SESSION_STATUS, fmtCode, num, pct } from "@/lib/labels";
import { closeSession, issueTickets, openSession, startPaper, updateSession } from "../actions";

export default async function SessionPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase, canManage, canGrade } = await getCtx();
  const { data: s } = await supabase.from("exam_sessions").select("*, exams(id, title, subject, grade_label, duration_min, program_id, exam_programs(academic_year_id, grade_number))").eq("id", id).maybeSingle();
  if (!s) notFound();
  const pr = s.exams?.exam_programs;
  const [{ data: tickets }, { data: attempts }, { data: classes }, { data: staff }, { data: room }] = await Promise.all([
    supabase.from("exam_tickets").select("id, code, candidate_name, class_id, classes(name)").eq("session_id", id).order("candidate_name"),
    supabase.from("exam_attempts").select("id, ticket_id, candidate_name, mode, status, total_score, max_score, result_label, classes(name)").eq("session_id", id).order("candidate_name"),
    pr ? supabase.from("classes").select("id, name, grades!inner(grade_number)").eq("academic_year_id", pr.academic_year_id).eq("grades.grade_number", pr.grade_number).eq("status", "active").order("name") : Promise.resolve({ data: [] as any[] }),
    s.audience === "staff" && canManage ? supabase.from("staff").select("id, full_name").eq("status", "working").order("full_name") : Promise.resolve({ data: [] as any[] }),
    supabase.from("app_settings").select("value").eq("key", "exam_room_open").maybeSingle(),
  ]);
  const byTicket = new Map((attempts ?? []).map((a: any) => [a.ticket_id, a]));
  // Người chấm không đọc được phiếu: hiển thị theo bài làm
  const rows: any[] = canManage ? (tickets ?? []).map((t: any) => ({ t, a: byTicket.get(t.id) })) : (attempts ?? []).map((a: any) => ({ t: null, a }));
  const closed = s.status === "closed";
  return (
    <>
      <PageHeader title={s.title} description={[s.exams?.subject, s.audience === "staff" ? "Giáo viên" : s.exams?.grade_label, s.official ? "Thi chính thức" : "Thi thử", `${fmtDateTime(s.opens_at)} đến ${fmtDateTime(s.closes_at)}`].filter(Boolean).join(" · ")}
        actions={<>
          <Badge tone={SESSION_STATUS[s.status].tone}>{SESSION_STATUS[s.status].label}</Badge>
          {canManage && s.status === "draft" && <ActionButton action={openSession} fields={{ id }} variant="primary">Mở kỳ thi</ActionButton>}
          {canManage && s.status === "open" && <ActionButton action={closeSession} fields={{ id }} confirm="Đóng kỳ thi? Bài đang làm dở sẽ được nộp với phần đã lưu.">Đóng kỳ thi</ActionButton>}
          {canManage && !!tickets?.length && <ButtonLink href={`/ky-thi/${id}/phieu`} variant="secondary">In phiếu dự thi</ButtonLink>}
        </>} />
      {room?.value !== true && !closed && <div className="mb-4"><Alert tone="warning">Phòng thi trên máy đang đóng với mọi người trừ quản trị khảo thí. Bạn vẫn thử được bằng mã phiếu ở <Link href="/thi" className="link">phòng thi</Link>, và vẫn nhập được điểm bài giấy.</Alert></div>}
      <div className="grid grid-cols-[minmax(0,1fr)] gap-5 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <Card title={`${rows.length} thí sinh`}>
          {!rows.length ? <EmptyState title={canManage ? "Chưa phát phiếu dự thi" : "Chưa có bài làm"} description={canManage ? "Chọn lớp ở khung bên cạnh để phát phiếu cho cả lớp." : undefined} /> : (
            <TableWrap><table className="table">
              <thead><tr><th>Thí sinh</th>{s.audience === "student" && <th>Lớp</th>}{canManage && <th>Mã dự thi</th>}<th>Bài làm</th><th className="text-right">Kết quả</th><th /></tr></thead>
              <tbody>{rows.map(({ t, a }) => (
                <tr key={t?.id ?? a.id}>
                  <td className="whitespace-nowrap font-medium">{t?.candidate_name ?? a.candidate_name}</td>
                  {s.audience === "student" && <td>{t?.classes?.name ?? a?.classes?.name ?? "—"}</td>}
                  {canManage && <td className="whitespace-nowrap font-mono text-xs">{fmtCode(t.code)}</td>}
                  <td>{a ? <Badge tone={ATTEMPT_STATUS[a.status].tone}>{ATTEMPT_STATUS[a.status].label}{a.mode === "paper" ? " · giấy" : ""}</Badge> : <span className="whitespace-nowrap text-muted">Chưa làm</span>}</td>
                  <td className="whitespace-nowrap text-right tabular-nums">{a?.total_score != null ? <>{a.max_score > 0 && <strong>{pct((a.total_score / a.max_score) * 100)}</strong>}<span className="block text-xs text-muted">{num(a.total_score, 2)}/{num(a.max_score, 2)} điểm{a.result_label ? ` · ${a.result_label}` : ""}</span></> : "—"}</td>
                  <td className="whitespace-nowrap text-right">
                    {a && a.status !== "in_progress" ? <Link className="link" href={`/cham/${a.id}`}>{a.status === "submitted" && canGrade ? "Chấm" : "Xem"}</Link>
                      : !a && canManage && s.status !== "draft" ? <ActionButton action={startPaper} fields={{ ticket_id: t.id }} variant="ghost">Nhập bài giấy</ActionButton> : null}
                  </td>
                </tr>))}</tbody>
            </table></TableWrap>
          )}
        </Card>
        <div className="space-y-5">
          {canManage && !closed && (
            <Card title="Phát phiếu dự thi">
              <ActionForm action={issueTickets} className="space-y-3">
                <input type="hidden" name="id" value={id} />
                {s.audience === "student" ? <Field label="Lớp"><select name="class_id" required className="input">{(classes ?? []).map((c: any) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></Field>
                  : <Field label="Giáo viên" hint="Giữ Ctrl hoặc Cmd để chọn nhiều người"><select name="staff_id" multiple size={8} required className="input">{(staff ?? []).map((c: any) => <option key={c.id} value={c.id}>{c.full_name}</option>)}</select></Field>}
                <SubmitButton pendingText="Đang phát phiếu…">Phát phiếu</SubmitButton>
              </ActionForm>
              <p className="mt-3 text-xs text-muted">Mỗi người một mã riêng, không cần tài khoản hay email. Phát lại không đổi mã đã có.</p>
            </Card>
          )}
          {canManage && !closed && (
            <Card title="Thời gian và cách trả điểm">
              <ActionForm action={updateSession} className="space-y-3">
                <input type="hidden" name="id" value={id} />
                <Field label="Mở lúc"><input type="datetime-local" name="opens_at" className="input" defaultValue={toVNLocalInput(s.opens_at)} /></Field>
                <Field label="Đóng lúc"><input type="datetime-local" name="closes_at" className="input" defaultValue={toVNLocalInput(s.closes_at)} /></Field>
                <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="show_result" defaultChecked={s.show_result} className="h-4 w-4 accent-[var(--brand-orange)]" /> Cho thí sinh xem điểm</label>
                <SubmitButton variant="secondary">Lưu</SubmitButton>
              </ActionForm>
            </Card>
          )}
          <Card title="Đề thi"><Link className="link text-sm" href={`/de/${s.exams?.id}`}>{s.exams?.title}</Link></Card>
          <Link href="/ky-thi" className={btn("ghost")}>Danh sách kỳ thi</Link>
        </div>
      </div>
    </>
  );
}
