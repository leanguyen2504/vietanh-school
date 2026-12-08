import { ExternalLink } from "lucide-react";
import { requireModule } from "@/lib/auth";
import { can, PERMS } from "@/lib/roles";
import { staffProfiles } from "@/lib/queries";
import { fmtDate } from "@/lib/format";
import { PUBLIC_SITE, SCHOOL_FANPAGE, SCHOOL_SITE, WEB_CATEGORIES, WEB_POST_STATUS } from "@/lib/admissions";
import { ActionButton, ActionForm, SubmitButton } from "@/components/forms";
import { Alert, Badge, Card, EmptyState, Field, PageHeader, btn } from "@/components/ui";
import { CopyButton } from "@/components/copy-button";
import { deleteWebPost, saveSiteContent, saveWebPost, unpublishWebPost } from "./actions";
import { SITE_CONTENT_KEYS } from "./content-keys";
import { CoverInput, InsertImages } from "./image-upload";

const STATUS_TONE: Record<string, any> = { idea: "neutral", drafting: "info", review: "warning", published: "success" };
const VIEWS = [
  { key: "draft", label: "Chưa đăng" },
  { key: "published", label: "Đã đăng trên web" },
  { key: "all", label: "Tất cả" },
];
const FORMAT_HINT = "Cách một dòng trống để sang đoạn mới. Dòng bắt đầu bằng \"## \" là tiêu đề nhỏ, \"- \" là gạch đầu dòng. Bấm \"Chèn ảnh vào bài\" để thêm ảnh.";

/** Ảnh đầu tiên trong nội dung bài (dòng chỉ có link ảnh) — dùng khi bài chưa chọn ảnh đại diện */
function firstImage(text?: string | null): string | null {
  const IMG = /^(?:https?:\/\/\S+|\/\S+)\.(?:jpe?g|png|webp|gif)(?:\?\S*)?$/i;
  return (text ?? "").split(/\r?\n/).map((l) => l.trim()).find((l) => IMG.test(l)) ?? null;
}

