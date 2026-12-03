import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { requireAdmissions } from "@/lib/auth";
import { classesForYear } from "@/lib/queries";
import { fmtDate, fmtDateTime, todayVN } from "@/lib/format";
import { GENDER } from "@/lib/labels";
import {
  ACTIVITY_KINDS, admissionPeople, admissionsPerms, CREDIT_ROLE, fmtCount, gradeOptions, programOptions, SOURCES, STAGE_LABEL, STAGE_TONE, STAGES, staffOptions,
} from "@/lib/admissions";
import { ActionButton, ActionForm, SubmitButton } from "@/components/forms";
import { Alert, Badge, Card, EmptyState, Field, PageHeader } from "@/components/ui";
import { LeadForm } from "../../lead-form";
import { addActivity, changeStage, confirmCredits, deleteCredit, deleteLead, enrollLead, saveCredit } from "../../actions";

export default async function LeadDetail({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ created?: string }> }) {
  const { id } = await params;
  const sp = await searchParams;
  const ctx = await requireAdmissions();
  const perms = admissionsPerms(ctx);
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const { data: l } = await ctx.supabase
    .from("admission_leads")
    .select("*, owner:owner_id(full_name), referrer:referrer_staff_id(full_name), grade:grade_id(name), program:program_id(name), creator:created_by(full_name), year:academic_year_id(name)")
    .eq("id", id)
    .maybeSingle();
  if (!l) notFound();
  const canEdit = perms.manage || l.owner_id === ctx.userId || l.created_by === ctx.userId;
  const [{ data: acts }, { data: credits }, grades, programs, people, staff, classes] = await Promise.all([
    ctx.supabase.from("admission_activities").select("id, kind, content, created_at, author:created_by(full_name)").eq("lead_id", id).order("created_at", { ascending: false }),
    ctx.supabase.from("admission_credits").select("id, role, percent, confirmed_at, finance_entry_id, staff_id, staff:staff_id(full_name)").eq("lead_id", id).order("role"),
    gradeOptions(ctx), programOptions(ctx, false), perms.manage ? admissionPeople(ctx) : Promise.resolve([]), perms.manage ? staffOptions(ctx) : Promise.resolve([]),
    perms.manage && l.stage !== "enrolled" ? classesForYear(ctx, { onlyActive: true }) : Promise.resolve([]),
  ]);
  const creditTotal = (credits ?? []).reduce((s: number, c: any) => s + Number(c.percent), 0);
  const allConfirmed = !!credits?.length && credits.every((c: any) => c.confirmed_at);
  const years = ctx.years.filter((y) => y.status === "active" || y.status === "draft" || y.id === l.academic_year_id);
  const suggestedClasses = l.grade_id ? classes.filter((c) => c.grade_id === l.grade_id) : classes;

  const info: [string, React.ReactNode][] = [
    ["Ngày sinh", fmtDate(l.date_of_birth)],
    ["Giới tính", l.gender ? GENDER[l.gender] : "—"],
    ["Khối / chương trình", [l.grade?.name, l.program?.name].filter(Boolean).join(" · ") || "—"],
    ["Năm học dự kiến", l.year?.name ?? "—"],
    ["Trường đang học", l.previous_school ?? "—"],
    ["Phụ huynh", [l.parent_name, l.parent_relationship && `(${l.parent_relationship})`].filter(Boolean).join(" ") || "—"],
    ["Điện thoại / Zalo", l.parent_phone ? <a className="link" href={`tel:${l.parent_phone}`}>{l.parent_phone}</a> : "—"],
    ["Email", l.parent_email ?? "—"],
    ["Địa chỉ", l.address ?? "—"],
    ["Nguồn", SOURCES[l.source]],
    ["Người giới thiệu", [l.referrer?.full_name, l.referrer_name && `${l.referrer_name}${l.referrer_phone ? ` (${l.referrer_phone})` : ""}`].filter(Boolean).join(" + ") || "—"],
    ["Người phụ trách tư vấn", l.owner?.full_name ?? "Chưa giao"],
    ["Hẹn gọi lại", fmtDate(l.next_follow_up)],
    ["Người tạo hồ sơ", l.creator?.full_name ?? "Phụ huynh tự đăng ký"],
    ["Ngày tạo", fmtDateTime(l.created_at)],
    ["Ghi chú", l.note ?? "—"],
  ];

  return (
    <>
      <Link href="/admissions/leads" className="mb-3 inline-flex items-center gap-1 text-sm text-muted hover:text-ink"><ArrowLeft className="h-4 w-4" /> Hồ sơ tuyển sinh</Link>
      <PageHeader
        title={l.student_name}
        description={`${SOURCES[l.source]}${l.grade?.name ? ` · ${l.grade.name}` : ""}`}
        actions={<>
          <Badge tone={STAGE_TONE[l.stage]}>{STAGE_LABEL[l.stage]}</Badge>
          {l.student_id && <Link className="link text-sm" href={`/students/${l.student_id}`}>Xem hồ sơ học sinh →</Link>}
        </>}
      />
      {sp.created && <div className="mb-4"><Alert tone="success">Đã thêm hồ sơ. Ghi nhật ký mỗi lần liên hệ với phụ huynh để cả trường cùng theo dõi.</Alert></div>}
      {l.stage === "lost" && l.lost_reason && <div className="mb-4"><Alert tone="warning">Không theo học: {l.lost_reason}</Alert></div>}

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          {canEdit && l.stage !== "enrolled" && (
            <Card title="Chuyển bước">
              <ActionForm action={changeStage} className="grid gap-3 sm:grid-cols-3">
                <input type="hidden" name="id" value={l.id} />
                <Field label="Bước tiếp theo">
                  <select name="stage" defaultValue={l.stage} className="input">
                    {STAGES.filter((s) => s.key !== "enrolled").map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}
                  </select>
                </Field>
                <Field label="Lý do (nếu không theo học)" className="sm:col-span-2"><input name="lost_reason" className="input" placeholder="Học phí, xa nhà, chọn trường khác…" /></Field>
                <div><SubmitButton variant="secondary">Cập nhật bước</SubmitButton></div>
              </ActionForm>
            </Card>
          )}

          {perms.manage && l.stage !== "enrolled" && (
            <Card title="Xác nhận nhập học">
              <p className="mb-3 text-sm text-muted">Tạo hồ sơ học sinh chính thức (kèm phụ huynh) từ hồ sơ này, xếp lớp nếu đã có lớp, và tạo ghi công mặc định cho người giới thiệu / tư vấn.</p>
              <ActionForm action={enrollLead} className="grid gap-3 sm:grid-cols-4" confirm={`Xác nhận ${l.student_name} nhập học?`}>
                <input type="hidden" name="id" value={l.id} />
                <Field label="Mã học sinh *"><input name="code" required className="input" /></Field>
                <Field label="Xếp lớp">
                  <select name="class_id" className="input"><option value="">Xếp sau</option>{suggestedClasses.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
                </Field>
                <Field label="Ngày nhập học"><input type="date" name="admission_date" defaultValue={todayVN()} className="input" /></Field>
                <div className="flex items-end"><SubmitButton>Nhập học</SubmitButton></div>
              </ActionForm>
            </Card>
          )}

          <Card title="Nhật ký tư vấn – chăm sóc">
            {canEdit && (
              <ActionForm action={addActivity} resetOnSuccess className="mb-4 grid gap-3 sm:grid-cols-4">
                <input type="hidden" name="lead_id" value={l.id} />
                <Field label="Hình thức">
                  <select name="kind" className="input">{Object.entries(ACTIVITY_KINDS).filter(([k]) => k !== "stage").map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
                </Field>
                <Field label="Hẹn lần sau"><input type="date" name="next_follow_up" className="input" /></Field>
                <Field label="Nội dung trao đổi *" className="sm:col-span-4"><textarea name="content" rows={2} required className="input" placeholder="Phụ huynh quan tâm gì, đã tư vấn gì, kết quả…" /></Field>
                <div><SubmitButton>Ghi nhật ký</SubmitButton></div>
              </ActionForm>
            )}
            {!acts?.length ? <EmptyState title="Chưa có lần chăm sóc nào" /> : (
              <ol className="space-y-3">
                {acts.map((a: any) => (
                  <li key={a.id} className="rounded-lg border border-line p-3 text-sm">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
                      <Badge tone={a.kind === "stage" ? "info" : "neutral"}>{ACTIVITY_KINDS[a.kind]}</Badge>
                      <span>{fmtDateTime(a.created_at)}</span>
                      <span>· {a.author?.full_name ?? "—"}</span>
                    </div>
                    <p className="mt-1 whitespace-pre-wrap text-ink">{a.content}</p>
                  </li>
                ))}
              </ol>
            )}
          </Card>

          {canEdit && (
            <details className="rounded-xl border border-line bg-surface p-4">
              <summary className="cursor-pointer font-medium text-brand-dark">Sửa thông tin hồ sơ</summary>
              <div className="mt-4"><LeadForm lead={l} grades={grades} programs={programs} people={people} staff={staff} manage={perms.manage} years={years} /></div>
            </details>
          )}
        </div>

        <div className="space-y-4">
          <Card title="Thông tin">
            <dl className="space-y-2 text-sm">
              {info.map(([k, v]) => (
                <div key={k}><dt className="text-muted">{k}</dt><dd className="text-ink">{v}</dd></div>
              ))}
            </dl>
          </Card>

          <Card title="Ghi công tuyển sinh">
            {l.stage !== "enrolled" && !credits?.length && <p className="mb-3 text-sm text-muted">Ghi công được tạo khi hồ sơ nhập học (theo người giới thiệu và người tư vấn). Công chỉ tính khi học sinh nhập học thật.</p>}
            {!!credits?.length && (
              <ul className="mb-3 space-y-2 text-sm">
                {credits.map((c: any) => (
                  <li key={c.id} className="flex items-center justify-between gap-2 rounded-lg border border-line p-2">
                    <span>
                      <b>{c.staff?.full_name}</b> <span className="text-muted">· {CREDIT_ROLE[c.role]}</span>
                      <span className="block text-xs">{fmtCount(c.percent)}% {c.confirmed_at ? <span className="text-success">· đã xác nhận</span> : <span className="text-warning">· chờ BGH xác nhận</span>}{c.finance_entry_id ? " · đã ghi chi thưởng" : ""}</span>
                    </span>
                    {perms.manage && !c.finance_entry_id && (
                      <ActionButton action={deleteCredit} fields={{ id: c.id, lead_id: l.id }} variant="ghost" confirm="Bỏ ghi công này?">Bỏ</ActionButton>
                    )}
                  </li>
                ))}
                <li className={creditTotal > 100.001 ? "text-danger" : "text-muted"}>Tổng: {fmtCount(creditTotal)}%</li>
              </ul>
            )}
            {perms.manage && (
              <details>
                <summary className="cursor-pointer text-sm font-medium text-brand-dark">+ Thêm / sửa % ghi công</summary>
                <ActionForm action={saveCredit} className="mt-3 space-y-2">
                  <input type="hidden" name="lead_id" value={l.id} />
                  <select name="staff_id" required className="input" aria-label="Cán bộ"><option value="">Chọn cán bộ</option>{staff.map((s) => <option key={s.id} value={s.id}>{s.full_name}</option>)}</select>
                  <select name="role" className="input" aria-label="Vai trò"><option value="referrer">Giới thiệu</option><option value="consultant">Tư vấn chốt</option></select>
                  <input name="percent" type="number" min="1" max="100" step="0.5" defaultValue={50} className="input" aria-label="Phần trăm" />
                  <SubmitButton variant="secondary">Lưu</SubmitButton>
                </ActionForm>
              </details>
            )}
            {perms.confirm && l.stage === "enrolled" && !!credits?.length && (
              <div className="mt-3">
                {allConfirmed
                  ? <ActionButton action={confirmCredits} fields={{ lead_id: l.id, undo: "1" }} variant="ghost">Bỏ xác nhận</ActionButton>
                  : <ActionButton action={confirmCredits} fields={{ lead_id: l.id }} variant="primary">Xác nhận ghi công</ActionButton>}
              </div>
            )}
          </Card>

          {perms.manage && l.stage !== "enrolled" && (
            <ActionButton action={deleteLead} fields={{ id: l.id }} variant="danger" confirm="Xóa hẳn hồ sơ này và toàn bộ nhật ký chăm sóc?">Xóa hồ sơ</ActionButton>
          )}
        </div>
      </div>
    </>
  );
}
