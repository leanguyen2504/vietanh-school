import Link from "next/link";
import clsx from "clsx";
import { requireModule, type Ctx } from "@/lib/auth";
import { can, PERMS } from "@/lib/roles";
import { fmtDate } from "@/lib/format";
import { ActionButton, ActionForm, SubmitButton } from "@/components/forms";
import { Thread, type Msg } from "@/components/thread";
import { Alert, Badge, Card, EmptyState, Field, PageHeader, TableWrap } from "@/components/ui";
import { createOffering, decideRegistration, issueStudentAccount, replyStudent, setOfferingStatus, togglePortal } from "./actions";

export const metadata = { title: "Cổng học sinh — Việt Anh Portal" };

const REG: Record<string, { label: string; tone: "warning" | "success" | "danger" | "neutral" }> = {
  pending: { label: "Chờ duyệt", tone: "warning" }, approved: { label: "Đã nhận", tone: "success" },
  rejected: { label: "Từ chối", tone: "danger" }, cancelled: { label: "Đã hủy", tone: "neutral" },
};
const OFFER: Record<string, { label: string; tone: "warning" | "success" | "neutral" }> = {
  draft: { label: "Bản nháp", tone: "neutral" }, open: { label: "Đang mở", tone: "success" }, closed: { label: "Đã đóng", tone: "neutral" },
};

export default async function StudentDeskPage({ searchParams }: { searchParams: Promise<{ tab?: string; hs?: string; gv?: string }> }) {
  const sp = await searchParams;
  const ctx = await requireModule("portal");
  const manage = can(ctx.role, PERMS.manageStudents);
  const tabs = [{ k: "dang-ky", label: "Lớp mở đăng ký" }, { k: "tin-nhan", label: "Tin nhắn" }, ...(manage ? [{ k: "tai-khoan", label: "Tài khoản học sinh" }] : [])];
  const tab = tabs.some((t) => t.k === sp.tab) ? sp.tab! : "dang-ky";
  const { data: setting } = await ctx.supabase.from("app_settings").select("value").eq("key", "student_portal_enabled").maybeSingle();
  const on = setting?.value === true;

  return (
    <>
      <PageHeader
        title="Cổng học sinh" description="Những gì học sinh thấy và gửi lên khi đăng nhập bằng mã học sinh."
        actions={setting && ctx.role === "admin" && (
          <ActionButton action={togglePortal} fields={{ on: String(!on) }} variant={on ? "secondary" : "primary"} confirm={on ? "Đóng Cổng học sinh? Học sinh sẽ không đăng nhập được." : "Mở Cổng học sinh cho mọi học sinh đã có tài khoản?"}>{on ? "Đóng cổng" : "Mở cổng"}</ActionButton>
        )}
      />
      {!setting ? <Alert tone="warning">Cổng học sinh chưa được cài vào cơ sở dữ liệu.</Alert> : (
        <>
          {!on && <div className="mb-4"><Alert tone="info">Cổng đang đóng. Bạn vẫn chuẩn bị lớp và tài khoản được, học sinh chưa vào được.</Alert></div>}
          <nav className="mb-4 flex gap-1 overflow-x-auto border-b border-line" aria-label="Mục của Cổng học sinh">
            {tabs.map((t) => (
              <Link key={t.k} href={`?tab=${t.k}`} aria-current={tab === t.k ? "page" : undefined} className={clsx("whitespace-nowrap border-b-2 px-3 py-2 text-sm font-medium", tab === t.k ? "border-brand text-brand-dark" : "border-transparent text-muted hover:text-ink")}>{t.label}</Link>
            ))}
          </nav>
          {tab === "dang-ky" && <Offerings ctx={ctx} manage={manage} />}
          {tab === "tin-nhan" && <Messages ctx={ctx} hs={sp.hs} gv={sp.gv} />}
          {tab === "tai-khoan" && <Accounts ctx={ctx} />}
        </>
      )}
    </>
  );
}

