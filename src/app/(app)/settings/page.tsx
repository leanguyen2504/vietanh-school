import Link from "next/link";
import clsx from "clsx";
import { requireModule } from "@/lib/auth";
import { COMMON_MODULES, DEPARTMENT_UNITS, GRANTABLE_MODULES, LEADER_ROLES, ROLE_LABELS, UNIT_LABELS, UNIT_MODULES, workUnit, type AppRole, type WorkUnit } from "@/lib/roles";
import { fmtDate, fmtDateTime } from "@/lib/format";
import { YEAR_STATUS } from "@/lib/labels";
import { ActionButton, ActionForm, SubmitButton } from "@/components/forms";
import { Badge, Card, Field, PageHeader, TableWrap } from "@/components/ui";
import { suggestRole } from "@/lib/staff-accounts";
import { StaffAccountsForm } from "./staff-accounts-form";
import { UserStats } from "@/components/user-stats";
import { addDepartment, createYear, inviteUser, setModuleGrants, setYearStatus, toggleLevel, togglePublicAdmission, setFeedbackStatus, updateSetting, updateUser } from "./actions";

const TABS = [
  { k: "years", label: "Năm học & cấp học" },
  { k: "users", label: "Tài khoản & vai trò" },
  { k: "accounts", label: "Cấp tài khoản cán bộ" },
  { k: "departments", label: "Tổ / bộ phận" },
  { k: "menu", label: "Thẻ menu theo bộ phận" },
  { k: "system", label: "Cấu hình chung" },
  { k: "feedback", label: "Báo lỗi / Đề xuất" },
  { k: "audit", label: "Nhật ký hệ thống" },
];

export default async function SettingsPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const sp = await searchParams;
  const ctx = await requireModule("settings");
  const tab = TABS.some((t) => t.k === sp.tab) ? sp.tab! : "years";
  const s = ctx.supabase;

  return (
    <>
      <PageHeader title="Cấu hình hệ thống" description="Chỉ quản trị viên truy cập được trang này." />
      <div className="mb-4 flex gap-1 overflow-x-auto border-b border-line" role="tablist">
        {TABS.map((t) => (
          <Link key={t.k} href={`?tab=${t.k}`} role="tab" aria-selected={tab === t.k} className={clsx("whitespace-nowrap border-b-2 px-3 py-2 text-sm font-medium", tab === t.k ? "border-brand text-brand-dark" : "border-transparent text-muted hover:text-ink")}>{t.label}</Link>
        ))}
      </div>
      {tab === "years" && <Years ctx={ctx} />}
      {tab === "users" && <div className="space-y-4"><UserStats supabase={s} /><Users s={s} me={ctx.userId} /></div>}
      {tab === "accounts" && <StaffAccounts s={s} />}
      {tab === "departments" && <Departments s={s} />}
      {tab === "menu" && <MenuCards s={s} />}
      {tab === "system" && <System s={s} />}
      {tab === "feedback" && <Feedback s={s} />}
      {tab === "audit" && <Audit s={s} />}
    </>
  );
}

