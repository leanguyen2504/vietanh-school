import Link from "next/link";
import { redirect } from "next/navigation";
import clsx from "clsx";
import { requireAdmissions } from "@/lib/auth";
import { cleanSearch, pageOf, PAGE_SIZE } from "@/lib/queries";
import { parseSort, sortedPage } from "@/lib/sort";
import { fmtDate, todayVN } from "@/lib/format";
import { admissionPeople, admissionsPerms, gradeOptions, OPEN_STAGES, SOURCES, STAGE_LABEL, STAGE_TONE, STAGES } from "@/lib/admissions";
import { Alert, Badge, ButtonLink, Card, EmptyState, PageHeader, Pagination, SortInputs, SortTh, TableWrap, btn } from "@/components/ui";
import { AdmissionsTabs } from "../tabs";

type SP = { stage?: string; source?: string; owner?: string; grade?: string; q?: string; view?: string; page?: string; sort?: string; dir?: string };

export default async function LeadsPage({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const ctx = await requireAdmissions();
  const perms = admissionsPerms(ctx);
  if (!perms.leads) redirect("/admissions?denied=1");
  const today = todayVN();
  const page = pageOf(sp.page);
  const board = sp.view === "board";
  const [grades, people] = await Promise.all([gradeOptions(ctx), perms.seeAll ? admissionPeople(ctx) : Promise.resolve([])]);
  const gradeName = Object.fromEntries(grades.map((g) => [g.id, g.name]));

  let q = ctx.supabase
    .from("admission_leads")
    .select("id, student_name, parent_name, parent_phone, stage, source, grade_id, grade:grade_id(grade_number), next_follow_up, last_contact_at, created_at, owner:owner_id(full_name), referrer:referrer_staff_id(full_name), referrer_name", { count: "exact" });
  if (ctx.year) q = q.or(`academic_year_id.eq.${ctx.year.id},academic_year_id.is.null`);
  const stage = sp.stage && (sp.stage === "all" || STAGE_LABEL[sp.stage]) ? sp.stage : "";
  if (!board) {
    if (stage && stage !== "all") q = q.eq("stage", stage);
    else if (!stage) q = q.in("stage", OPEN_STAGES);
  }
  if (sp.source && SOURCES[sp.source]) q = q.eq("source", sp.source);
  if (sp.grade && /^[0-9a-f-]{36}$/.test(sp.grade)) q = q.eq("grade_id", sp.grade);
  if (sp.owner === "me") q = q.eq("owner_id", ctx.userId);
  else if (sp.owner === "none") q = q.is("owner_id", null);
  else if (sp.owner && /^[0-9a-f-]{36}$/.test(sp.owner)) q = q.eq("owner_id", sp.owner);
  const term = cleanSearch(sp.q);
  if (term) q = q.or(`student_name.ilike.%${term}%,parent_name.ilike.%${term}%,parent_phone.ilike.%${term}%`);
  const sort = parseSort(sp, {
    created: "created_at", student: "student_name", grade: "grade(grade_number)", parent: "parent_name", source: "source",
    referrer: "referrer(full_name)", owner: "owner(full_name)", stage: "stage", follow: "next_follow_up",
  }, { key: "created", dir: "desc" });
  const person: Record<string, (l: any) => string | null | undefined> = {
    student: (l) => l.student_name, parent: (l) => l.parent_name, referrer: (l) => l.referrer?.full_name, owner: (l) => l.owner?.full_name,
  };
  const { data, count, error } = board
    ? await q.order("created_at", { ascending: false }).limit(300)
    : await sortedPage<any>(q, sort, page, PAGE_SIZE, person[sort.key] && { value: person[sort.key], names: true });
  const rows = (data ?? []) as any[];
  const qs = (patch: Partial<SP>) => {
    const u = new URLSearchParams();
    Object.entries({ ...sp, ...patch }).forEach(([k, v]) => v && k !== "page" && u.set(k, v));
    return "?" + u.toString();
  };

  return (
    <>
      <PageHeader
        title="Tuyển sinh"
        description={perms.seeAll ? "Mọi hồ sơ đăng ký, tư vấn của năm học đang chọn." : "Các hồ sơ bạn giới thiệu hoặc được giao tư vấn."}
        actions={<ButtonLink href="/admissions/leads/new">+ Thêm hồ sơ</ButtonLink>}
      />
      <AdmissionsTabs ctx={ctx} active="leads" />
      <Card>
        <form className="mb-4 grid gap-2 sm:grid-cols-3 lg:grid-cols-6">
          <input type="hidden" name="view" value={sp.view ?? ""} />
          <SortInputs sort={sort} />
          <input name="q" defaultValue={sp.q ?? ""} placeholder="Tên học sinh, phụ huynh, SĐT" className="input lg:col-span-2" aria-label="Tìm" />
          {!board && (
            <select name="stage" defaultValue={stage} className="input" aria-label="Bước">
              <option value="">Đang chăm sóc</option>
              <option value="all">Tất cả các bước</option>
              {STAGES.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}
            </select>
          )}
          <select name="grade" defaultValue={sp.grade ?? ""} className="input" aria-label="Khối">
            <option value="">Mọi khối</option>
            {grades.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
          </select>
          <select name="source" defaultValue={sp.source ?? ""} className="input" aria-label="Nguồn">
            <option value="">Mọi nguồn</option>
            {Object.entries(SOURCES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
          {perms.seeAll && (
            <select name="owner" defaultValue={sp.owner ?? ""} className="input" aria-label="Người phụ trách">
              <option value="">Mọi người phụ trách</option>
              <option value="me">Tôi phụ trách</option>
              <option value="none">Chưa giao</option>
              {people.map((p) => <option key={p.id} value={p.id}>{p.full_name}</option>)}
            </select>
          )}
          <div className="flex gap-2">
            <button className={btn("primary")}>Lọc</button>
            <Link className={btn("secondary")} href={qs({ view: board ? "" : "board" })}>{board ? "Dạng bảng" : "Dạng cột"}</Link>
          </div>
        </form>

        {error ? <Alert tone="danger">Không tải được: {error.message}</Alert> : !rows.length ? (
          <EmptyState title="Chưa có hồ sơ" description="Thêm hồ sơ khi có phụ huynh hỏi về trường, hoặc gửi link đăng ký cho phụ huynh." />
        ) : board ? (
          <div className="-mx-4 overflow-x-auto px-4 pb-2 [scrollbar-width:thin]">
            <div className="grid min-w-[1200px] grid-cols-6 gap-3">
              {STAGES.map((s) => {
                const col = rows.filter((r) => r.stage === s.key);
                return (
                  <div key={s.key} className="rounded-xl bg-page p-2">
                    <div className="mb-2 flex items-start justify-between gap-2 px-1">
                      <span className="min-w-0 break-words text-sm font-semibold leading-snug text-ink">{s.label}</span>
                      <span className="shrink-0 rounded-full bg-surface px-2 text-xs text-muted">{col.length}</span>
                    </div>
                    <div className="space-y-2">
                      {col.map((r) => (
                        <Link key={r.id} href={`/admissions/leads/${r.id}`} className="block rounded-lg border border-line bg-surface p-2 text-sm hover:border-brand/40">
                          <p className="font-medium text-ink">{r.student_name}</p>
                          <p className="text-xs text-muted">{r.grade_id ? gradeName[r.grade_id] : "Chưa chọn khối"} · {r.parent_name ?? ""}</p>
                          <p className="mt-1 text-xs text-muted">{r.owner?.full_name ?? "Chưa giao"}</p>
                          {r.next_follow_up && OPEN_STAGES.includes(r.stage) && (
                            <p className={clsx("mt-1 text-xs", r.next_follow_up <= today ? "font-medium text-danger" : "text-muted")}>Hẹn: {fmtDate(r.next_follow_up)}</p>
                          )}
                        </Link>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ) : (
          <>
            <TableWrap>
              <table className="table">
                <thead><tr><SortTh k="student" sort={sort} params={sp as any}>Học sinh</SortTh><SortTh k="grade" sort={sort} params={sp as any}>Khối</SortTh><SortTh k="parent" sort={sort} params={sp as any}>Phụ huynh</SortTh><SortTh k="source" sort={sort} params={sp as any}>Nguồn</SortTh><SortTh k="referrer" sort={sort} params={sp as any}>Người giới thiệu</SortTh><SortTh k="owner" sort={sort} params={sp as any}>Phụ trách</SortTh><SortTh k="stage" sort={sort} params={sp as any}>Bước</SortTh><SortTh k="follow" sort={sort} params={sp as any}>Hẹn gọi lại</SortTh></tr></thead>
                <tbody>
                  {rows.map((r) => (
                    <tr key={r.id} className="hover:bg-page">
                      <td><Link className="link" href={`/admissions/leads/${r.id}`}>{r.student_name}</Link></td>
                      <td>{r.grade_id ? gradeName[r.grade_id] : "—"}</td>
                      <td>{r.parent_name ?? "—"}<span className="block text-xs text-muted">{r.parent_phone}</span></td>
                      <td className="text-muted">{SOURCES[r.source]}</td>
                      <td>{r.referrer?.full_name ?? r.referrer_name ?? "—"}</td>
                      <td>{r.owner?.full_name ?? <span className="text-muted">Chưa giao</span>}</td>
                      <td><Badge tone={STAGE_TONE[r.stage]}>{STAGE_LABEL[r.stage]}</Badge></td>
                      <td className={clsx("whitespace-nowrap", r.next_follow_up && r.next_follow_up <= today && OPEN_STAGES.includes(r.stage) && "font-medium text-danger")}>{fmtDate(r.next_follow_up)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </TableWrap>
            <Pagination page={page} pageSize={PAGE_SIZE} total={count ?? 0} params={sp as any} />
          </>
        )}
      </Card>
    </>
  );
}
