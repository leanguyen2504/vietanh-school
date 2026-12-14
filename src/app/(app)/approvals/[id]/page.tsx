import { isOwnerLike } from "@/lib/roles";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ExternalLink, Paperclip } from "lucide-react";
import { requireModule } from "@/lib/auth";
import { fmtDate, fmtDateTime } from "@/lib/format";
import { APPROVAL_ACTION, APPROVAL_LEVEL, PRIORITY } from "@/lib/labels";
import { ActionButton, ActionForm, SubmitButton } from "@/components/forms";
import { Alert, Badge, Card, Field, PageHeader } from "@/components/ui";
import { actOnApproval, deleteApproval, resubmitApproval, withdrawApproval } from "../actions";
import { APPROVAL_FILE_EXT, APPROVAL_FILE_MAX_MB } from "../config";
import { ApprovalStatus, ChainProgress } from "../ui";

const size = (b?: number) => (!b ? "" : b > 1048576 ? `${(b / 1048576).toFixed(1)} MB` : `${Math.ceil(b / 1024)} KB`);

export default async function ApprovalDetail({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ sent?: string }> }) {
  const { id } = await params;
  const sp = await searchParams;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const ctx = await requireModule("approvals");
  const { data: a } = await ctx.supabase
    .from("doc_approvals")
    .select("*, submitter:submitter_id(full_name, email), departments(name)")
    .eq("id", id)
    .maybeSingle();
  if (!a) notFound();
  const { data: steps } = await ctx.supabase
    .from("doc_approval_steps")
    .select("id, level, action, note, created_at, actor:actor_id(full_name)")
    .eq("approval_id", id)
    .order("created_at", { ascending: true });

  const chain = a.chain as string[];
  const level = chain[a.step - 1];
  const isMine = a.submitter_id === ctx.userId;
  // Giống hàm app.doc_can_act_level trong database (database vẫn kiểm tra lại khi bấm)
  const canAct =
    a.status === "pending" && !isMine &&
    ((level === "head" && ctx.role === "head" && !!ctx.departmentId && ctx.departmentId === a.department_id) ||
      (level === "principal" && (ctx.role === "principal" || isOwnerLike(ctx.role))) ||
      (level === "owner" && isOwnerLike(ctx.role)));
  const isLast = a.step === chain.length;

  return (
    <>
      <Link href="/approvals" className="mb-3 inline-flex items-center gap-1 text-sm text-muted hover:text-ink"><ArrowLeft className="h-4 w-4" /> Trình duyệt văn bản</Link>
      <PageHeader title={a.title} actions={<ApprovalStatus status={a.status} step={a.step} chain={chain} />} />
      {sp.sent && <div className="mb-4"><Alert tone="success">Đã gửi. {APPROVAL_LEVEL[chain[0]]} sẽ nhận được thông báo để duyệt.</Alert></div>}
      <div className="grid gap-4 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          <Card title="Tiến trình duyệt">
            <ChainProgress chain={chain} step={a.step} status={a.status} />
            {a.status === "pending" && <p className="mt-2 text-sm text-muted">Đang chờ: <span className="font-medium text-ink">{APPROVAL_LEVEL[level]}</span> (cấp {a.step}/{chain.length})</p>}
          </Card>
          <Card title="Nội dung văn bản">
            {a.summary ? <p className="whitespace-pre-wrap text-sm">{a.summary}</p> : <p className="text-sm text-muted">Không có nội dung tóm tắt.</p>}
            <div className="mt-3 space-y-2 text-sm">
              {a.link_url && (
                <p><a href={a.link_url} target="_blank" rel="noopener noreferrer" className="link inline-flex items-center gap-1"><ExternalLink className="h-4 w-4" />Mở văn bản (đường link)</a></p>
              )}
              {a.file_path && (
                <p><a href={`/api/files/approval/${a.id}`} className="link inline-flex items-center gap-1"><Paperclip className="h-4 w-4" />{a.file_name}</a> <span className="text-muted">{size(a.file_size)}</span></p>
              )}
            </div>
          </Card>

          {canAct && (
            <Card title={`Ý kiến của ${APPROVAL_LEVEL[level]}`}>
              <ActionForm action={actOnApproval} className="space-y-3">
                <input type="hidden" name="id" value={a.id} />
                <Field label="Ý kiến / lý do" hint="Bắt buộc khi trả lại hoặc không duyệt."><textarea name="note" rows={3} maxLength={2000} className="input" /></Field>
                <div className="flex flex-wrap gap-2">
                  <SubmitButton name="decision" value="approve" pendingText="Đang xử lý…">{isLast ? "Duyệt (cấp cuối)" : "Duyệt và chuyển lên cấp trên"}</SubmitButton>
                  <SubmitButton name="decision" value="return" variant="secondary" pendingText="Đang xử lý…">Trả lại để sửa</SubmitButton>
                  <SubmitButton name="decision" value="reject" variant="danger" pendingText="Đang xử lý…">Không duyệt</SubmitButton>
                </div>
              </ActionForm>
            </Card>
          )}

          {isMine && a.status === "returned" && (
            <Card title="Sửa và gửi lại">
              <ActionForm action={resubmitApproval} className="grid gap-3">
                <input type="hidden" name="id" value={a.id} />
                <Field label="Tiêu đề *"><input name="title" defaultValue={a.title} required maxLength={200} className="input" /></Field>
                <Field label="Nội dung / tóm tắt"><textarea name="summary" defaultValue={a.summary ?? ""} rows={5} maxLength={4000} className="input" /></Field>
                <Field label="Đường link văn bản"><input name="link_url" type="url" defaultValue={a.link_url ?? ""} maxLength={1000} className="input" /></Field>
                <Field label={a.file_path ? "Thay tệp đính kèm (bỏ trống để giữ tệp cũ)" : "Đính kèm tệp nhỏ"} hint={`Tối đa ${APPROVAL_FILE_MAX_MB} MB · ${APPROVAL_FILE_EXT.join(", ")}`}>
                  <input type="file" name="file" accept={APPROVAL_FILE_EXT.map((e) => "." + e).join(",")} className="text-sm" />
                </Field>
                <Field label="Ghi chú cho người duyệt"><input name="note" maxLength={2000} className="input" placeholder="VD: Đã sửa theo góp ý" /></Field>
                <div><SubmitButton pendingText="Đang gửi…">Gửi lại từ cấp đầu</SubmitButton></div>
              </ActionForm>
            </Card>
          )}

          <Card title="Nhật ký duyệt">
            <ol className="space-y-3 border-l-2 border-line pl-4">
              {(steps ?? []).map((s: any) => (
                <li key={s.id} className="relative text-sm">
                  <span
                    className={`absolute -left-[1.4rem] top-1 h-2.5 w-2.5 rounded-full ${s.action === "approve" ? "bg-success" : s.action === "reject" ? "bg-danger" : s.action === "return" ? "bg-warning" : "bg-brand"}`}
                    aria-hidden
                  />
                  <p>
                    <span className="font-medium">{s.actor?.full_name ?? "—"}</span>{" "}
                    <span className="text-muted">{APPROVAL_ACTION[s.action] ?? s.action}{s.level ? ` · ${APPROVAL_LEVEL[s.level]}` : ""}</span>
                  </p>
                  {s.note && <p className="whitespace-pre-wrap">{s.note}</p>}
                  <p className="text-xs text-muted">{fmtDateTime(s.created_at)}</p>
                </li>
              ))}
            </ol>
          </Card>
        </div>
        <div className="space-y-4">
          <Card title="Thông tin">
            <dl className="space-y-2 text-sm">
              <div><dt className="text-muted">Người gửi</dt><dd>{(a as any).submitter?.full_name ?? (a as any).submitter?.email ?? "—"}</dd></div>
              <div><dt className="text-muted">Tổ / bộ phận</dt><dd>{(a as any).departments?.name ?? "—"}</dd></div>
              <div><dt className="text-muted">Loại văn bản</dt><dd>{a.doc_type}</dd></div>
              <div><dt className="text-muted">Mức độ</dt><dd>{a.priority === "normal" ? PRIORITY.normal : <Badge tone={a.priority === "urgent" ? "danger" : "warning"}>{PRIORITY[a.priority]}</Badge>}</dd></div>
              {a.due_date && <div><dt className="text-muted">Cần duyệt xong trước</dt><dd>{fmtDate(a.due_date)}</dd></div>}
              <div><dt className="text-muted">Gửi lúc</dt><dd>{fmtDateTime(a.created_at)}</dd></div>
              {a.decided_at && <div><dt className="text-muted">Kết thúc lúc</dt><dd>{fmtDateTime(a.decided_at)}</dd></div>}
            </dl>
          </Card>
          {isMine && (a.status === "pending" || a.status === "returned") && (
            <ActionButton action={withdrawApproval} fields={{ id: a.id }} variant="ghost" confirm="Rút lại văn bản này? Người duyệt sẽ không xử lý nữa.">Rút lại văn bản</ActionButton>
          )}
          {isMine && a.status === "withdrawn" && (
            <ActionButton action={deleteApproval} fields={{ id: a.id }} variant="ghost" confirm="Xóa vĩnh viễn văn bản đã rút lại (kể cả tệp đính kèm)?">Xóa văn bản</ActionButton>
          )}
        </div>
      </div>
    </>
  );
}
