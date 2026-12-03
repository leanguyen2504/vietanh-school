import { requireModule } from "@/lib/auth";
import { admissionsPerms, gradeOptions, programOptions } from "@/lib/admissions";
import { ActionButton, ActionForm, SubmitButton } from "@/components/forms";
import { Badge, Card, EmptyState, Field, PageHeader, TableWrap } from "@/components/ui";
import { AdmissionsTabs } from "../tabs";
import { saveProgram, saveTargets, toggleProgram } from "../actions";

export default async function ProgramsPage() {
  const ctx = await requireModule("admissions");
  const perms = admissionsPerms(ctx);
  const [programs, grades, { data: levels }, targetsRes] = await Promise.all([
    programOptions(ctx, !perms.manage),
    gradeOptions(ctx),
    ctx.supabase.from("school_levels").select("id, name").eq("is_active", true).order("sort_order"),
    ctx.year ? ctx.supabase.from("admission_targets").select("grade_id, target").eq("academic_year_id", ctx.year.id) : Promise.resolve({ data: [] } as any),
  ]);
  const levelName = Object.fromEntries((levels ?? []).map((l: any) => [l.id, l.name]));
  const targets = Object.fromEntries(((targetsRes.data ?? []) as any[]).map((t) => [t.grade_id, t.target]));

  const programFields = (p?: any) => (
    <>
      {p && <input type="hidden" name="id" value={p.id} />}
      <Field label="Tên chương trình *" className="sm:col-span-2"><input name="name" required defaultValue={p?.name} className="input" placeholder="VD: Tiểu học song ngữ Cambridge" /></Field>
      <Field label="Cấp học">
        <select name="level_id" defaultValue={p?.level_id ?? ""} className="input"><option value="">Mọi cấp</option>{(levels ?? []).map((l: any) => <option key={l.id} value={l.id}>{l.name}</option>)}</select>
      </Field>
      <Field label="Thứ tự"><input type="number" name="sort_order" min={0} defaultValue={p?.sort_order ?? 0} className="input" /></Field>
      <Field label="Học phí tham khảo" className="sm:col-span-2"><input name="tuition_note" defaultValue={p?.tuition_note ?? ""} className="input" placeholder="VD: 3.500.000 đ/tháng" /></Field>
      <Field label="Mô tả ngắn" className="sm:col-span-2 lg:col-span-4"><textarea name="description" rows={2} defaultValue={p?.description ?? ""} className="input" /></Field>
    </>
  );

  return (
    <>
      <PageHeader title="Tuyển sinh" description="Các chương trình học trường đang tuyển và chỉ tiêu từng khối. Chương trình đang mở sẽ hiện trên form đăng ký cho phụ huynh." />
      <AdmissionsTabs ctx={ctx} active="programs" />
      <div className="space-y-4">
        <Card title="Chương trình học">
          {!programs.length ? <EmptyState title="Chưa có chương trình" description={perms.manage ? "Thêm chương trình bên dưới." : undefined} /> : (
            <ul className="grid gap-3 md:grid-cols-2">
              {programs.map((p) => (
                <li key={p.id} className="rounded-lg border border-line p-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-semibold text-ink">{p.name}</p>
                      <p className="text-xs text-muted">{p.level_id ? levelName[p.level_id] : "Mọi cấp"}{p.tuition_note ? ` · ${p.tuition_note}` : ""}</p>
                    </div>
                    {!p.is_active && <Badge>Đã ẩn</Badge>}
                  </div>
                  {p.description && <p className="mt-2 whitespace-pre-wrap text-sm text-ink">{p.description}</p>}
                  {perms.manage && (
                    <div className="mt-2 flex flex-wrap gap-2">
                      <details className="w-full">
                        <summary className="cursor-pointer text-sm text-brand-dark">Sửa</summary>
                        <ActionForm action={saveProgram} className="mt-2 grid gap-2 sm:grid-cols-2">{programFields(p)}<div><SubmitButton variant="secondary">Lưu</SubmitButton></div></ActionForm>
                      </details>
                      <ActionButton action={toggleProgram} fields={{ id: p.id, active: p.is_active ? "0" : "1" }} variant="ghost">{p.is_active ? "Ẩn khỏi form đăng ký" : "Mở lại"}</ActionButton>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          )}
          {perms.manage && (
            <details className="mt-4">
              <summary className="cursor-pointer font-medium text-brand-dark">+ Thêm chương trình</summary>
              <ActionForm action={saveProgram} resetOnSuccess className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">{programFields()}<div><SubmitButton>Thêm</SubmitButton></div></ActionForm>
            </details>
          )}
        </Card>

        <Card title={`Chỉ tiêu tuyển mới ${ctx.year ? `năm học ${ctx.year.name}` : ""}`}>
          {!grades.length ? <EmptyState title="Chưa có khối lớp" /> : perms.confirm ? (
            <ActionForm action={saveTargets}>
              <input type="hidden" name="academic_year_id" value={ctx.year?.id ?? ""} />
              <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-5">
                {grades.map((g) => (
                  <Field key={g.id} label={g.name}><input type="number" min={0} name={`t_${g.id}`} defaultValue={targets[g.id] ?? ""} className="input" placeholder="Số HS" /></Field>
                ))}
              </div>
              <div className="mt-3"><SubmitButton>Lưu chỉ tiêu</SubmitButton></div>
            </ActionForm>
          ) : (
            <TableWrap>
              <table className="table">
                <thead><tr><th>Khối</th><th>Chỉ tiêu</th></tr></thead>
                <tbody>{grades.map((g) => <tr key={g.id}><td>{g.name}</td><td>{targets[g.id] ?? "—"}</td></tr>)}</tbody>
              </table>
            </TableWrap>
          )}
        </Card>
      </div>
    </>
  );
}
