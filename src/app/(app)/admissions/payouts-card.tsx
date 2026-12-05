import Link from "next/link";
import type { Ctx } from "@/lib/auth";
import { fmtDate, fmtMoney } from "@/lib/format";
import { FIN_STATUS } from "@/lib/finance";
import { admissionSettings, admissionsPerms, CREDIT_ROLE, fmtCount } from "@/lib/admissions";
import { ActionForm, SubmitButton } from "@/components/forms";
import { Badge, Card, EmptyState, TableWrap } from "@/components/ui";
import { createPayout } from "./actions";

/** Danh sách ghi công đã nhập học, để Kế toán / Chủ đầu tư ghi khoản chi thưởng. Dùng ở Tuyển sinh và Tài chính. */
export async function PayoutsCard({ ctx }: { ctx: Ctx }) {
  const perms = admissionsPerms(ctx);
  const set = await admissionSettings(ctx);
  const { data } = await ctx.supabase.rpc("admission_payouts", { p_year: ctx.year?.id ?? null });
  const payouts = (data ?? []) as any[];
  return (
          <Card title="Chi thưởng tuyển sinh" actions={<span className="text-xs text-muted">Mức thưởng: {set.bonus ? `${fmtMoney(set.bonus)} / 1 học sinh (100% công)` : "chưa đặt"}</span>}>
            {!payouts.length ? <EmptyState title="Chưa có ghi công nào" /> : (
              <TableWrap>
                <table className="table">
                  <thead><tr><th>Học sinh</th><th>Cán bộ</th><th>Vai trò</th><th className="text-right">%</th><th>Xác nhận</th><th>Khoản chi thưởng</th></tr></thead>
                  <tbody>
                    {payouts.map((p) => (
                      <tr key={p.credit_id}>
                        <td>{perms.seeAll ? <Link className="link" href={`/admissions/leads/${p.lead_id}`}>{p.student_name}</Link> : p.student_name}</td>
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
  );
}
