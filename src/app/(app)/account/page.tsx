import { getCtx } from "@/lib/auth";
import { ROLE_LABELS } from "@/lib/roles";
import { ActionForm, SubmitButton } from "@/components/forms";
import { Card, Field, PageHeader } from "@/components/ui";
import { updatePassword } from "@/app/(auth)/actions";
import { CopyButton } from "@/components/copy-button";
import { fmtCount, referralLink, TEAM_ROLE } from "@/lib/admissions";

export default async function AccountPage() {
  const ctx = await getCtx();
  const [{ data: st }, { data: board }] = ctx.staffId
    ? await Promise.all([
        ctx.supabase.from("staff").select("referral_code").eq("id", ctx.staffId).maybeSingle(),
        ctx.supabase.rpc("admission_leaderboard", { p_year: ctx.year?.id ?? null }),
      ])
    : [{ data: null }, { data: null }];
  const code = (st as any)?.referral_code as string | undefined;
  const mine = ((board ?? []) as any[]).find((r) => r.staff_id === ctx.staffId);
  return (
    <>
      <PageHeader title="Tài khoản của tôi" />
      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="Thông tin">
          <dl className="space-y-2 text-sm">
            <div><dt className="text-muted">Họ tên</dt><dd>{ctx.fullName}</dd></div>
            <div><dt className="text-muted">Email</dt><dd>{ctx.email}</dd></div>
            <div><dt className="text-muted">Vai trò</dt><dd>{ROLE_LABELS[ctx.role]}</dd></div>
            <div><dt className="text-muted">Tổ / bộ phận</dt><dd>{ctx.departmentName ?? "—"}</dd></div>
            <div><dt className="text-muted">Năm học đang chọn</dt><dd>{ctx.year?.name ?? "—"}</dd></div>
            {ctx.admissionsRole && ctx.admissionsRole !== "owner" && <div><dt className="text-muted">Tuyển sinh</dt><dd>{TEAM_ROLE[ctx.admissionsRole]}</dd></div>}
          </dl>
        </Card>
        {code && (
          <Card title="Giới thiệu học sinh cho trường" className="lg:col-span-2">
            <p className="mb-3 text-sm text-muted">
              Gửi link này cho phụ huynh qua Zalo, Facebook. Phụ huynh đăng ký qua link thì nhà trường ghi bạn là người giới thiệu, và công được tính khi học sinh nhập học.
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <code className="break-all rounded-lg border border-line bg-page px-3 py-2 text-sm">{referralLink(code)}</code>
              <CopyButton text={referralLink(code)} label="Sao chép link" />
            </div>
            <p className="mt-3 text-sm text-ink">
              {mine
                ? <>Năm học này: <b>{mine.leads_total}</b> hồ sơ bạn giới thiệu / phụ trách, <b>{fmtCount(mine.credit)}</b> học sinh nhập học được ghi công ({fmtCount(mine.confirmed)} đã được duyệt).</>
                : "Chưa có hồ sơ nào do bạn giới thiệu."}
            </p>
          </Card>
        )}
        <Card title="Đổi mật khẩu">
          <ActionForm action={updatePassword} resetOnSuccess className="space-y-3">
            <Field label="Mật khẩu mới" hint="Tối thiểu 8 ký tự"><input type="password" name="password" required minLength={8} autoComplete="new-password" className="input" /></Field>
            <Field label="Nhập lại mật khẩu"><input type="password" name="password2" required autoComplete="new-password" className="input" /></Field>
            <SubmitButton>Đổi mật khẩu</SubmitButton>
          </ActionForm>
        </Card>
      </div>
    </>
  );
}
