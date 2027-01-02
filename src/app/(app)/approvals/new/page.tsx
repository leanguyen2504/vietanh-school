import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { requireModule } from "@/lib/auth";
import { APPROVAL_LEVEL, DOC_TYPES, PRIORITY } from "@/lib/labels";
import { ActionForm, SubmitButton } from "@/components/forms";
import { Alert, Card, Field, PageHeader } from "@/components/ui";
import { submitApproval } from "../actions";
import { APPROVAL_FILE_EXT, APPROVAL_FILE_MAX_MB } from "../config";

export default async function NewApprovalPage() {
  const ctx = await requireModule("approvals");
  const { data: levelsRaw, error } = await ctx.supabase.rpc("doc_approval_levels");
  const levels = (Array.isArray(levelsRaw) ? levelsRaw : []) as string[];
  // Mặc định trình tới Hiệu trưởng; từ Hiệu trưởng trở lên thì trình cấp cao nhất
  const defaultFinal = levels.includes("principal") ? "principal" : levels[levels.length - 1];

  return (
    <>
      <Link href="/approvals" className="mb-3 inline-flex items-center gap-1 text-sm text-muted hover:text-ink"><ArrowLeft className="h-4 w-4" /> Trình duyệt văn bản</Link>
      <PageHeader title="Trình văn bản lên cấp trên" description="Văn bản sẽ đi lần lượt qua từng cấp. Mỗi cấp duyệt xong, hệ thống tự chuyển lên cấp tiếp theo và báo cho bạn." />
      {error ? (
        <Alert tone="warning">Chức năng chưa được bật trên cơ sở dữ liệu. Quản trị viên cần chạy tệp <code>supabase/migrations/0013_doc_approvals.sql</code>.</Alert>
      ) : !levels.length ? (
        <Alert tone="info">Bạn đang ở cấp duyệt cao nhất nên không cần trình văn bản lên cấp nào nữa.</Alert>
      ) : (
        <Card>
          <ActionForm action={submitApproval} className="grid gap-4 sm:grid-cols-2">
            <Field label="Tiêu đề văn bản *" className="sm:col-span-2"><input name="title" required maxLength={200} className="input" placeholder="VD: Kế hoạch tổ chức Hội giảng 20/11" /></Field>
            <Field label="Loại văn bản"><select name="doc_type" className="input">{DOC_TYPES.map((t) => <option key={t}>{t}</option>)}</select></Field>
            <Field label="Mức độ"><select name="priority" className="input">{Object.entries(PRIORITY).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Field>
            <Field label="Cần duyệt xong trước ngày"><input type="date" name="due_date" className="input" /></Field>
            <fieldset className="sm:col-span-2">
              <legend className="label">Trình tới cấp nào? *</legend>
              <p className="mb-2 text-xs text-muted">Văn bản đi qua lần lượt các cấp, dừng ở cấp bạn chọn.</p>
              <div className="flex flex-col gap-2">
                {levels.map((l, i) => (
                  <label key={l} className="flex items-center gap-2 text-sm">
                    <input type="radio" name="final_level" value={l} defaultChecked={l === defaultFinal} required />
                    <span>{levels.slice(0, i + 1).map((x) => APPROVAL_LEVEL[x]).join(" → ")}</span>
                  </label>
                ))}
              </div>
            </fieldset>
            <Field label="Nội dung / tóm tắt" className="sm:col-span-2" hint="Có thể dán nội dung ngắn trực tiếp ở đây.">
              <textarea name="summary" rows={5} maxLength={4000} className="input" />
            </Field>
            <Field label="Đường link văn bản (khuyến nghị)" className="sm:col-span-2" hint="Dán link Google Drive / Google Docs. Nhớ bật quyền xem cho người duyệt.">
              <input name="link_url" type="url" maxLength={1000} className="input" placeholder="https://drive.google.com/…" />
            </Field>
            <Field label="Hoặc đính kèm tệp nhỏ" className="sm:col-span-2" hint={`Tối đa ${APPROVAL_FILE_MAX_MB} MB · ${APPROVAL_FILE_EXT.join(", ")}. Tệp lớn hoặc ảnh hãy để trên Drive rồi dán link.`}>
              <input type="file" name="file" accept={APPROVAL_FILE_EXT.map((e) => "." + e).join(",")} className="text-sm" />
            </Field>
            <div className="sm:col-span-2"><SubmitButton pendingText="Đang gửi…">Gửi trình duyệt</SubmitButton></div>
          </ActionForm>
        </Card>
      )}
    </>
  );
}
