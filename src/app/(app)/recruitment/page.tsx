import Link from "next/link";
import clsx from "clsx";
import { ExternalLink } from "lucide-react";
import { requireModule } from "@/lib/auth";
import { fmtDate } from "@/lib/format";
import { PUBLIC_SITE } from "@/lib/admissions";
import { APP_STATUS, APP_STATUS_TONE, YEAR_RE, JOB_CATEGORIES, JOB_LEVELS, JOB_MODES, JOB_STATUS, JOB_STATUS_TONE, JOB_SUBJECTS, JOB_TYPES } from "@/lib/recruitment";
import { ActionButton, ActionForm, SubmitButton } from "@/components/forms";
import { Alert, Badge, Card, EmptyState, Field, PageHeader, btn } from "@/components/ui";
import { deleteApplication, deleteJob, saveJob, updateApplication } from "./actions";

const FORMAT_HINT = "Cách một dòng trống để sang đoạn mới; dòng bắt đầu bằng \"- \" là gạch đầu dòng.";

export default async function RecruitmentPage({ searchParams }: { searchParams: Promise<{ tab?: string; job?: string; st?: string; y?: string }> }) {
  const sp = await searchParams;
  const ctx = await requireModule("recruitment");
  const tab = sp.tab === "applications" ? "applications" : "jobs";
  const [{ data: jobs }, { data: counts }] = await Promise.all([
    ctx.supabase.from("job_postings").select("*").order("status").order("created_at", { ascending: false }).limit(200),
    ctx.supabase.from("job_applications").select("posting_id, status").limit(5000),
  ]);
  const total = new Map<string, number>();
  const fresh = new Map<string, number>();
  for (const a of (counts ?? []) as any[]) {
    total.set(a.posting_id, (total.get(a.posting_id) ?? 0) + 1);
    if (a.status === "new") fresh.set(a.posting_id, (fresh.get(a.posting_id) ?? 0) + 1);
  }
  const newCount = [...fresh.values()].reduce((a, b) => a + b, 0);
  // Năm học: lấy từ danh sách năm học + các năm đã có tin, mới nhất trước
  const yearNames = [...new Set([...ctx.years.map((y) => y.name), ...((jobs ?? []) as any[]).map((j) => j.academic_year).filter(Boolean)])]
    .sort().reverse() as string[];
  const yf = sp.y === "none" ? "none" : sp.y && YEAR_RE.test(sp.y) ? sp.y : "";
  const shownJobs = ((jobs ?? []) as any[]).filter((j) => (!yf ? true : yf === "none" ? !j.academic_year : j.academic_year === yf));
  const jobCountByYear = new Map<string, number>();
  for (const j of (jobs ?? []) as any[]) jobCountByYear.set(j.academic_year ?? "none", (jobCountByYear.get(j.academic_year ?? "none") ?? 0) + 1);

  let apps: any[] = [];
  if (tab === "applications") {
    let q = ctx.supabase.from("job_applications").select("*").order("created_at", { ascending: false }).limit(300);
    if (sp.job && /^[0-9a-f-]{36}$/i.test(sp.job)) q = q.eq("posting_id", sp.job);
    if (sp.st && APP_STATUS[sp.st]) q = q.eq("status", sp.st);
    apps = (await q).data ?? [];
  }

  const jobFields = (j?: any) => (
    <>
      {j && <input type="hidden" name="id" value={j.id} />}
      <Field label="Tên vị trí *" className="sm:col-span-2"><input name="title" required defaultValue={j?.title} placeholder="Ví dụ: Giáo viên Tiếng Anh tiểu học" className="input" /></Field>
      <Field label="Nhóm vị trí">
        <select name="category" defaultValue={j?.category ?? JOB_CATEGORIES[0]} className="input">{JOB_CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select>
      </Field>
      <Field label="Trạng thái" hint={"\"Đang tuyển\" thì tin hiện trên website"}>
        <select name="status" defaultValue={j?.status ?? "draft"} className="input">{Object.entries(JOB_STATUS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
      </Field>
      <Field label="Số lượng"><input name="quantity" type="number" min={1} max={999} defaultValue={j?.quantity ?? ""} className="input" /></Field>
      <Field label="Hình thức">
        <input name="employment_type" list="job-types" defaultValue={j?.employment_type ?? ""} className="input" />
      </Field>
      <Field label="Mức lương"><input name="salary" defaultValue={j?.salary ?? ""} placeholder="Ví dụ: Thỏa thuận" className="input" /></Field>
      <Field label="Năm học" hint="Ví dụ 2027-2028">
        <input name="academic_year" list="job-years" pattern={"\\d{4}-\\d{4}"} defaultValue={j?.academic_year ?? (yf && yf !== "none" ? yf : ctx.year?.name ?? "")} className="input" />
      </Field>
      <Field label="Hạn nộp hồ sơ"><input name="deadline" type="date" defaultValue={j?.deadline ?? ""} className="input" /></Field>
      <Field label="Môn dạy" hint="Để trống nếu không phải vị trí giảng dạy"><input name="subject" list="job-subjects" defaultValue={j?.subject ?? ""} className="input" /></Field>
      <Field label="Cấp học"><input name="school_level" list="job-levels" defaultValue={j?.school_level ?? ""} className="input" /></Field>
      <Field label="Làm việc">
        <select name="work_mode" defaultValue={j?.work_mode ?? "Trực tiếp"} className="input"><option value="">Chưa chọn</option>{JOB_MODES.map((m) => <option key={m}>{m}</option>)}</select>
      </Field>
      <Field label="Nơi làm việc" className="sm:col-span-2 lg:col-span-4"><input name="work_location" defaultValue={j?.work_location ?? ""} className="input" /></Field>
      <Field label="Mô tả công việc" hint={FORMAT_HINT} className="sm:col-span-2"><textarea name="description" rows={6} defaultValue={j?.description ?? ""} className="input" /></Field>
      <Field label="Yêu cầu" className="sm:col-span-2"><textarea name="requirements" rows={6} defaultValue={j?.requirements ?? ""} className="input" /></Field>
      <Field label="Quyền lợi" className="sm:col-span-2"><textarea name="benefits" rows={5} defaultValue={j?.benefits ?? ""} className="input" /></Field>
      <Field label="Cách nộp hồ sơ (ngoài form trên website)" className="sm:col-span-2"><textarea name="how_to_apply" rows={5} defaultValue={j?.how_to_apply ?? ""} placeholder="Ví dụ: nộp trực tiếp tại văn phòng nhà trường, hoặc gửi email…" className="input" /></Field>
    </>
  );

  const tabLink = (key: string, label: string) => (
    <Link
      href={key === "jobs" ? "/recruitment" : "/recruitment?tab=applications"}
      aria-current={tab === key ? "page" : undefined}
      className={clsx("-mb-px whitespace-nowrap border-b-2 px-3 py-2 text-sm font-medium", tab === key ? "border-brand text-brand-dark" : "border-transparent text-muted hover:text-ink")}
    >
      {label}
    </Link>
  );

  return (
    <>
      <PageHeader
        title="Tuyển dụng"
        description="Đăng tin tuyển dụng lên website trường và theo dõi hồ sơ ứng viên."
        actions={<a href={`${PUBLIC_SITE}/tuyen-dung`} target="_blank" rel="noreferrer" className={btn("secondary")}><ExternalLink className="h-4 w-4" /> Xem trang Tuyển dụng</a>}
      />
      <datalist id="job-types">{JOB_TYPES.map((t) => <option key={t} value={t} />)}</datalist>
      <datalist id="job-subjects">{JOB_SUBJECTS.map((t) => <option key={t} value={t} />)}</datalist>
      <datalist id="job-years">{yearNames.map((t) => <option key={t} value={t} />)}</datalist>
      <datalist id="job-levels">{JOB_LEVELS.map((t) => <option key={t} value={t} />)}</datalist>
      <nav className="mb-5 flex gap-1 border-b border-line">
        {tabLink("jobs", "Tin tuyển dụng")}
        {tabLink("applications", `Hồ sơ ứng viên${newCount ? ` (${newCount} mới)` : ""}`)}
      </nav>

      {tab === "jobs" ? (
        <div className="space-y-4">
          <Alert tone="info">Tin ở trạng thái &quot;Đang tuyển&quot; hiện trên website, ứng viên nộp hồ sơ qua form ngay dưới tin. Qua hạn nộp hồ sơ, tin tự ẩn khỏi danh sách. Tin &quot;Bản nháp / chờ duyệt&quot; chưa hiện trên website: Ban Giám hiệu hoặc Chủ đầu tư duyệt xong thì đổi sang &quot;Đang tuyển&quot;.</Alert>
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <span className="font-medium text-muted">Năm học:</span>
            {[["", `Tất cả (${jobs?.length ?? 0})`], ...yearNames.map((y) => [y, `${y} (${jobCountByYear.get(y) ?? 0})`]), ...(jobCountByYear.get("none") ? [["none", `Chưa gắn năm (${jobCountByYear.get("none")})`]] : [])].map(([k, label]) => (
              <Link key={k || "all"} href={k ? `/recruitment?y=${k}` : "/recruitment"} aria-current={yf === k ? "page" : undefined}
                className={clsx("rounded-full px-3 py-1 font-medium", yf === k ? "bg-brand text-white" : "bg-page text-muted hover:text-ink")}>{label}</Link>
            ))}
          </div>
          <Card title="Đăng tin mới">
            <details>
              <summary className="cursor-pointer font-medium text-brand-dark">+ Soạn tin tuyển dụng</summary>
              <ActionForm action={saveJob} resetOnSuccess className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">{jobFields()}<div className="sm:col-span-2 lg:col-span-4"><SubmitButton>Lưu tin</SubmitButton></div></ActionForm>
            </details>
          </Card>
          <Card title="Các tin tuyển dụng">
            {!shownJobs.length ? <EmptyState title="Chưa có tin tuyển dụng nào" /> : (
              <ul className="space-y-2">
                {shownJobs.map((j: any) => (
                  <li key={j.id} className="rounded-lg border border-line p-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="font-medium text-ink">{j.title}</p>
                        <p className="text-xs text-muted">
                          {j.academic_year ? `Năm học ${j.academic_year} · ` : ""}{j.school_level ? `${j.school_level} · ` : ""}{j.category}{j.quantity ? ` · ${j.quantity} người` : ""} · Hạn {j.deadline ? fmtDate(j.deadline) : "không đặt"}
                          {" · "}<Link href={`/recruitment?tab=applications&job=${j.id}`} className="link">{total.get(j.id) ?? 0} hồ sơ{fresh.get(j.id) ? ` (${fresh.get(j.id)} mới)` : ""}</Link>
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        {j.slug && j.status !== "draft" && <a href={`${PUBLIC_SITE}/tuyen-dung/${j.slug}`} target="_blank" rel="noreferrer" className="link text-sm">Xem trên web</a>}
                        <Badge tone={JOB_STATUS_TONE[j.status]}>{JOB_STATUS[j.status]}</Badge>
                      </div>
                    </div>
                    <details className="mt-2">
                      <summary className="cursor-pointer text-sm text-brand-dark">Sửa / cập nhật</summary>
                      <ActionForm action={saveJob} className="mt-2 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">{jobFields(j)}<div className="sm:col-span-2 lg:col-span-4"><SubmitButton variant="secondary">Lưu</SubmitButton></div></ActionForm>
                      <div className="mt-2"><ActionButton action={deleteJob} fields={{ id: j.id }} variant="ghost" confirm="Xóa tin tuyển dụng này? Nếu chỉ muốn ngừng nhận hồ sơ, hãy chọn trạng thái Đã đóng.">Xóa tin</ActionButton></div>
                    </details>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      ) : (
        <Card
          title="Hồ sơ ứng viên"
          actions={
            <form className="flex flex-wrap gap-2" action="/recruitment">
              <input type="hidden" name="tab" value="applications" />
              <select name="job" defaultValue={sp.job ?? ""} className="input w-auto"><option value="">Mọi vị trí</option>{(jobs ?? []).map((j: any) => <option key={j.id} value={j.id}>{j.title}</option>)}</select>
              <select name="st" defaultValue={sp.st ?? ""} className="input w-auto"><option value="">Mọi trạng thái</option>{Object.entries(APP_STATUS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
              <button className={btn("secondary")}>Lọc</button>
            </form>
          }
        >
          {!apps.length ? <EmptyState title="Chưa có hồ sơ" description="Hồ sơ ứng viên nộp trên website sẽ hiện ở đây." /> : (
            <ul className="space-y-2">
              {apps.map((a) => (
                <li key={a.id} className="rounded-lg border border-line p-3">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-medium text-ink">{a.full_name} <span className="font-normal text-muted">· {a.position_title}</span></p>
                      <p className="text-sm text-muted">
                        <a href={`tel:${a.phone}`} className="link">{a.phone}</a>
                        {a.email && <> · <a href={`mailto:${a.email}`} className="link">{a.email}</a></>}
                        {a.date_of_birth && <> · Sinh {fmtDate(a.date_of_birth)}</>}
                        {" · "}Nộp {fmtDate(a.created_at.slice(0, 10))}
                      </p>
                      {a.experience && <p className="mt-1 whitespace-pre-wrap text-sm text-ink">{a.experience}</p>}
                      {a.cv_url && <a href={a.cv_url} target="_blank" rel="noreferrer" className="link text-sm">Mở CV</a>}
                    </div>
                    <Badge tone={APP_STATUS_TONE[a.status]}>{APP_STATUS[a.status]}</Badge>
                  </div>
                  <details className="mt-2">
                    <summary className="cursor-pointer text-sm text-brand-dark">Cập nhật / ghi chú</summary>
                    <ActionForm action={updateApplication} className="mt-2 grid gap-3 sm:grid-cols-3">
                      <input type="hidden" name="id" value={a.id} />
                      <Field label="Trạng thái">
                        <select name="status" defaultValue={a.status} className="input">{Object.entries(APP_STATUS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
                      </Field>
                      <Field label="Ghi chú nội bộ" className="sm:col-span-2"><input name="staff_note" defaultValue={a.staff_note ?? ""} className="input" /></Field>
                      <div className="sm:col-span-3"><SubmitButton variant="secondary">Lưu</SubmitButton></div>
                    </ActionForm>
                    <div className="mt-2"><ActionButton action={deleteApplication} fields={{ id: a.id }} variant="ghost" confirm="Xóa hẳn hồ sơ này?">Xóa hồ sơ</ActionButton></div>
                  </details>
                  {a.staff_note && <p className="mt-1 text-xs text-muted">Ghi chú: {a.staff_note}</p>}
                </li>
              ))}
            </ul>
          )}
        </Card>
      )}
    </>
  );
}