export default async function WebsitePage({ searchParams }: { searchParams: Promise<{ show?: string }> }) {
  const sp = await searchParams;
  const ctx = await requireModule("website");
  const manage = can(ctx.role, PERMS.manageWebsite);
  const view = VIEWS.some((v) => v.key === sp.show) ? sp.show! : "draft";
  let q = ctx.supabase.from("web_posts").select("*, assignee:assignee_id(full_name), creator:created_by(full_name)");
  if (view === "draft") q = q.neq("status", "published");
  if (view === "published") q = q.eq("status", "published");
  const [{ data: posts }, people, { data: contentRows }] = await Promise.all([
    q.order("published_at", { ascending: false, nullsFirst: true }).order("planned_date", { ascending: true, nullsFirst: false }).order("created_at", { ascending: false }).limit(100),
    staffProfiles(ctx),
    ctx.supabase.from("site_content").select("key, value"),
  ]);
  const content = Object.fromEntries((contentRows ?? []).map((r: any) => [r.key, r.value as string]));
  const registerLink = `${PUBLIC_SITE}/tuyen-sinh#dang-ky`;
  const statuses = Object.entries(WEB_POST_STATUS).filter(([k]) => manage || k !== "published");

  const fields = (p?: any) => {
    const taId = `content-${p?.id ?? "new"}`;
    return (
      <>
        {p && <input type="hidden" name="id" value={p.id} />}
        <Field label="Tiêu đề bài *" className="sm:col-span-2"><input name="title" required defaultValue={p?.title} className="input" /></Field>
        <Field label="Chuyên mục">
          <select name="category" defaultValue={p?.category ?? WEB_CATEGORIES[0]} className="input">{WEB_CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select>
        </Field>
        <Field label="Trạng thái" hint={manage ? "Chọn \"Đã đăng\" để bài hiện trên website" : "Gửi \"Chờ duyệt\" để BGH / Văn phòng đăng"}>
          <select name="status" defaultValue={p?.status ?? "drafting"} className="input">{statuses.map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
        </Field>
        <Field label="Ngày dự kiến đăng"><input type="date" name="planned_date" defaultValue={p?.planned_date ?? ""} className="input" /></Field>
        <Field label="Người phụ trách">
          <select name="assignee_id" defaultValue={p?.assignee_id ?? ""} className="input"><option value="">—</option>{people.map((x) => <option key={x.id} value={x.id}>{x.full_name}</option>)}</select>
        </Field>
        <Field label="Ảnh đại diện" hint="Không chọn thì website tự lấy ảnh đầu tiên trong nội dung bài." className="sm:col-span-2"><CoverInput defaultValue={p?.cover_url} /></Field>
        <Field label="Tóm tắt (1–2 câu, hiện ở danh sách tin)" className="sm:col-span-2 lg:col-span-4"><textarea name="summary" rows={2} maxLength={500} defaultValue={p?.summary ?? ""} className="input" /></Field>
        <Field label="Nội dung bài" hint={FORMAT_HINT} className="sm:col-span-2 lg:col-span-4">
          <textarea id={taId} name="content" rows={10} defaultValue={p?.content ?? ""} className="input" />
          <div className="mt-2"><InsertImages targetId={taId} /></div>
        </Field>
        {manage && (
          <label className="flex items-center gap-2 text-sm sm:col-span-2"><input type="checkbox" name="pinned" defaultChecked={!!p?.pinned} /> Ghim lên đầu trang chủ</label>
        )}
      </>
    );
  };

  return (
    <>
      <PageHeader
        title="Truyền thông"
        description="Soạn và đăng tin tức, thông báo, tuyển sinh lên website của trường; sửa nội dung các trang Giới thiệu, Tuyển sinh, Liên hệ."
        actions={<>
          <a href={SCHOOL_SITE} target="_blank" rel="noreferrer" className={btn("secondary")}><ExternalLink className="h-4 w-4" /> Cổng thông tin của Sở</a>
          <a href={PUBLIC_SITE} target="_blank" rel="noreferrer" className={btn("primary")}><ExternalLink className="h-4 w-4" /> Mở website trường</a>
        </>}
      />
      <div className="mb-4">
        <Alert tone="info">
          Bài ở trạng thái &quot;Đã đăng&quot; sẽ hiện trên <a href={PUBLIC_SITE} target="_blank" rel="noreferrer" className="link">website trường</a> sau khoảng 1 phút.
          Giáo viên, tổ trưởng soạn bài và chọn &quot;Chờ duyệt&quot;; Ban Giám hiệu, Văn phòng hoặc Quản trị kiểm tra rồi đăng.
          Cổng thông tin của Sở GD&amp;ĐT vẫn dùng cho các nội dung công khai bắt buộc theo quy định.
        </Alert>
      </div>

      <div className="space-y-4">
        <Card title="Viết bài mới">
          <details>
            <summary className="cursor-pointer font-medium text-brand-dark">+ Soạn bài</summary>
            <ActionForm action={saveWebPost} resetOnSuccess className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">{fields()}<div className="sm:col-span-2 lg:col-span-4"><SubmitButton>Lưu bài</SubmitButton></div></ActionForm>
          </details>
        </Card>

        <Card
          title="Bài viết"
          actions={<div className="flex gap-3 text-sm">{VIEWS.map((v) => (
            <a key={v.key} href={v.key === "draft" ? "/website" : `/website?show=${v.key}`} className={v.key === view ? "font-semibold text-ink" : "link"}>{v.label}</a>
          ))}</div>}
        >
          {!posts?.length ? <EmptyState title={view === "published" ? "Chưa có bài nào trên website" : "Chưa có bài nào"} /> : (
            <ul className="space-y-2">
              {posts.map((p: any) => {
                const published = p.status === "published";
                const canEdit = manage || (!published && (p.created_by === ctx.userId || p.assignee_id === ctx.userId));
                return (
                  <li key={p.id} className="rounded-lg border border-line p-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex min-w-0 items-center gap-3">
                        {(p.cover_url || firstImage(p.content)) && <img src={p.cover_url || firstImage(p.content)!} alt="" className="hidden h-12 w-20 shrink-0 rounded object-cover sm:block" />}
                        <div className="min-w-0">
                          <p className="font-medium text-ink">{p.pinned && "📌 "}{p.title}</p>
                          <p className="text-xs text-muted">
                            {p.category} · {published ? `Đăng ${fmtDate(p.published_at?.slice(0, 10))}` : `Dự kiến ${fmtDate(p.planned_date)}`} · Phụ trách: {p.assignee?.full_name ?? "—"} · Người soạn: {p.creator?.full_name ?? "—"}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        {published && p.slug && <a href={`${PUBLIC_SITE}/tin-tuc/${p.slug}`} target="_blank" rel="noreferrer" className="link text-sm">Xem trên web</a>}
                        {!published && p.published_url && <a href={p.published_url} target="_blank" rel="noreferrer" className="link text-sm">Xem bài</a>}
                        <Badge tone={STATUS_TONE[p.status]}>{WEB_POST_STATUS[p.status]}</Badge>
                      </div>
                    </div>
                    {canEdit && (
                      <details className="mt-2">
                        <summary className="cursor-pointer text-sm text-brand-dark">Sửa / cập nhật</summary>
                        <ActionForm action={saveWebPost} className="mt-2 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">{fields(p)}<div className="sm:col-span-2 lg:col-span-4"><SubmitButton variant="secondary">Lưu</SubmitButton></div></ActionForm>
                        <div className="mt-2 flex flex-wrap gap-2">
                          {published && manage && <ActionButton action={unpublishWebPost} fields={{ id: p.id }} variant="secondary" confirm="Gỡ bài này khỏi website? Bài vẫn được giữ lại ở trạng thái Chờ duyệt.">Gỡ khỏi website</ActionButton>}
                          <ActionButton action={deleteWebPost} fields={{ id: p.id }} variant="ghost" confirm="Xóa hẳn bài này?">Xóa</ActionButton>
                        </div>
                      </details>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </Card>

        {manage && (
          <Card title="Nội dung các trang trên website">
            <p className="mb-3 text-sm text-muted">Ô để trống thì website hiện &quot;đang được cập nhật&quot;. {FORMAT_HINT}</p>
            <ActionForm action={saveSiteContent} className="space-y-3">
              {[...new Set(SITE_CONTENT_KEYS.map((k) => k.group))].map((g) => (
                <details key={g} className="rounded-lg border border-line p-3">
                  <summary className="cursor-pointer font-medium text-ink">Trang {g}</summary>
                  <div className="mt-3 grid gap-3 sm:grid-cols-2">
                    {SITE_CONTENT_KEYS.filter((k) => k.group === g).map((k) => (
                      <Field key={k.key} label={k.label} hint={k.hint} className={k.long ? "sm:col-span-2" : undefined}>
                        {k.key === "hero_image" ? <CoverInput name="hero_image" defaultValue={content[k.key]} label="Chọn ảnh nền" />
                          : k.long ? <textarea name={k.key} rows={8} defaultValue={content[k.key] ?? ""} className="input" />
                          : <input name={k.key} defaultValue={content[k.key] ?? ""} className="input" />}
                      </Field>
                    ))}
                  </div>
                </details>
              ))}
              <SubmitButton>Lưu nội dung trang</SubmitButton>
            </ActionForm>
          </Card>
        )}

        <Card title="Link đăng ký tuyển sinh">
          <p className="mb-3 text-sm text-muted">
            Form đăng ký nằm ở trang Tuyển sinh của website. Phụ huynh điền form thì hồ sơ vào thẳng mục Tuyển sinh (nguồn &quot;Website&quot;) và Văn phòng nhận thông báo ngay.
            Dùng link này cho fanpage, Zalo, tờ rơi.
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <code className="break-all rounded-lg border border-line bg-page px-3 py-2 text-sm">{registerLink}</code>
            <CopyButton text={registerLink} label="Sao chép link" />
            <a href={SCHOOL_FANPAGE} target="_blank" rel="noreferrer" className="link text-sm">Fanpage của trường</a>
          </div>
        </Card>
      </div>
    </>
  );
}
