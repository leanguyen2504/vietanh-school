import { redirect } from "next/navigation";
import { requireAdmissions } from "@/lib/auth";
import { ROLE_LABELS, type AppRole } from "@/lib/roles";
import { fmtDate } from "@/lib/format";
import { TEAM_ROLE } from "@/lib/admissions";
import { ActionButton, ActionForm, SubmitButton } from "@/components/forms";
import { Alert, Card, EmptyState, Field, PageHeader, TableWrap } from "@/components/ui";
import { AdmissionsTabs } from "../tabs";
import { removeTeamMember, saveTeamMember } from "../actions";

export default async function TeamPage() {
  const ctx = await requireAdmissions();
  if (ctx.admissionsRole !== "owner") redirect("/admissions");
  const [{ data: team }, { data: people }] = await Promise.all([
    ctx.supabase.from("admission_team").select("profile_id, role, added_at, profile:profile_id(full_name, email, role, is_active)").order("added_at"),
    ctx.supabase.from("profiles").select("id, full_name, role").eq("is_active", true).not("role", "in", "(parent,owner)").order("full_name"),
  ]);
  const inTeam = new Set((team ?? []).map((t: any) => t.profile_id));
  const candidates = ((people ?? []) as any[]).filter((p) => !inTeam.has(p.id));

  return (
    <>
      <PageHeader title="Tuyển sinh" description="Chọn những cán bộ làm công tác tuyển sinh. Chỉ Chủ đầu tư và những người trong đội này mới thấy mục Tuyển sinh." />
      <AdmissionsTabs ctx={ctx} active="team" />
      <div className="space-y-4">
        <Alert tone="info">
          <b>Làm tuyển sinh</b>: xem mọi hồ sơ, nhập hồ sơ, chăm sóc, phân công, xác nhận nhập học, chia % ghi công.{" "}
          <b>Làm tuyển sinh + duyệt</b>: thêm quyền duyệt ghi công (để tính thưởng) và đặt chỉ tiêu.
          Cán bộ ngoài đội vẫn có link giới thiệu riêng và xem kết quả của mình ở trang Tài khoản. Kế toán ghi chi thưởng trong mục Tài chính.
        </Alert>
        <Card title={`Đội tuyển sinh (${team?.length ?? 0} người)`}>
          {!team?.length ? <EmptyState title="Chưa có ai trong đội" description="Thêm cán bộ ở bên dưới." /> : (
            <TableWrap>
              <table className="table">
                <thead><tr><th>Cán bộ</th><th>Vai trò hệ thống</th><th>Quyền tuyển sinh</th><th>Ngày thêm</th><th></th></tr></thead>
                <tbody>
                  {team.map((t: any) => (
                    <tr key={t.profile_id}>
                      <td>{t.profile?.full_name ?? "—"}<span className="block text-xs text-muted">{t.profile?.email}{t.profile && !t.profile.is_active ? " · tài khoản đã khóa" : ""}</span></td>
                      <td className="text-muted">{t.profile?.role ? ROLE_LABELS[t.profile.role as AppRole] : "—"}</td>
                      <td>
                        <ActionForm action={saveTeamMember} className="flex items-center gap-2">
                          <input type="hidden" name="profile_id" value={t.profile_id} />
                          <select name="role" defaultValue={t.role} className="input w-56" aria-label="Quyền tuyển sinh">
                            {Object.entries(TEAM_ROLE).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                          </select>
                          <SubmitButton variant="secondary" pendingText="…">Lưu</SubmitButton>
                        </ActionForm>
                      </td>
                      <td className="whitespace-nowrap">{fmtDate(t.added_at)}</td>
                      <td><ActionButton action={removeTeamMember} fields={{ profile_id: t.profile_id }} variant="ghost" confirm="Bỏ người này khỏi đội tuyển sinh? Họ sẽ không vào được mục Tuyển sinh nữa.">Bỏ khỏi đội</ActionButton></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </TableWrap>
          )}
        </Card>
        <Card title="Thêm người vào đội">
          <ActionForm action={saveTeamMember} resetOnSuccess className="grid gap-3 sm:grid-cols-3">
            <Field label="Cán bộ">
              <select name="profile_id" required className="input">
                <option value="">Chọn cán bộ</option>
                {candidates.map((p) => <option key={p.id} value={p.id}>{p.full_name} · {ROLE_LABELS[p.role as AppRole]}</option>)}
              </select>
            </Field>
            <Field label="Quyền">
              <select name="role" defaultValue="member" className="input">{Object.entries(TEAM_ROLE).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
            </Field>
            <div className="flex items-end"><SubmitButton>Thêm vào đội</SubmitButton></div>
          </ActionForm>
        </Card>
      </div>
    </>
  );
}
