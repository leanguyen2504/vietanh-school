import { isOwnerLike } from "@/lib/roles";
import Link from "next/link";
import { requireAdmissions } from "@/lib/auth";
import { fmtMoney } from "@/lib/format";
import { admissionSettings, admissionsPerms, fmtCount } from "@/lib/admissions";
import { ActionForm, SubmitButton } from "@/components/forms";
import { Alert, Card, EmptyState, Field, PageHeader, TableWrap } from "@/components/ui";
import { AdmissionsTabs } from "../tabs";
import { saveBonusSettings } from "../actions";
import { PayoutsCard } from "../payouts-card";

export default async function ResultsPage() {
  const ctx = await requireAdmissions();
  const perms = admissionsPerms(ctx);
  const yearId = ctx.year?.id ?? null;
  const set = await admissionSettings(ctx);
  const showPayouts = perms.confirm;
  const { data: board, error } = await ctx.supabase.rpc("admission_leaderboard", { p_year: yearId });
  const rows = (board ?? []) as any[];
  const seeAll = perms.seeAll;
  const isOwner = isOwnerLike(ctx.role);

  return (
    <>
      <PageHeader title="Tuyển sinh" description="Công tuyển sinh chỉ tính khi học sinh đã nhập học. Mỗi học sinh là 1 phần công, chia cho người giới thiệu và người tư vấn theo %." />
      <AdmissionsTabs ctx={ctx} active="results" />
      <div className="space-y-4">
        <Card title={seeAll ? `Kết quả theo cán bộ ${ctx.year ? `· năm học ${ctx.year.name}` : ""}` : "Kết quả của tôi"}>
          {error ? <Alert tone="danger">Không tải được: {error.message}</Alert> : !rows.length ? (
            <EmptyState title="Chưa có kết quả" description="Khi hồ sơ do cán bộ giới thiệu hoặc tư vấn nhập học, kết quả sẽ hiện ở đây." />
          ) : (
            <TableWrap>
              <table className="table">
                <thead>
                  <tr>
                    <th>Cán bộ</th><th className="text-right">Hồ sơ giới thiệu / phụ trách</th><th className="text-right">Công giới thiệu</th>
                    <th className="text-right">Công tư vấn</th><th className="text-right">Tổng công (HS)</th><th className="text-right">Đã xác nhận</th>
                    {set.bonus > 0 && <th className="text-right">Thưởng dự kiến</th>}
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r, i) => (
                    <tr key={r.staff_id} className="hover:bg-page">
                      <td>{seeAll && i < 3 && Number(r.credit) > 0 ? ["🥇 ", "🥈 ", "🥉 "][i] : ""}{seeAll ? <Link className="link" href={`/staff/${r.staff_id}`}>{r.full_name}</Link> : r.full_name}</td>
                      <td className="text-right">{r.leads_total}</td>
                      <td className="text-right">{fmtCount(r.referred)}</td>
                      <td className="text-right">{fmtCount(r.consulted)}</td>
                      <td className="text-right font-semibold">{fmtCount(r.credit)}</td>
                      <td className="text-right">{fmtCount(r.confirmed)}</td>
                      {set.bonus > 0 && <td className="text-right">{fmtMoney(Number(r.confirmed) * set.bonus)}</td>}
                    </tr>
                  ))}
                </tbody>
              </table>
            </TableWrap>
          )}
        </Card>

        {showPayouts && <PayoutsCard ctx={ctx} />}

        {isOwner && (
          <Card title="Cấu hình thưởng tuyển sinh">
            <ActionForm action={saveBonusSettings} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <Field label="Thưởng cho 1 học sinh nhập học (đ)" hint="Để 0 nếu chưa áp dụng thưởng"><input name="bonus" inputMode="numeric" defaultValue={set.bonus} className="input" /></Field>
              <Field label="% cho người giới thiệu"><input type="number" name="referrer_pct" min={0} max={100} step="1" defaultValue={set.referrerPct} className="input" /></Field>
              <Field label="% cho người tư vấn chốt"><input type="number" name="consultant_pct" min={0} max={100} step="1" defaultValue={set.consultantPct} className="input" /></Field>
              <Field label="Nhắc chăm sóc sau (ngày)"><input type="number" name="followup_days" min={1} max={30} defaultValue={set.followupDays} className="input" /></Field>
              <p className="text-xs text-muted sm:col-span-2 lg:col-span-4">Tỷ lệ % là mặc định khi hồ sơ có cả người giới thiệu và người tư vấn; nếu chỉ có một người thì người đó nhận 100%. Văn phòng / BGH vẫn sửa được % cho từng hồ sơ.</p>
              <div><SubmitButton>Lưu cấu hình</SubmitButton></div>
            </ActionForm>
          </Card>
        )}
      </div>
    </>
  );
}
