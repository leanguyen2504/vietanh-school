import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { requireModule } from "@/lib/auth";
import { can, PERMS } from "@/lib/roles";
import { STAFF_STATUS } from "@/lib/labels";
import { fmtDate, todayVN } from "@/lib/format";
import { loadTimetable, weeklyPeriods } from "@/lib/timetable";
import { TimetableGrid } from "@/components/timetable-grid";
import { fmtCount, referralLink } from "@/lib/admissions";
import { CopyButton } from "@/components/copy-button";
import { Badge, Card, PageHeader } from "@/components/ui";
import { StaffForm } from "../staff-form";

export default async function StaffDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const ctx = await requireModule("staff");
  const { supabase } = ctx;
  const { data: s } = await supabase.from("staff").select("*, departments(name)").eq("id", id).maybeSingle();
  if (!s) notFound();
  const [{ data: departments }, { data: ta }, { data: pv }, { data: adm }, tkb] = await Promise.all([
    supabase.from("departments").select("id, name").order("name"),
    supabase.from("teaching_assignments").select("id, subject, is_homeroom, academic_years(name), classes(id, name)").eq("staff_id", id),
    // RLS chỉ trả dòng này cho Chủ đầu tư, Quản trị, BGH, Văn phòng, Kế toán hoặc chính người đó
    supabase.from("staff_private").select("*").eq("staff_id", id).maybeSingle(),
    // Kết quả tuyển sinh: hàm chỉ trả dòng của chính mình, trừ BGH / Văn phòng / Kế toán / HĐT
    supabase.rpc("admission_leaderboard", { p_year: ctx.year?.id ?? null }),
    loadTimetable(ctx, { staffId: id }, todayVN()),
  ]);
  const admRow = ((adm ?? []) as any[]).find((r) => r.staff_id === id);
  const showAdm = !!admRow || ctx.staffId === id;
  const rows: [string, React.ReactNode][] = pv ? [
    ["Ngày sinh", fmtDate(pv.date_of_birth)],
    ["Giới tính", pv.gender],
    ["Trình độ học vấn", pv.education_level],
    ["Loại hình nhân viên", pv.employment_type],
    ["CCCD / Passport", pv.id_number],
    ["Ngày cấp", pv.id_issue_date ? fmtDate(pv.id_issue_date) : null],
    ["Nơi cấp", pv.id_issue_place],
    ["Mã số BHXH", pv.social_insurance_no],
    ["Địa chỉ thường trú", pv.permanent_address],
    ["Số tài khoản", pv.bank_account_no],
    ["Ngân hàng", [pv.bank_name, pv.bank_branch].filter(Boolean).join(" - ") || null],
    ["Số HĐLĐ", pv.contract_no],
    ["Loại HĐLĐ", pv.contract_type],
    ["Ngày ký HĐLĐ", pv.contract_sign_date ? fmtDate(pv.contract_sign_date) : null],
    ["Ngày hết hạn HĐLĐ", pv.contract_end_date ? fmtDate(pv.contract_end_date) : null],
    ["Số tiết dạy TH / THCS / THPT / Cambridge", [pv.periods_primary, pv.periods_secondary, pv.periods_high, pv.periods_cambridge].some((v) => v != null) ? [pv.periods_primary ?? 0, pv.periods_secondary ?? 0, pv.periods_high ?? 0, pv.periods_cambridge ?? 0].join(" / ") : null],
    ["Ghi chú", pv.note],
  ] : [];
  return (
    <>
      <Link href="/staff" className="mb-3 inline-flex items-center gap-1 text-sm text-muted hover:text-ink"><ArrowLeft className="h-4 w-4" /> Nhân sự</Link>
      <PageHeader title={s.full_name} description={`${s.code} · ${s.departments?.name ?? "Chưa có bộ phận"} · ${s.position ?? ""}`} actions={<Badge tone={s.status === "working" ? "success" : "neutral"}>{STAFF_STATUS[s.status]}</Badge>} />
      <div className="space-y-4">
        {can(ctx.role, PERMS.manageStaff) && <Card title="Hồ sơ"><StaffForm s={s} departments={departments ?? []} /></Card>}
        {pv && (
          <Card title="Thông tin cá nhân (bảo mật)">
            <dl className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
              {rows.map(([k, v]) => (
                <div key={k} className="flex gap-2">
                  <dt className="w-44 shrink-0 text-muted">{k}</dt>
                  <dd className="text-ink">{v || "—"}</dd>
                </div>
              ))}
            </dl>
          </Card>
        )}
        {showAdm && (
          <Card title={`Kết quả tuyển sinh${ctx.year ? ` · năm học ${ctx.year.name}` : ""}`} actions={ctx.admissionsRole ? <Link className="link text-sm" href="/admissions/results">Xem bảng tổng hợp</Link> : undefined}>
            <dl className="grid gap-3 text-sm sm:grid-cols-4">
              <div><dt className="text-muted">Hồ sơ giới thiệu / phụ trách</dt><dd className="text-xl font-semibold">{admRow?.leads_total ?? 0}</dd></div>
              <div><dt className="text-muted">Công giới thiệu (HS)</dt><dd className="text-xl font-semibold">{fmtCount(admRow?.referred ?? 0)}</dd></div>
              <div><dt className="text-muted">Công tư vấn (HS)</dt><dd className="text-xl font-semibold">{fmtCount(admRow?.consulted ?? 0)}</dd></div>
              <div><dt className="text-muted">Đã được xác nhận</dt><dd className="text-xl font-semibold">{fmtCount(admRow?.confirmed ?? 0)}</dd></div>
            </dl>
            {s.referral_code && (ctx.staffId === id || !!ctx.admissionsRole) && (
              <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
                <span className="text-muted">Link giới thiệu:</span>
                <code className="rounded border border-line bg-page px-2 py-1">{referralLink(s.referral_code)}</code>
                <CopyButton text={referralLink(s.referral_code)} />
              </div>
            )}
          </Card>
        )}
        {tkb.length > 0 && (
          <Card title={`Lịch dạy theo thời khóa biểu · ${weeklyPeriods(tkb)} tiết/tuần`} actions={<Link href="/classes/tkb" className="link text-sm">TKB toàn trường</Link>}>
            <TimetableGrid rows={tkb} mode="staff" />
          </Card>
        )}
        <Card title="Phân công chủ nhiệm / giảng dạy">
          {!ta?.length ? <p className="text-sm text-muted">Chưa có phân công. Phân công được thực hiện trong trang chi tiết lớp.</p> : (
            <ul className="space-y-1 text-sm">
              {ta.map((a: any) => (
                <li key={a.id}>Năm {a.academic_years?.name} · <Link className="link" href={`/classes/${a.classes?.id}`}>Lớp {a.classes?.name}</Link> · {a.subject} {a.is_homeroom && <Badge tone="brand">Chủ nhiệm</Badge>}</li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </>
  );
}