async function Years({ ctx }: { ctx: any }) {
  const { data: levels } = await ctx.supabase.from("school_levels").select("*, grades(id)").order("sort_order");
  const years = ctx.years as any[];
  return (
    <div className="grid gap-4 lg:grid-cols-3">
      <Card title="Năm học" className="lg:col-span-2">
        <TableWrap>
          <table className="table">
            <thead><tr><th>Năm học</th><th>Thời gian</th><th>Trạng thái</th><th>Thao tác</th></tr></thead>
            <tbody>
              {years.map((y) => (
                <tr key={y.id}>
                  <td className="font-medium">{y.name}</td>
                  <td className="whitespace-nowrap">{fmtDate(y.start_date)} – {fmtDate(y.end_date)}</td>
                  <td><Badge tone={y.status === "active" ? "success" : y.status === "draft" ? "warning" : "neutral"}>{YEAR_STATUS[y.status]}</Badge></td>
                  <td className="flex flex-wrap gap-1">
                    {y.status !== "active" && y.status !== "archived" && <ActionButton action={setYearStatus} fields={{ id: y.id, status: "active" }} confirm={`Kích hoạt năm học ${y.name}? Năm học đang hoạt động sẽ chuyển sang khóa (chỉ đọc).`}>Kích hoạt</ActionButton>}
                    {y.status === "active" && <ActionButton action={setYearStatus} fields={{ id: y.id, status: "locked" }} confirm="Khóa năm học (chỉ đọc)?">Khóa</ActionButton>}
                    {y.status === "locked" && <ActionButton action={setYearStatus} fields={{ id: y.id, status: "archived" }} confirm="Chuyển năm học sang lưu trữ?">Lưu trữ</ActionButton>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </TableWrap>
        <h3 className="mb-2 mt-6 font-semibold">Tạo năm học mới</h3>
        <ActionForm action={createYear} resetOnSuccess className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Field label="Tên"><input name="name" placeholder="2027-2028" required className="input" /></Field>
          <Field label="Bắt đầu"><input type="date" name="start_date" required className="input" /></Field>
          <Field label="Kết thúc"><input type="date" name="end_date" required className="input" /></Field>
          <Field label="Sao chép lớp từ"><select name="copy_from" className="input"><option value="">Không sao chép</option>{years.map((y) => <option key={y.id} value={y.id}>{y.name}</option>)}</select></Field>
          <div><SubmitButton>Tạo năm học</SubmitButton></div>
        </ActionForm>
        <p className="mt-2 text-xs text-muted">Quy trình: tạo bản nháp → sao chép khối/lớp → kiểm tra lớp, GVCN, phân công → chuyển học sinh lên lớp → kích hoạt. Năm cũ tự chuyển sang chỉ đọc.</p>
      </Card>
      <Card title="Cấp học">
        <ul className="divide-y divide-line text-sm">
          {(levels ?? []).map((l: any) => {
            const hasGrades = l.grades.length > 0;
            const open = l.is_active && l.public_admission;
            return (
              <li key={l.id} className="space-y-1 py-3 first:pt-0">
                <p className="font-medium">{l.name}</p>
                {!hasGrades ? <p className="text-muted">Dự kiến, chưa có khối.</p> : (
                  <>
                    <div className="flex items-center justify-between gap-2">
                      <span>Cổng quản trị <Badge tone={l.is_active ? "success" : "neutral"}>{l.is_active ? "Đang dùng" : "Chưa bật"}</Badge></span>
                      <ActionButton action={toggleLevel} fields={{ id: l.id, active: String(!l.is_active) }} variant="ghost" confirm={l.is_active ? `Tắt cấp ${l.name} trong Cổng quản trị?` : `Bật cấp ${l.name} trong Cổng quản trị?`}>{l.is_active ? "Tắt" : "Bật"}</ActionButton>
                    </div>
                    {l.is_active && (
                      <div className="flex items-center justify-between gap-2">
                        <span>Form đăng ký công khai <Badge tone={open ? "success" : "neutral"}>{open ? "Đang hiện" : "Đang ẩn"}</Badge></span>
                        <ActionButton action={togglePublicAdmission} fields={{ id: l.id, active: String(!open) }} variant="ghost" confirm={open ? `Ẩn cấp ${l.name} khỏi form đăng ký công khai?` : `Hiện cấp ${l.name} trên form đăng ký công khai? Chỉ hiện khi nhà trường đã xác nhận được phép tuyển sinh cấp này.`}>{open ? "Ẩn" : "Hiện"}</ActionButton>
                      </div>
                    )}
                  </>
                )}
              </li>
            );
          })}
        </ul>
        <p className="mt-3 text-xs text-muted">Bật trong Cổng quản trị để tạo lớp, chỉ tiêu và chương trình. Phụ huynh chỉ thấy cấp học khi form đăng ký công khai đang hiện.</p>
      </Card>
    </div>
  );
}

async function Users({ s, me }: { s: any; me: string }) {
  const [{ data: profiles }, { data: staff }, { data: pupils }] = await Promise.all([
    s.from("profiles").select("id, email, full_name, role, is_active, staff_id, created_at").order("created_at", { ascending: false }),
    s.from("staff").select("id, full_name, code").order("full_name"),
    s.from("student_accounts").select("profile_id"),
  ]);
  // Tài khoản học sinh quản lý ở mục Cổng học sinh, không cấp vai trò cán bộ ở đây
  const pupilIds = new Set((pupils ?? []).map((p: any) => p.profile_id));
  const users = (profiles ?? []).filter((u: any) => !pupilIds.has(u.id));
  return (
    <div className="space-y-4">
      <Card title="Mời tài khoản mới">
        <ActionForm action={inviteUser} resetOnSuccess className="grid gap-3 sm:grid-cols-3">
          <Field label="Email"><input type="email" name="email" required className="input" /></Field>
          <Field label="Họ tên"><input name="full_name" className="input" /></Field>
          <div className="flex items-end"><SubmitButton>Gửi lời mời</SubmitButton></div>
        </ActionForm>
        <p className="mt-2 text-xs text-muted">Mỗi người một tài khoản riêng, không dùng tài khoản chung. Tài khoản mới chưa có quyền cho đến khi được cấp vai trò và kích hoạt.</p>
      </Card>
      <Card title={`Tài khoản (${users?.length ?? 0})`}>
        <ul className="divide-y divide-line">
          {(users ?? []).map((u: any) => (
            <li key={u.id} className="py-3">
              <ActionForm action={updateUser} className="grid items-end gap-2 sm:grid-cols-2 lg:grid-cols-[1.5fr_1fr_1fr_auto_auto]">
                <input type="hidden" name="id" value={u.id} />
                <div className="text-sm">
                  <p className="font-medium">{u.full_name ?? "—"} {u.id === me && <Badge tone="brand">Bạn</Badge>}</p>
                  <p className="text-muted">{u.email}</p>
                </div>
                <select name="role" defaultValue={u.role ?? ""} className="input" aria-label="Vai trò" disabled={u.id === me}>
                  <option value="">Chưa cấp vai trò</option>
                  {Object.entries(ROLE_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                </select>
                <select name="staff_id" defaultValue={u.staff_id ?? ""} className="input" aria-label="Hồ sơ nhân sự">
                  <option value="">Không liên kết nhân sự</option>
                  {(staff ?? []).map((st: any) => <option key={st.id} value={st.id}>{st.full_name} ({st.code})</option>)}
                </select>
                <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="is_active" defaultChecked={u.is_active} disabled={u.id === me} /> Kích hoạt</label>
                {u.id === me ? <><input type="hidden" name="role" value="admin" /><input type="hidden" name="is_active" value="on" /><SubmitButton variant="secondary">Lưu</SubmitButton></> : <SubmitButton variant="secondary">Lưu</SubmitButton>}
              </ActionForm>
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}

async function StaffAccounts({ s }: { s: any }) {
  const [{ data: staff }, { data: profiles }] = await Promise.all([
    s.from("staff").select("id, code, full_name, position, departments(code, name)").eq("status", "working").order("code"),
    s.from("profiles").select("staff_id, email, role, is_active, must_change_password").not("staff_id", "is", null),
  ]);
  const acc = new Map<string, any>((profiles ?? []).map((p: any) => [p.staff_id, p]));
  const rows = ((staff ?? []) as any[]).map((x) => {
    const a = acc.get(x.id);
    return {
      id: x.id as string, code: x.code as string, name: x.full_name as string,
      position: [x.position, x.departments?.name].filter(Boolean).join(" · "),
      suggested: suggestRole(x.departments?.code, x.position),
      account: a ? { email: a.email as string, role: (a.role ?? null) as AppRole | null, active: !!a.is_active, waiting: !!a.must_change_password } : null,
    };
  });
  return <StaffAccountsForm rows={rows} />;
}

async function Departments({ s }: { s: any }) {
  const [{ data: deps }, { data: levels }] = await Promise.all([
    s.from("departments").select("id, code, name, school_levels(name)").order("name"),
    s.from("school_levels").select("id, name").order("sort_order"),
  ]);
  return (
    <Card title="Tổ / bộ phận">
      <ul className="mb-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {(deps ?? []).map((d: any) => <li key={d.id} className="rounded-lg border border-line p-3 text-sm"><span className="font-medium">{d.name}</span> <span className="text-muted">({d.code})</span>{d.school_levels && <p className="text-xs text-muted">Phụ trách cấp: {d.school_levels.name}</p>}</li>)}
      </ul>
      <ActionForm action={addDepartment} resetOnSuccess className="grid gap-3 sm:grid-cols-4">
        <Field label="Mã"><input name="code" required className="input" /></Field>
        <Field label="Tên"><input name="name" required className="input" /></Field>
        <Field label="Gắn với cấp học" hint="Tổ trưởng xem được lớp thuộc cấp này"><select name="level_id" className="input"><option value="">—</option>{(levels ?? []).map((l: any) => <option key={l.id} value={l.id}>{l.name}</option>)}</select></Field>
        <div className="flex items-end"><SubmitButton>Thêm</SubmitButton></div>
      </ActionForm>
    </Card>
  );
}

async function System({ s }: { s: any }) {
  const { data } = await s.from("app_settings").select("key, value");
  const v = Object.fromEntries((data ?? []).map((r: any) => [r.key, r.value]));
  return (
    <Card title="Cấu hình chung">
      <ActionForm action={updateSetting} className="max-w-xl space-y-4">
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="announcement_requires_approval" defaultChecked={v.announcement_requires_approval !== false} /> Thông báo cần Ban Giám hiệu duyệt trước khi phát hành</label>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="attendance_edit_requires_reason" defaultChecked={v.attendance_edit_requires_reason !== false} /> Sửa điểm danh sau khi xác nhận phải nhập lý do</label>
        <Field label="Dung lượng tệp tối đa (MB)"><input type="number" name="document_max_mb" min={1} max={50} defaultValue={v.document_max_mb ?? 10} className="input w-32" /></Field>
        <Field label="Định dạng tệp cho phép" hint="Phân cách bằng dấu phẩy"><input name="document_allowed_ext" defaultValue={(v.document_allowed_ext ?? []).join(", ")} className="input" /></Field>
        <p className="text-sm text-muted">Cổng phụ huynh: <Badge>{v.parent_portal_enabled ? "Đang bật" : "Chưa bật"}</Badge> (bật sau khi nhà trường xác nhận quy trình xác minh phụ huynh).</p>
        <SubmitButton>Lưu cấu hình</SubmitButton>
      </ActionForm>
    </Card>
  );
}

const MODULE_LABELS: Record<string, string> = {
  dashboard: "Tổng quan", assistant: "Trợ lý tra cứu", chat: "Tin nhắn", events: "Lịch công tác", announcements: "Thông báo",
  tasks: "Công việc", approvals: "Trình duyệt văn bản", documents: "Tài liệu", search: "Tìm kiếm",
  students: "Học sinh", classes: "Lớp học", staff: "Nhân sự", attendance: "Điểm danh", reports: "Báo cáo",
  menus: "Thực đơn", finance: "Tài chính", website: "Truyền thông", recruitment: "Tuyển dụng", portal: "Cổng học sinh",
};

async function MenuCards({ s }: { s: any }) {
  const [{ data: users }, { data: grants }, { data: deps }] = await Promise.all([
    s.from("profiles").select("id, email, full_name, role, is_active, staff:staff_id(position, departments(code, name))").eq("is_active", true).order("full_name"),
    s.from("profile_modules").select("profile_id, module"),
    s.from("departments").select("code, name").order("name"),
  ]);
  const byUser = new Map<string, Set<string>>();
  for (const g of (grants ?? []) as any[]) {
    if (!byUser.has(g.profile_id)) byUser.set(g.profile_id, new Set());
    byUser.get(g.profile_id)!.add(g.module);
  }
  const units = Object.keys(UNIT_LABELS) as WorkUnit[];
  const staffUsers = ((users ?? []) as any[]).filter((u) => u.role && u.role !== "parent");
  return (
    <div className="space-y-4">
      <Card title="Cách chia thẻ">
        <ul className="space-y-1 text-sm">
          <li><span className="font-medium">Thấy tất cả:</span> {LEADER_ROLES.map((r) => ROLE_LABELS[r]).join(", ")}.</li>
          <li><span className="font-medium">Thẻ chung cho mọi cán bộ:</span> {COMMON_MODULES.filter((m) => m !== "search").map((m) => MODULE_LABELS[m]).join(", ")}.</li>
          {units.map((u) => (
            <li key={u}>
              <span className="font-medium">{UNIT_LABELS[u]}:</span> thêm {UNIT_MODULES[u].map((m) => MODULE_LABELS[m]).join(", ")}
              <span className="text-muted"> (tổ: {(deps ?? []).filter((d: any) => DEPARTMENT_UNITS[String(d.code).toUpperCase()] === u).map((d: any) => d.name).join(", ") || "—"})</span>
            </li>
          ))}
          <li><span className="font-medium">Tuyển sinh:</span> Chủ đầu tư và đội tuyển sinh (thêm người ở mục Tuyển sinh → Đội tuyển sinh).</li>
          <li><span className="font-medium">Quản trị hệ thống:</span> có quyền ngang Ban giám đốc, thêm mục Cấu hình để cấp tài khoản.</li>
          <li><span className="font-medium">Truyền thông, Tuyển dụng</span> và các thẻ khác: bật thêm cho từng người ở bảng dưới.</li>
        </ul>
        <p className="mt-2 text-xs text-muted">Kế toán và Nhân viên y tế / bán trú được xếp theo vai trò. Người chưa gắn tổ được xếp theo vai trò (Giáo viên, Tổ trưởng → nhóm giáo viên; Nhân viên văn phòng → Tổ Văn phòng). Thẻ bổ sung chỉ hiện khi vai trò của người đó được phép dùng mục ấy. Thẻ bị ẩn thì trang tương ứng cũng bị chặn.</p>
      </Card>
      <Card title={`Thẻ bổ sung theo người (${staffUsers.length})`}>
        <ul className="divide-y divide-line">
          {staffUsers.map((u) => {
            const role = u.role as AppRole;
            const leader = LEADER_ROLES.includes(role);
            const dep = u.staff?.departments;
            const unit = workUnit(role, dep?.code ?? null);
            const mine = byUser.get(u.id) ?? new Set<string>();
            return (
              <li key={u.id} className="py-3">
                <ActionForm action={setModuleGrants} className="flex flex-wrap items-center gap-x-4 gap-y-2">
                  <input type="hidden" name="profile_id" value={u.id} />
                  <div className="min-w-56 text-sm">
                    <p className="font-medium">{u.full_name ?? u.email}</p>
                    <p className="text-xs text-muted">{ROLE_LABELS[role]}{dep ? ` · ${dep.name}` : ""}{u.staff?.position ? ` · ${u.staff.position}` : ""}</p>
                    <p className="text-xs text-muted">{leader ? "Thấy tất cả thẻ" : unit ? `Nhóm: ${UNIT_LABELS[unit]}` : "Chỉ thẻ chung"}</p>
                  </div>
                  {leader ? null : (
                    <>
                      {GRANTABLE_MODULES.map((m) => {
                        const inUnit = !!unit && UNIT_MODULES[unit].includes(m.key);
                        return (
                          <label key={m.key} className={clsx("flex items-center gap-1.5 text-sm", inUnit && "text-muted")}>
                            <input type="checkbox" name="module" value={m.key} defaultChecked={inUnit || mine.has(m.key)} disabled={inUnit} />
                            {m.label}
                          </label>
                        );
                      })}
                      <SubmitButton variant="secondary">Lưu</SubmitButton>
                    </>
                  )}
                </ActionForm>
              </li>
            );
          })}
        </ul>
        <p className="mt-2 text-xs text-muted">Ô mờ là thẻ đã có sẵn theo bộ phận. Nếu bảng này báo lỗi, cần chạy <code>supabase/migrations/0015_module_grants.sql</code>.</p>
      </Card>
    </div>
  );
}

const ACTIONS: Record<string, string> = { insert: "Tạo", update: "Sửa", delete: "Xóa", export: "Xuất dữ liệu", import: "Nhập dữ liệu", approve: "Duyệt", return: "Trả lại", invite: "Mời tài khoản", edit_after_confirm: "Sửa sau xác nhận" };

const FEEDBACK_STATUS: Record<string, string> = { new: "Mới", doing: "Đang xử lý", done: "Đã xong" };

async function Feedback({ s }: { s: any }) {
  const { data, error } = await s.from("feedback_reports").select("id, site, kind, content, page, sender_name, contact, status, created_at, sender:user_id(full_name)").order("created_at", { ascending: false }).limit(200);
  return (
    <Card title="200 phản hồi gần nhất">
      {error ? <p className="text-sm text-danger">Không tải được: {error.message}</p> : !data?.length ? <p className="text-sm text-muted">Chưa có báo lỗi hay đề xuất nào.</p> : (
        <TableWrap>
          <table className="table">
            <thead><tr><th>Thời gian</th><th>Loại</th><th>Web</th><th>Nội dung</th><th>Người gửi</th><th>Trạng thái</th></tr></thead>
            <tbody>
              {data.map((f: any) => (
                <tr key={f.id}>
                  <td className="whitespace-nowrap">{fmtDateTime(f.created_at)}</td>
                  <td><Badge tone={f.kind === "bug" ? "danger" : "info"}>{f.kind === "bug" ? "Báo lỗi" : "Đề xuất"}</Badge></td>
                  <td className="whitespace-nowrap">{f.site === "exam" ? "Khảo thí" : "Cổng quản trị"}</td>
                  <td className="min-w-64 whitespace-pre-wrap break-words">{f.content}{f.page && <span className="block text-xs text-muted">Mục: {f.page}</span>}</td>
                  <td>{f.sender?.full_name ?? f.sender_name ?? "—"}{f.contact && <span className="block text-xs text-muted">{f.contact}</span>}</td>
                  <td>
                    <ActionForm action={setFeedbackStatus} className="flex items-center gap-2">
                      <input type="hidden" name="id" value={f.id} />
                      <select key={f.status} name="status" defaultValue={f.status} className="input w-auto" aria-label="Trạng thái">{Object.entries(FEEDBACK_STATUS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
                      <SubmitButton variant="secondary">Lưu</SubmitButton>
                    </ActionForm>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </TableWrap>
      )}
    </Card>
  );
}

async function Audit({ s }: { s: any }) {
  const { data: logs } = await s.from("audit_logs").select("id, actor_id, action, entity, entity_id, detail, created_at").order("created_at", { ascending: false }).limit(200);
  const ids = Array.from(new Set((logs ?? []).map((l: any) => l.actor_id).filter(Boolean)));
  const { data: people } = ids.length ? await s.from("profiles").select("id, full_name").in("id", ids) : { data: [] };
  const names = new Map<string, string>((people ?? []).map((p: any) => [p.id, p.full_name]));
  return (
    <Card title="200 sự kiện gần nhất">
      <TableWrap>
        <table className="table">
          <thead><tr><th>Thời gian</th><th>Người thực hiện</th><th>Hành động</th><th>Đối tượng</th><th>Chi tiết</th></tr></thead>
          <tbody>
            {(logs ?? []).map((l: any) => (
              <tr key={l.id}>
                <td className="whitespace-nowrap">{fmtDateTime(l.created_at)}</td>
                <td>{l.actor_id ? names.get(l.actor_id) ?? "—" : "Hệ thống"}</td>
                <td>{ACTIONS[l.action] ?? l.action}</td>
                <td className="font-mono text-xs">{l.entity}</td>
                <td className="max-w-xs truncate text-xs text-muted">{l.detail ? JSON.stringify(l.detail) : ""}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </TableWrap>
    </Card>
  );
}
