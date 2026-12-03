import Link from "next/link";
import { requireModule } from "@/lib/auth";
import { fmtDate, fmtMoney } from "@/lib/format";
import { FIN_STATUS } from "@/lib/finance";
import { admissionSettings, admissionsPerms, CREDIT_ROLE, fmtCount } from "@/lib/admissions";
import { ActionForm, SubmitButton } from "@/components/forms";
import { Alert, Badge, Card, EmptyState, Field, PageHeader, TableWrap } from "@/components/ui";
import { AdmissionsTabs } from "../tabs";
import { createPayout, saveBonusSettings } from "../actions";

export default async function ResultsPage() {
  const ctx = await requireModule("admissions");
  const perms = admissionsPerms(ctx);
  const yearId = ctx.year?.id ?? null;
  const set = await admissionSettings(ctx);
  const showPayouts = perms.payout || perms.confirm;
  const [{ data: board, error }, payoutsRes] = await Promise.all([
    ctx.supabase.rpc("admission_leaderboard", { p_year: yearId }),
    showPayouts ? ctx.supabase.rpc("admission_payouts", { p_year: yearId }) : Promise.resolve({ data: [] } as any),
  ]);
  const rows = (board ?? []) as any[];
  const payouts = (payoutsRes.data ?? []) as any[];
  const seeAll = perms.manage || perms.stats || ctx.role === "accountant";
  const isOwner = ctx.role === "owner";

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

        {showPayouts && (
          <Card title="Chi thưởng tuyển sinh" actions={<span className="text-xs text-muted">Mức thưởng: {set.bonus ? `${fmtMoney(set.bonus)} / 1 học sinh (100% công)` : "chưa đặt"}</span>}>
            {!payouts.length ? <EmptyState title="Chưa có ghi công nào" /> : (
              <TableWrap>
                <table className="table">
                  <thead><tr><th>Học sinh</th><th>Cán bộ</th><th>Vai trò</th><th className="text-right">%</th><th>Xác nhận</th><th>Khoản chi thưởng</th></tr></thead>
                  <tbody>
                    {payouts.map((p) => (
                      <tr key={p.credit_id}>
                        <td>{perms.manage ? <Link className="link" href={`/admissions/leads/${p.lead_id}`}>{p.student_name}</Link> : p.student_name}</td>
                        <td>{p.staff_name}</td>
                        <td>{CREDIT_ROLE[p.role]}</td>
                        <td className="text-right">{fmtCount(p.percent)}</td>
                        <td>{p.confirmed_at ? fmtDate(p.confirmed_at) : <Badge tone="warning">Chờ BGH</Badge>}</td>
                        <td>
                          {p.finance_entry_id ? (
                            <span>{fmtMoney(Number(p.amount))} · <Badge tone={FIN_STATUS[p.finance_status]?.tone ?? "neutral"}>{FIN_STATUS[p.finance_status]?.label ?? "Đã xóa"}</Badge></span>
                          ) : p.confirmed_at && perms.payout ? (
                            <ActionForm action={createPayout} className="flex items-center gap-2">
                              <input type="hidden" name="credit_id" value={p.credit_id} />
                              <input name="amount" inputMode="numeric" defaultValue={set.bonus ? Math.round((set.bonus * Number(p.percent)) / 100) : ""} placeholder="Số tiền" className="input w-32" aria-label="Số tiền thưởng" />
                              <SubmitButton variant="secondary" pendingText="…">Ghi chi</SubmitButton>
                            </ActionForm>
                          ) : <span className="text-muted">—</span>}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </TableWrap>
            )}
            <p className="mt-3 text-xs text-muted">Bấm &quot;Ghi chi&quot; sẽ tạo khoản chi hạng mục &quot;Thưởng tuyển sinh&quot; trong Tài chính: Kế toán ghi thì chờ duyệt, Chủ đầu tư ghi thì tự duyệt.</p>
          </Card>
        )}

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