async function Offerings({ ctx, manage }: { ctx: Ctx; manage: boolean }) {
  const s = ctx.supabase;
  const [{ data: offers }, { data: grades }, { data: staff }] = await Promise.all([
    s.from("study_offerings").select("id, title, schedule, capacity, closes_on, status, grade_ids, staff(full_name), study_registrations(id, status, created_at, students(id, code, full_name))")
      .eq("academic_year_id", ctx.year?.id ?? "").order("created_at", { ascending: false }),
    s.from("grades").select("id, name, grade_number, school_levels!inner(is_active)").eq("school_levels.is_active", true).order("grade_number"),
    manage ? s.from("staff").select("id, full_name").eq("status", "working").order("full_name") : Promise.resolve({ data: [] as any[] }),
  ]);
  const gradeName = new Map(((grades ?? []) as any[]).map((g) => [g.id, g.name]));
  return (
    <div className="space-y-4">
      {manage && (
        <details className="rounded-xl border border-line bg-surface p-4">
          <summary className="cursor-pointer font-medium text-brand-dark">+ Thêm lớp cho học sinh đăng ký</summary>
          <ActionForm action={createOffering} resetOnSuccess className="mt-4 grid gap-3 sm:grid-cols-2">
            <Field label="Tên lớp"><input name="title" required maxLength={120} className="input" placeholder="Câu lạc bộ Mỹ thuật" /></Field>
            <Field label="Lịch học"><input name="schedule" maxLength={200} className="input" placeholder="Chiều thứ Tư, 16h00–17h00" /></Field>
            <Field label="Giáo viên"><select name="staff_id" className="input"><option value="">Chưa chọn</option>{(staff ?? []).map((x: any) => <option key={x.id} value={x.id}>{x.full_name}</option>)}</select></Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Số chỗ" hint="Để trống là không giới hạn"><input type="number" name="capacity" min={1} max={500} className="input" /></Field>
              <Field label="Hạn đăng ký"><input type="date" name="closes_on" className="input" /></Field>
            </div>
            <Field label="Mô tả" className="sm:col-span-2"><textarea name="description" rows={2} maxLength={1000} className="input" /></Field>
            <fieldset className="sm:col-span-2">
              <legend className="label">Dành cho khối (không chọn là mọi khối)</legend>
              <div className="flex flex-wrap gap-x-4 gap-y-2 text-sm">{(grades ?? []).map((g: any) => <label key={g.id} className="flex items-center gap-1.5"><input type="checkbox" name="grade" value={g.id} /> {g.name}</label>)}</div>
            </fieldset>
            <div><SubmitButton>Lưu bản nháp</SubmitButton></div>
          </ActionForm>
        </details>
      )}
      {!offers?.length && <EmptyState title="Chưa có lớp nào" description={manage ? "Thêm lớp, rồi bấm Mở đăng ký để học sinh nhìn thấy." : undefined} />}
      {((offers ?? []) as any[]).map((o) => {
        const regs = o.study_registrations.filter((r: any) => r.status !== "cancelled").sort((a: any, b: any) => a.created_at.localeCompare(b.created_at));
        return (
          <Card key={o.id} title={<span className="flex flex-wrap items-center gap-2">{o.title} <Badge tone={OFFER[o.status].tone}>{OFFER[o.status].label}</Badge></span>}
            actions={manage && (o.status === "open"
              ? <ActionButton action={setOfferingStatus} fields={{ id: o.id, status: "closed" }}>Đóng đăng ký</ActionButton>
              : <ActionButton action={setOfferingStatus} fields={{ id: o.id, status: "open" }} confirm={`Mở đăng ký ${o.title} cho học sinh?`}>Mở đăng ký</ActionButton>)}>
            <p className="text-sm text-muted">
              {[o.schedule, o.staff?.full_name, o.grade_ids.length ? o.grade_ids.map((g: string) => gradeName.get(g) ?? "").filter(Boolean).join(", ") : "Mọi khối", o.capacity ? `${o.capacity} chỗ` : null, o.closes_on && `Hạn ${fmtDate(o.closes_on)}`].filter(Boolean).join(" · ")}
            </p>
            {regs.length > 0 && (
              <ul className="mt-3 divide-y divide-line text-sm">
                {regs.map((r: any) => (
                  <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                    <span><span className="font-medium">{r.students?.full_name ?? "Học sinh"}</span> <span className="text-muted">{r.students?.code}</span></span>
                    <span className="flex items-center gap-2">
                      <Badge tone={REG[r.status].tone}>{REG[r.status].label}</Badge>
                      {manage && r.status !== "approved" && <ActionButton action={decideRegistration} fields={{ id: r.id, status: "approved" }}>Nhận</ActionButton>}
                      {manage && r.status !== "rejected" && <ActionButton action={decideRegistration} fields={{ id: r.id, status: "rejected" }} variant="ghost" confirm={`Từ chối ${r.students?.full_name ?? "học sinh này"}?`}>Từ chối</ActionButton>}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        );
      })}
    </div>
  );
}

async function Messages({ ctx, hs, gv }: { ctx: Ctx; hs?: string; gv?: string }) {
  const s = ctx.supabase;
  // RLS: giáo viên chỉ nhận tin của mình; Ban giám đốc và Ban Giám hiệu nhận tất cả
  const { data } = await s.from("student_messages").select("id, student_id, staff_id, from_student, body, created_at, read_at, students(full_name), staff(full_name)").order("created_at", { ascending: false }).limit(1000);
  const all = (data ?? []) as any[];
  const threads = new Map<string, { hs: string; gv: string; student: string; teacher: string; unread: number; last: string }>();
  for (const m of all) {
    const k = `${m.student_id}|${m.staff_id}`;
    const t = threads.get(k) ?? { hs: m.student_id, gv: m.staff_id, student: m.students?.full_name ?? "Học sinh", teacher: m.staff?.full_name ?? "Giáo viên", unread: 0, last: m.body };
    if (m.from_student && !m.read_at) t.unread++;
    threads.set(k, t);
  }
  const mineId = ctx.staffId;
  const open = hs ? { hs, gv: gv ?? mineId ?? "" } : null;
  const mine = !!open && open.gv === mineId;
  const msgs = open ? (all.filter((m) => m.student_id === open.hs && m.staff_id === open.gv).reverse() as Msg[]) : [];
  const teaches = mineId && (ctx.role === "teacher" || ctx.role === "head");
  const { data: pupils } = teaches && ctx.year
    ? await s.from("students").select("id, full_name, enrollments!inner(status, academic_year_id, classes(name))").eq("status", "studying").eq("enrollments.status", "active").eq("enrollments.academic_year_id", ctx.year.id).order("full_name").limit(500)
    : { data: [] as any[] };
  const openName = open && (threads.get(`${open.hs}|${open.gv}`)?.student ?? ((pupils ?? []) as any[]).find((p) => p.id === open.hs)?.full_name);
  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_2fr]">
      <Card title="Cuộc trò chuyện">
        {!!pupils?.length && (
          <form method="get" className="mb-3 flex gap-2">
            <input type="hidden" name="tab" value="tin-nhan" />
            <select name="hs" required className="input" aria-label="Chọn học sinh để nhắn" defaultValue=""><option value="" disabled>Nhắn cho học sinh…</option>{(pupils as any[]).map((p) => <option key={p.id} value={p.id}>{p.full_name} ({p.enrollments[0]?.classes?.name})</option>)}</select>
            <button className="rounded-lg border border-line px-3 text-sm font-medium hover:bg-page">Mở</button>
          </form>
        )}
        {!threads.size ? <p className="text-sm text-muted">Chưa có tin nhắn nào.</p> : (
          <ul className="divide-y divide-line text-sm">
            {[...threads.values()].map((t) => (
              <li key={`${t.hs}${t.gv}`}>
                <Link href={`?tab=tin-nhan&hs=${t.hs}&gv=${t.gv}`} className={clsx("block rounded-lg px-2 py-2 hover:bg-page", open?.hs === t.hs && open.gv === t.gv && "bg-brand-soft")}>
                  <span className="flex justify-between gap-2"><span className="font-medium">{t.student}</span>{t.unread > 0 && <Badge tone="danger">{t.unread} chưa trả lời</Badge>}</span>
                  {t.gv !== mineId && <span className="block text-muted">với {t.teacher}</span>}
                  <span className="block truncate text-muted">{t.last}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Card>
      <Card title={openName ?? "Nội dung"}>
        {!open ? <p className="text-sm text-muted">Chọn một cuộc trò chuyện để xem.</p> : (
          <>
            <Thread messages={msgs} mine="staff" />
            {mine ? (
              <ActionForm action={replyStudent} resetOnSuccess className="mt-4 space-y-2">
                <input type="hidden" name="student_id" value={open.hs} />
                <Field label="Trả lời"><textarea name="body" rows={3} maxLength={1000} required className="input" /></Field>
                <SubmitButton pendingText="Đang gửi…">Gửi</SubmitButton>
              </ActionForm>
            ) : <p className="mt-4 text-sm text-muted">Bạn chỉ xem được cuộc trò chuyện này, không trả lời thay giáo viên.</p>}
          </>
        )}
      </Card>
    </div>
  );
}

async function Accounts({ ctx }: { ctx: Ctx }) {
  const [{ data: students }, { data: accs }] = await Promise.all([
    ctx.supabase.from("students").select("id, code, full_name, enrollments!inner(status, academic_year_id, classes(name))").eq("status", "studying")
      .eq("enrollments.status", "active").eq("enrollments.academic_year_id", ctx.year?.id ?? "").limit(1000),
    ctx.supabase.from("student_accounts").select("student_id"),
  ]);
  const has = new Set(((accs ?? []) as any[]).map((a) => a.student_id));
  const cls = (x: any) => x.enrollments[0]?.classes?.name ?? "";
  const rows = ((students ?? []) as any[]).sort((a, b) => cls(a).localeCompare(cls(b), "vi", { numeric: true }) || a.full_name.localeCompare(b.full_name, "vi"));
  return (
    <Card title={`Đã cấp ${rows.filter((r) => has.has(r.id)).length} trên ${rows.length} học sinh`}>
      <p className="mb-3 text-sm text-muted">Học sinh đăng nhập bằng mã học sinh và mật khẩu tạm, lần đầu phải đổi mật khẩu. Với học sinh nhỏ, đưa mật khẩu cho phụ huynh.</p>
      {!rows.length ? <EmptyState title="Chưa có học sinh trong năm học này" /> : (
        <TableWrap>
          <table className="table">
            <thead><tr><th>Lớp</th><th>Học sinh</th><th>Mã</th><th>Tài khoản</th></tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id}>
                  <td>{cls(r)}</td><td className="font-medium">{r.full_name}</td><td>{r.code}</td>
                  <td>{has.has(r.id)
                    ? <ActionButton action={issueStudentAccount} fields={{ student_id: r.id }} variant="ghost" confirm={`Đặt lại mật khẩu của ${r.full_name}? Mật khẩu cũ sẽ không dùng được nữa.`}>Cấp lại mật khẩu</ActionButton>
                    : <ActionButton action={issueStudentAccount} fields={{ student_id: r.id }}>Cấp tài khoản</ActionButton>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </TableWrap>
      )}
    </Card>
  );
}
