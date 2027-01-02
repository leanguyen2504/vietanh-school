import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { requireModule } from "@/lib/auth";
import { fmtDate, todayVN } from "@/lib/format";
import { DAY_LABEL, SESSION_LABEL, daysOf, loadTimetable, slotRows, weeklyPeriods, type TtEntry } from "@/lib/timetable";
import { Card, EmptyState, PageHeader, TableWrap } from "@/components/ui";

/** Thời khóa biểu toàn trường: cột = lớp, hàng = thứ / buổi / tiết (giống bản Excel nhà trường dùng) */
export default async function SchoolTimetable() {
  const ctx = await requireModule("classes");
  const rows = ctx.year ? await loadTimetable(ctx, { yearId: ctx.year.id }, todayVN()) : [];
  if (!rows.length) {
    return (
      <>
        <Link href="/classes" className="mb-3 inline-flex items-center gap-1 text-sm text-muted hover:text-ink"><ArrowLeft className="h-4 w-4" /> Lớp học</Link>
        <PageHeader title="Thời khóa biểu" />
        <Card><EmptyState title="Chưa có thời khóa biểu" /></Card>
      </>
    );
  }
  const classes = [...new Map(rows.map((r) => [r.class_id, r.classes?.name ?? ""])).entries()].sort((a, b) => a[1].localeCompare(b[1], "vi", { numeric: true }));
  const days = daysOf(rows);
  const slots = slotRows(rows);
  const froms = [...new Set(rows.map((r) => r.effective_from))].sort();

  const byStaff = new Map<string, { name: string; rows: TtEntry[] }>();
  for (const r of rows) {
    const k = r.staff_id ?? `label:${r.teacher_label}`;
    const cur = byStaff.get(k) ?? { name: r.staff?.full_name ?? r.teacher_label ?? "—", rows: [] };
    cur.rows.push(r);
    byStaff.set(k, cur);
  }
  const teachers = [...byStaff.entries()].map(([k, v]) => ({ id: k, ...v, n: weeklyPeriods(v.rows), subjects: [...new Set(v.rows.map((r) => r.subject))] }))
    .sort((a, b) => b.n - a.n);

  return (
    <>
      <Link href="/classes" className="mb-3 inline-flex items-center gap-1 text-sm text-muted hover:text-ink"><ArrowLeft className="h-4 w-4" /> Lớp học</Link>
      <PageHeader title="Thời khóa biểu" description={`Năm học ${ctx.year?.name} · áp dụng từ ${froms.map((d) => fmtDate(d)).join(", ")}`} />
      <Card className="mb-4">
        <div className="-mx-4 overflow-x-auto px-4">
          <table className="w-full min-w-[900px] table-fixed border-collapse text-xs">
            <thead>
              <tr className="bg-brand-soft text-brand-dark">
                <th className="w-20 border border-line p-1.5 text-left">Thứ</th>
                <th className="w-28 border border-line p-1.5 text-left">Tiết</th>
                {classes.map(([id, name]) => <th key={id} className="border border-line p-1.5 text-left"><Link href={`/classes/${id}`} className="hover:underline">{name}</Link></th>)}
              </tr>
            </thead>
            <tbody>
              {days.map((d) => slots.filter((s) => rows.some((r) => r.day === d && r.session === s.session && r.period === s.period)).map((s, i, arr) => (
                <tr key={`${d}-${s.session}-${s.period}`} className={i === 0 ? "border-t-4 border-t-brand/40" : ""}>
                  {i === 0 && <th rowSpan={arr.length} className="border border-line bg-page p-1.5 text-left align-top">{DAY_LABEL[d]}</th>}
                  <th className="border border-line bg-page p-1.5 text-left font-normal">{SESSION_LABEL[s.session]} {s.period}<span className="block text-muted">{s.time}</span></th>
                  {classes.map(([id]) => {
                    const cell = rows.filter((r) => r.class_id === id && r.day === d && r.session === s.session && r.period === s.period);
                    return (
                      <td key={id} className="border border-line p-1.5 align-top">
                        {cell.map((r) => (
                          <div key={r.id} title={r.note ?? undefined}>
                            <span className="font-medium text-ink">{r.subject}</span>{r.detail && <span className="text-muted"> ({r.detail})</span>}
                            <span className="block text-muted">{r.staff?.full_name ?? r.teacher_label}</span>
                          </div>
                        ))}
                      </td>
                    );
                  })}
                </tr>
              )))}
            </tbody>
          </table>
        </div>
      </Card>
      <Card title="Số tiết mỗi tuần theo giáo viên">
        <p className="mb-2 text-xs text-muted">Tiết học ghép nhóm nhiều lớp chỉ tính một lần.</p>
        <TableWrap>
        <table className="table">
          <thead><tr><th>Giáo viên</th><th>Môn</th><th className="text-right">Tiết/tuần</th></tr></thead>
          <tbody>
            {teachers.map((t) => (
              <tr key={t.id}>
                <td>{t.id.startsWith("label:") ? t.name : <Link className="link" href={`/staff/${t.id}`}>{t.name}</Link>}</td>
                <td className="text-muted">{t.subjects.join(", ")}</td>
                <td className="text-right font-medium">{t.n}</td>
              </tr>
            ))}
          </tbody>
        </table>
        </TableWrap>
      </Card>
    </>
  );
}
