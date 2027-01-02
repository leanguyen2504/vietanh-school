"use client";

import { useActionState, useState } from "react";
import { Printer } from "lucide-react";
import { SubmitButton, type ActionState } from "@/components/forms";
import { Alert, Badge, Card, btn } from "@/components/ui";
import { ROLE_LABELS, type AppRole } from "@/lib/roles";
import { ISSUABLE_ROLES, type IssuedAccount } from "@/lib/staff-accounts";
import { staffLogin } from "@/lib/student-login";
import { issueStaffAccounts } from "./actions";

type Row = {
  id: string; code: string; name: string; position: string; suggested: AppRole | "";
  account: { email: string; role: AppRole | null; active: boolean; waiting: boolean } | null;
};

export function StaffAccountsForm({ rows }: { rows: Row[] }) {
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [state, action] = useActionState(async (prev: ActionState, fd: FormData) => {
    const r = await issueStaffAccounts(prev, fd);
    setPicked(new Set()); // form tự bỏ dấu chọn sau khi gửi, giữ hai bên khớp nhau
    return r;
  }, {} as ActionState);
  const [roles, setRoles] = useState<Record<string, string>>({});
  const results = (state.data ?? []) as IssuedAccount[];
  const todo = rows.filter((r) => !r.account);
  const have = rows.filter((r) => r.account);
  const roleOf = (r: Row) => roles[r.id] ?? r.suggested;
  const ready = todo.filter((r) => roleOf(r) && staffLogin(r.code));
  const chosen = ready.filter((r) => picked.has(r.id));
  const all = ready.length > 0 && chosen.length === ready.length;
  const toggle = (id: string) => setPicked((old) => {
    const next = new Set(old);
    if (!next.delete(id)) next.add(id);
    return next;
  });

  return (
    <div className="space-y-4">
      {(state.error || state.message) && <Alert tone={state.error ? "danger" : "success"}>{state.error ?? state.message}</Alert>}
      {results.length > 0 && <Slips results={results} />}

      <Card title={`Chưa có tài khoản (${todo.length})`}>
        <p className="mb-3 text-sm text-muted">Không cần email. Mỗi người đăng nhập bằng mã cán bộ và một mật khẩu tạm, lần đầu vào phải đổi mật khẩu và có thể đổi sang email của mình. Kiểm tra vai trò trước khi cấp, vì vai trò quyết định người đó xem được gì.</p>
        {todo.length === 0 ? <p className="text-sm">Mọi người đang làm việc đều đã có tài khoản.</p> : (
          <form action={action}>
            {chosen.map((r) => (
              <span key={r.id}>
                <input type="hidden" name="staff" value={r.id} />
                <input type="hidden" name={`role_${r.id}`} value={roleOf(r)} />
              </span>
            ))}
            <label className="mb-2 flex items-center gap-2 text-sm font-medium">
              <input type="checkbox" checked={all} disabled={!ready.length} onChange={() => setPicked(all ? new Set() : new Set(ready.map((r) => r.id)))} />
              Chọn tất cả người đã có vai trò ({ready.length})
            </label>
            <ul className="divide-y divide-line">
              {todo.map((r) => {
                const login = staffLogin(r.code);
                const ok = !!login && !!roleOf(r);
                return (
                  <li key={r.id} className="grid items-center gap-2 py-2 sm:grid-cols-[1fr_16rem]">
                    <label className="flex items-start gap-2 text-sm">
                      <input type="checkbox" className="mt-1" checked={ok && picked.has(r.id)} disabled={!ok} onChange={() => toggle(r.id)} />
                      <span>
                        <span className="font-medium">{r.name}</span>
                        <span className="block text-xs text-muted">{r.position || "Chưa ghi chức vụ"} · {login ? `tên đăng nhập ${login}` : `mã ${r.code} cần đổi sang dạng NV-004`}</span>
                      </span>
                    </label>
                    <select className="input" aria-label={`Vai trò của ${r.name}`} value={roleOf(r)} onChange={(e) => setRoles({ ...roles, [r.id]: e.target.value })}>
                      <option value="">Chọn vai trò…</option>
                      {ISSUABLE_ROLES.map((k) => <option key={k} value={k}>{ROLE_LABELS[k]}</option>)}
                    </select>
                  </li>
                );
              })}
            </ul>
            <div className="mt-3">
              {chosen.length > 0
                ? <SubmitButton pendingText="Đang tạo tài khoản…">Cấp tài khoản cho {chosen.length} người</SubmitButton>
                : <p className="text-sm text-muted">Chọn người ở danh sách trên để cấp tài khoản.</p>}
            </div>
          </form>
        )}
      </Card>

      <Card title={`Đã có tài khoản (${have.length})`}>
        <ul className="divide-y divide-line">
          {have.map((r) => (
            <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm">
              <div>
                <p className="font-medium">{r.name}</p>
                <p className="text-xs text-muted">
                  {r.account!.email.endsWith("@canbo.vietanhhp.edu.vn") ? r.account!.email.split("@")[0] : r.account!.email} · {r.account!.role ? ROLE_LABELS[r.account!.role] : "Chưa cấp vai trò"}{" "}
                  {!r.account!.active ? <Badge tone="neutral">Đang khóa</Badge> : r.account!.waiting ? <Badge tone="warning">Chưa đổi mật khẩu tạm</Badge> : <Badge tone="success">Đang dùng</Badge>}
                </p>
              </div>
              {r.account!.role !== "admin" && (
                <form action={action} onSubmit={(e) => { if (!window.confirm(`Cấp lại mật khẩu của ${r.name}? Mật khẩu cũ sẽ không dùng được nữa.`)) e.preventDefault(); }}>
                  <input type="hidden" name="staff" value={r.id} />
                  <SubmitButton variant="ghost" pendingText="Đang cấp lại…">Cấp lại mật khẩu</SubmitButton>
                </form>
              )}
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}

/** Phiếu phát cho từng người. Mật khẩu chỉ nằm trên màn hình này, không lưu lại ở đâu. */
function Slips({ results }: { results: IssuedAccount[] }) {
  const done = results.filter((r) => r.password);
  const failed = results.filter((r) => r.error);
  const host = typeof window === "undefined" ? "" : window.location.host;
  return (
    <Card title="Phiếu tài khoản vừa cấp">
      <style>{`@media print { body * { visibility: hidden } #phieu-tai-khoan, #phieu-tai-khoan * { visibility: visible } #phieu-tai-khoan { position: absolute; inset: 0 auto auto 0; width: 100% } #phieu-tai-khoan li { break-inside: avoid } }`}</style>
      {failed.length > 0 && <ul className="mb-3 list-disc pl-5 text-sm text-danger">{failed.map((r) => <li key={r.staff_id}>{r.name ?? "Một người"}: {r.error}</li>)}</ul>}
      {done.length > 0 && (
        <>
          <button type="button" className={`${btn("secondary")} mb-3`} onClick={() => window.print()}><Printer className="h-4 w-4" /> In phiếu</button>
          <div id="phieu-tai-khoan">
            <ul className="grid gap-2 sm:grid-cols-2 print:grid-cols-2">
              {done.map((r) => (
                <li key={r.staff_id} className="rounded-lg border border-dashed border-line p-3 text-sm">
                  <p className="font-semibold">{r.name}</p>
                  <p>Trang đăng nhập: {host}</p>
                  <p>Tên đăng nhập: <b className="font-mono">{r.login}</b></p>
                  <p>Mật khẩu tạm: <b className="font-mono">{r.password}</b></p>
                  <p className="mt-1 text-xs text-muted">Lần đầu đăng nhập, hệ thống sẽ yêu cầu đổi mật khẩu và mời bạn nhập email của mình. Không đưa phiếu này cho người khác.</p>
                </li>
              ))}
            </ul>
          </div>
        </>
      )}
    </Card>
  );
}
