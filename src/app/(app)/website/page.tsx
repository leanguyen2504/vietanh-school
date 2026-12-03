import { ExternalLink } from "lucide-react";
import { requireModule } from "@/lib/auth";
import { can, PERMS } from "@/lib/roles";
import { staffProfiles } from "@/lib/queries";
import { fmtDate } from "@/lib/format";
import { referralLink, SCHOOL_FANPAGE, SCHOOL_SITE, SCHOOL_SITE_ADMIN, WEB_CATEGORIES, WEB_POST_STATUS } from "@/lib/admissions";
import { latestPosts, SITE_CATEGORIES } from "@/lib/school-site";
import { ActionButton, ActionForm, SubmitButton } from "@/components/forms";
import { Alert, Badge, Card, EmptyState, Field, PageHeader, btn } from "@/components/ui";
import { CopyButton } from "@/components/copy-button";
import { deleteWebPost, saveWebPost } from "./actions";

const STATUS_TONE: Record<string, any> = { idea: "neutral", drafting: "info", review: "warning", published: "success" };

export default async function WebsitePage({ searchParams }: { searchParams: Promise<{ show?: string }> }) {
  const sp = await searchParams;
  const ctx = await requireModule("website");
  const manage = can(ctx.role, PERMS.manageWebsite);
  const showDone = sp.show === "all";
  let q = ctx.supabase.from("web_posts").select("*, assignee:assignee_id(full_name), creator:created_by(full_name)");
  if (!showDone) q = q.neq("status", "published");
  const [{ data: posts }, people, ...cats] = await Promise.all([
    q.order("planned_date", { ascending: true, nullsFirst: false }).order("created_at", { ascending: false }).limit(100),
    staffProfiles(ctx),
    ...SITE_CATEGORIES.map((c) => latestPosts(c.path, 5)),
  ]);
  const registerLink = referralLink(null) + "?src=website";

  const fields = (p?: any) => (
    <>
      {p && <input type="hidden" name="id" value={p.id} />}
      <Field label="Tiêu đề bài *" className="sm:col-span-2"><input name="title" required defaultValue={p?.title} className="input" /></Field>
      <Field label="Chuyên mục">
        <select name="category" defaultValue={p?.category ?? WEB_CATEGORIES[0]} className="input">{WEB_CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select>
      </Field>
      <Field label="Ngày dự kiến đăng"><input type="date" name="planned_date" defaultValue={p?.planned_date ?? ""} className="input" /></Field>
      <Field label="Người phụ trách">
        <select name="assignee_id" defaultValue={p?.assignee_id ?? ""} className="input"><option value="">—</option>{people.map((x) => <option key={x.id} value={x.id}>{x.full_name}</option>)}</select>
      </Field>
      <Field label="Trạng thái">
        <select name="status" defaultValue={p?.status ?? "idea"} className="input">{Object.entries(WEB_POST_STATUS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
      </Field>
      <Field label="Link bài sau khi đăng" className="sm:col-span-2"><input name="published_url" defaultValue={p?.published_url ?? ""} placeholder={`${SCHOOL_SITE}/…`} className="input" /></Field>
      <Field label="Nội dung / ý chính, link ảnh" className="sm:col-span-2 lg:col-span-4"><textarea name="content" rows={4} defaultValue={p?.content ?? ""} className="input" /></Field>
    </>
  );

  return (
    <>
      <PageHeader
        title="Website trường"
        description="Lên kế hoạch bài đăng, theo dõi bài đã đăng trên website chính và lấy link đăng ký tuyển sinh để gắn lên website."
        actions={<>
          <a href={SCHOOL_SITE} target="_blank" rel="noreferrer" className={btn("secondary")}><ExternalLink className="h-4 w-4" /> Mở website</a>
          <a href={SCHOOL_SITE_ADMIN} target="_blank" rel="noreferrer" className={btn("primary")}><ExternalLink className="h-4 w-4" /> Trang quản trị để đăng bài</a>
        </>}
      />
      <div className="mb-4">
        <Alert tone="info">
          Website trường chạy trên Cổng thông tin do Sở GD&amp;ĐT Hải Phòng cung cấp, không cho phần mềm khác đăng bài thay. Cách làm: lên kế hoạch và soạn ý ở đây,
          đăng bài trên trang quản trị của Sở bằng tài khoản của trường, rồi dán link bài đã đăng vào đây để đánh dấu &quot;Đã đăng&quot;.
        </Alert>
      </div>

      <div className="space-y-4">
        <Card title="Link đăng ký tuyển sinh để gắn lên website và fanpage">
          <p className="mb-3 text-sm text-muted">
            Trên trang quản trị website, thêm nút hoặc banner &quot;Đăng ký tuyển sinh&quot; trỏ tới link dưới đây (ví dụ cuối bài Thông báo tuyển sinh).
            Phụ huynh điền form thì hồ sơ vào thẳng mục Tuyển sinh và Văn phòng nhận thông báo ngay.
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <code className="rounded-lg border border-line bg-page px-3 py-2 text-sm">{registerLink}</code>
            <CopyButton text={registerLink} label="Sao chép link" />
            <a href={SCHOOL_FANPAGE} target="_blank" rel="noreferrer" className="link text-sm">Fanpage của trường</a>
          </div>
        </Card>

        <Card title="Kế hoạch đăng bài" actions={<a className="link text-sm" href={showDone ? "/website" : "/website?show=all"}>{showDone ? "Ẩn bài đã đăng" : "Xem cả bài đã đăng"}</a>}>
          <details className="mb-4">
            <summary className="cursor-pointer font-medium text-brand-dark">+ Thêm bài vào kế hoạch</summary>
            <ActionForm action={saveWebPost} resetOnSuccess className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">{fields()}<div><SubmitButton>Thêm</SubmitButton></div></ActionForm>
          </details>
          {!posts?.length ? <EmptyState title="Chưa có bài nào trong kế hoạch" /> : (
            <ul className="space-y-2">
              {posts.map((p: any) => {
                const canEdit = manage || p.created_by === ctx.userId || p.assignee_id === ctx.userId;
                return (
                  <li key={p.id} className="rounded-lg border border-line p-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="font-medium text-ink">{p.title}</p>
                        <p className="text-xs text-muted">{p.category} · Dự kiến {fmtDate(p.planned_date)} · Phụ trách: {p.assignee?.full_name ?? "—"} · Đề xuất: {p.creator?.full_name ?? "—"}</p>
                      </div>
                      <div className="flex items-center gap-2">
                        {p.published_url && <a href={p.published_url} target="_blank" rel="noreferrer" className="link text-sm">Xem bài</a>}
                        <Badge tone={STATUS_TONE[p.status]}>{WEB_POST_STATUS[p.status]}</Badge>
                      </div>
                    </div>
                    {canEdit && (
                      <details className="mt-2">
                        <summary className="cursor-pointer text-sm text-brand-dark">Sửa / cập nhật</summary>
                        <ActionForm action={saveWebPost} className="mt-2 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">{fields(p)}<div className="flex gap-2"><SubmitButton variant="secondary">Lưu</SubmitButton></div></ActionForm>
                        <div className="mt-2"><ActionButton action={deleteWebPost} fields={{ id: p.id }} variant="ghost" confirm="Xóa bài này khỏi kế hoạch?">Xóa</ActionButton></div>
                      </details>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </Card>

        <Card title="Bài mới trên website" actions={<span className="text-xs text-muted">Cập nhật mỗi giờ</span>}>
          <div className="grid gap-4 md:grid-cols-2">
            {SITE_CATEGORIES.map((c, i) => {
              const r = cats[i] as Awaited<ReturnType<typeof latestPosts>>;
              return (
                <div key={c.key}>
                  <div className="mb-2 flex items-center justify-between">
                    <h3 className="font-semibold text-ink">{c.label}</h3>
                    <a href={SCHOOL_SITE + c.path} target="_blank" rel="noreferrer" className="link text-xs">Xem tất cả</a>
                  </div>
                  {!r.ok ? <p className="text-sm text-muted">Chưa đọc được website lúc này.</p> : !r.posts.length ? <p className="text-sm text-muted">Chưa có bài.</p> : (
                    <ul className="space-y-1.5 text-sm">
                      {r.posts.map((p) => (
                        <li key={p.url} className="flex gap-2">
                          <span className="w-20 shrink-0 text-muted">{p.date ? fmtDate(p.date.slice(0, 10)) : ""}</span>
                          <a href={p.url} target="_blank" rel="noreferrer" className="link line-clamp-2">{p.title}</a>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              );
            })}
          </div>
        </Card>
      </div>
    </>
  );
}
