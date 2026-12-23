import { fetchAll, getCtx } from "@/lib/auth";
import { StatusBadge } from "@/components/quality-ui";
import { Alert, Card, EmptyState, PageHeader, TableWrap } from "@/components/ui";
import { classStatus, teacherSummary, type ClassRow } from "@/lib/quality";
import { num, pct } from "@/lib/labels";

export default async function TeachersPage() {
  const { supabase, year } = await getCtx();
  if (!year) return <EmptyState title="Chưa có năm học" />;
  const [rows, links, { data: staff }] = await Promise.all([
    fetchAll<ClassRow>((a, b) => supabase.from("exam_v_class").select("*").eq("academic_year_id", year.id).order("program_id").order("class_id").range(a, b)),
    fetchAll((a, b) => supabase.from("exam_v_teacher").select("*").order("staff_id").order("program_id").order("class_id").range(a, b)),
    supabase.from("staff").select("id, full_name").limit(1000),
  ]);
  const at = new Map(rows.map((r) => [`${r.program_id}|${r.class_id}`, r]));
  const co = new Map<string, number>();
  links.forEach((l: any) => { const k = `${l.program_id}|${l.class_id}`; co.set(k, (co.get(k) ?? 0) + 1); });
  const name = new Map((staff ?? []).map((s: any) => [s.id, s.full_name]));
  const by = new Map<string, { r: ClassRow; via: string; shared: boolean }[]>();
  links.forEach((l: any) => { const k = `${l.program_id}|${l.class_id}`; const r = at.get(k); if (r) by.set(l.staff_id, [...(by.get(l.staff_id) ?? []), { r, via: l.via, shared: (co.get(k) ?? 0) > 1 }]); });
  const list = [...by.entries()].map(([id, items]) => ({ id, name: name.get(id) ?? "—", items: items.sort((a, b) => a.r.sort_order - b.r.sort_order || a.r.grade_number - b.r.grade_number), sum: teacherSummary(items.map((i) => i.r)) }))
    .sort((a, b) => a.name.split(" ").pop()!.localeCompare(b.name.split(" ").pop()!, "vi"));
  return (
    <>
      <PageHeader title="Chất lượng giảng dạy" description={`Năm học ${year.name}. Kết quả học sinh của từng giáo viên so với KPI của lớp và môn họ dạy.`} />
      <div className="mb-4"><Alert>Đây là một nguồn tham khảo, không thay cho dự giờ và đánh giá theo chuẩn nghề nghiệp. Kết quả còn phụ thuộc đầu vào của học sinh, vì vậy nên xem kèm cột tiến bộ. Lớp chưa đủ 80% học sinh có bài thì chưa kết luận.</Alert></div>
      <Card>
        {!list.length ? <EmptyState title="Chưa có phân công giảng dạy khớp với chương trình" description="Phân công lớp và môn cho giáo viên trong Cổng quản trị, mục Lớp học." /> : (
          <div className="divide-y divide-line">
            {list.map((t) => (
              <details key={t.id} className="py-3 first:pt-0 last:pb-0">
                <summary className="cursor-pointer">
                  <span className="inline-flex w-[calc(100%-1.5rem)] flex-wrap items-center gap-x-5 gap-y-1 align-middle">
                    <span className="min-w-44 flex-1 font-medium">{t.name}</span>
                    <span className="text-sm text-muted">Hoàn thành KPI <strong className="text-ink">{pct(t.sum.completion)}</strong></span>
                    <span className="text-sm text-muted">Trung bình <strong className="text-ink">{pct(t.sum.avg)}</strong></span>
                    <span className="text-sm text-muted">Tiến bộ <strong className="text-ink">{t.sum.growth == null ? "—" : `${t.sum.growth > 0 ? "+" : ""}${num(t.sum.growth)}`}</strong></span>
                    <StatusBadge s={t.sum.status} />
                    {!!t.sum.notes.length && <span className="w-full text-xs text-muted">{t.sum.notes.join(". ")}.</span>}
                  </span>
                </summary>
                <div className="mt-3"><TableWrap><table className="table">
                  <thead><tr><th>Môn</th><th>Lớp</th><th className="text-right">Có kết quả</th><th className="text-right">Trung bình / KPI</th><th className="text-right">Học sinh đáp ứng / KPI</th><th className="text-right">Tiến bộ</th><th>So với KPI</th></tr></thead>
                  <tbody>{t.items.map(({ r, via, shared }) => (
                    <tr key={r.program_id + r.class_id}><td>{r.subject_name}{via === "homeroom" && <span className="block text-xs text-muted">tính theo chủ nhiệm</span>}{shared && <span className="block text-xs text-muted">nhiều giáo viên cùng dạy</span>}</td><td>{r.class_name}</td>
                      <td className="text-right tabular-nums">{r.assessed}/{r.enrolled}</td><td className="whitespace-nowrap text-right tabular-nums">{pct(r.avg_pct)} / {pct(r.kpi_avg_pct)}</td><td className="whitespace-nowrap text-right tabular-nums">{pct(r.pass_rate)} / {pct(r.kpi_pass_rate)}</td>
                      <td className="text-right tabular-nums">{r.avg_growth == null ? "—" : `${r.avg_growth > 0 ? "+" : ""}${num(r.avg_growth)}`}</td><td><StatusBadge s={classStatus(r)} /></td></tr>))}</tbody>
                </table></TableWrap></div>
              </details>
            ))}
          </div>
        )}
      </Card>
    </>
  );
}
