import Link from "next/link";
import { Link2, Paperclip } from "lucide-react";
import { requireModule } from "@/lib/auth";
import { can } from "@/lib/roles";
import { fmtDate, fmtDateTime } from "@/lib/format";
import { PRIORITY } from "@/lib/labels";
import { Alert, Badge, Card, EmptyState, PageHeader, TableWrap, btn } from "@/components/ui";
import { ApprovalStatus, ApprovalTabs, ChainProgress } from "./ui";

const COLS = "id, title, doc_type, priority, due_date, status, step, chain, link_url, file_name, created_at, updated_at, submitter:submitter_id(full_name), departments(name)";

export default async function ApprovalsPage({ searchParams }: { searchParams: Promise<{ tab?: string; status?: string }> }) {
  const sp = await searchParams;
  const ctx = await requireModule("approvals");
  const isApprover = can(ctx.role, ["head", "principal"]);
  // Quản trị hệ thống xem mọi văn bản như Chủ đầu tư (chỉ xem, không duyệt)
  const seesAll = can(ctx.role, ["head", "principal", "admin"]);

  const inboxRes = isApprover ? await ctx.supabase.rpc("doc_approval_inbox").select(COLS).limit(200) : { data: [], error: null };
  const inbox = (inboxRes.data ?? []) as any[];
  const tab = sp.tab === "mine" || sp.tab === "all" || sp.tab === "inbox" ? sp.tab : isApprover && inbox.length ? "inbox" : "mine";

  let rows: any[] = [];
  let error = inboxRes.error as { message: string; code?: string } | null;
  if (tab === "inbox") rows = inbox;
  else {
    let q = ctx.supabase.from("doc_approvals").select(COLS);
    if (tab === "mine" || !seesAll) q = q.eq("submitter_id", ctx.userId);
    if (sp.status) q = q.eq("status", sp.status);
    const r = await q.order("updated_at", { ascending: false }).limit(200);
    rows = r.data ?? [];
    error = r.error;
  }
  const notInstalled = error && (error.code === "42P01" || error.code === "PGRST202" || error.code === "PGRST205" || /does not exist|schema cache/i.test(error.message));

  return (
    <>
      <PageHeader
        title="Trình duyệt văn bản"
        description="Cán bộ trình văn bản lên cấp trên: Tổ trưởng / Trưởng bộ phận → Hiệu trưởng → Giám đốc → Chủ đầu tư. Mỗi cấp duyệt xong sẽ tự chuyển lên cấp tiếp theo cho đến cấp cuối cùng."
      />
      <ApprovalTabs current={tab} inbox={inbox.length} showInbox={isApprover} showAll={seesAll} />
      {notInstalled ? (
        <Alert tone="warning">Chức năng chưa được bật trên cơ sở dữ liệu. Quản trị viên cần chạy tệp <code>supabase/migrations/0013_doc_approvals.sql</code> trong Supabase → SQL Editor.</Alert>
      ) : error ? (
        <Alert tone="danger">Không tải được: {error.message}</Alert>
      ) : (
        <Card>
          {tab !== "inbox" && (
            <form className="mb-3 flex flex-wrap gap-2">
              <input type="hidden" name="tab" value={tab} />
              <select name="status" defaultValue={sp.status ?? ""} className="input max-w-xs" aria-label="Trạng thái">
                <option value="">Mọi trạng thái</option>
                <option value="pending">Đang chờ duyệt</option>
                <option value="returned">Bị trả lại để sửa</option>
                <option value="approved">Đã duyệt</option>
                <option value="rejected">Không duyệt</option>
                <option value="withdrawn">Đã rút lại</option>
              </select>
              <button className={btn("secondary")}>Lọc</button>
            </form>
          )}
          {!rows.length ? (
            <EmptyState
              title={tab === "inbox" ? "Không có văn bản nào chờ bạn duyệt" : "Chưa có văn bản"}
              description={tab === "mine" ? "Bấm “Trình văn bản” để gửi văn bản lên cấp trên duyệt." : undefined}
            />
          ) : (
            <TableWrap>
              <table className="table">
                <thead><tr><th>Văn bản</th><th>Người gửi</th><th>Các cấp duyệt</th><th>Trạng thái</th><th>Cập nhật</th></tr></thead>
                <tbody>
                  {rows.map((a) => (
                    <tr key={a.id}>
                      <td>
                        <Link href={`/approvals/${a.id}`} className="link font-medium">{a.title}</Link>
                        <p className="flex flex-wrap items-center gap-1.5 text-xs text-muted">
                          {a.doc_type}
                          {a.priority !== "normal" && <Badge tone={a.priority === "urgent" ? "danger" : "warning"}>{PRIORITY[a.priority]}</Badge>}
                          {a.link_url && <Link2 className="h-3 w-3" aria-label="Có đường link" />}
                          {a.file_name && <Paperclip className="h-3 w-3" aria-label="Có tệp đính kèm" />}
                          {a.due_date && <span>· Cần xong trước {fmtDate(a.due_date)}</span>}
                        </p>
                      </td>
                      <td>{a.submitter?.full_name ?? "—"}<p className="text-xs text-muted">{a.departments?.name ?? ""}</p></td>
                      <td><ChainProgress chain={a.chain} step={a.step} status={a.status} compact /></td>
                      <td><ApprovalStatus status={a.status} step={a.step} chain={a.chain} /></td>
                      <td className="whitespace-nowrap text-sm">{fmtDateTime(a.updated_at ?? a.created_at)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </TableWrap>
          )}
        </Card>
      )}
    </>
  );
}
