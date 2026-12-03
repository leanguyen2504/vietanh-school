import { ActionForm, SubmitButton } from "@/components/forms";
import { Field } from "@/components/ui";
import { SOURCES } from "@/lib/admissions";
import { saveLead } from "./actions";

type Opt = { id: string; name: string };

export function LeadForm({ lead, grades, programs, people, staff, manage, years }: {
  lead?: any; grades: (Opt & { level?: string })[]; programs: Opt[]; people: { id: string; full_name: string }[];
  staff: { id: string; full_name: string }[]; manage: boolean; years: { id: string; name: string }[];
}) {
  const l = lead ?? {};
  return (
    <ActionForm action={saveLead} className="space-y-5">
      {l.id && <input type="hidden" name="id" value={l.id} />}
      <fieldset className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <legend className="mb-2 text-sm font-semibold text-ink">Học sinh</legend>
        <Field label="Họ tên học sinh *" className="sm:col-span-2"><input name="student_name" required defaultValue={l.student_name} className="input" /></Field>
        <Field label="Ngày sinh"><input type="date" name="date_of_birth" defaultValue={l.date_of_birth ?? ""} className="input" /></Field>
        <Field label="Giới tính">
          <select name="gender" defaultValue={l.gender ?? ""} className="input"><option value="">—</option><option value="male">Nam</option><option value="female">Nữ</option></select>
        </Field>
        <Field label="Muốn vào khối">
          <select name="grade_id" defaultValue={l.grade_id ?? ""} className="input"><option value="">Chưa rõ</option>{grades.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}</select>
        </Field>
        <Field label="Chương trình quan tâm">
          <select name="program_id" defaultValue={l.program_id ?? ""} className="input"><option value="">Chưa rõ</option>{programs.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select>
        </Field>
        <Field label="Năm học dự kiến">
          <select name="academic_year_id" defaultValue={l.academic_year_id ?? ""} className="input"><option value="">Năm học đang chọn</option>{years.map((y) => <option key={y.id} value={y.id}>{y.name}</option>)}</select>
        </Field>
        <Field label="Trường đang học"><input name="previous_school" defaultValue={l.previous_school ?? ""} className="input" /></Field>
      </fieldset>

      <fieldset className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <legend className="mb-2 text-sm font-semibold text-ink">Phụ huynh</legend>
        <Field label="Họ tên phụ huynh"><input name="parent_name" defaultValue={l.parent_name ?? ""} className="input" /></Field>
        <Field label="Quan hệ"><input name="parent_relationship" defaultValue={l.parent_relationship ?? ""} placeholder="Bố, Mẹ…" className="input" /></Field>
        <Field label="Điện thoại / Zalo"><input name="parent_phone" inputMode="tel" defaultValue={l.parent_phone ?? ""} className="input" /></Field>
        <Field label="Email"><input type="email" name="parent_email" defaultValue={l.parent_email ?? ""} className="input" /></Field>
        <Field label="Địa chỉ" className="sm:col-span-2 lg:col-span-4"><input name="address" defaultValue={l.address ?? ""} className="input" /></Field>
      </fieldset>

      <fieldset className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <legend className="mb-2 text-sm font-semibold text-ink">Nguồn & người phụ trách</legend>
        <Field label="Biết đến trường qua">
          <select name="source" defaultValue={l.source ?? (manage ? "other" : "referral")} className="input">{Object.entries(SOURCES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
        </Field>
        {manage ? (
          <>
            <Field label="Người giới thiệu (cán bộ)">
              <select name="referrer_staff_id" defaultValue={l.referrer_staff_id ?? ""} className="input"><option value="">Không có</option>{staff.map((s) => <option key={s.id} value={s.id}>{s.full_name}</option>)}</select>
            </Field>
            <Field label="Người phụ trách tư vấn">
              <select name="owner_id" defaultValue={l.owner_id ?? ""} className="input"><option value="">Chưa giao</option>{people.map((p) => <option key={p.id} value={p.id}>{p.full_name}</option>)}</select>
            </Field>
            <Field label="Hẹn gọi lại"><input type="date" name="next_follow_up" defaultValue={l.next_follow_up ?? ""} className="input" /></Field>
            <Field label="Người giới thiệu ngoài trường" hint="Phụ huynh cũ, người quen…"><input name="referrer_name" defaultValue={l.referrer_name ?? ""} className="input" /></Field>
            <Field label="SĐT người giới thiệu"><input name="referrer_phone" defaultValue={l.referrer_phone ?? ""} className="input" /></Field>
          </>
        ) : (
          <>
            <Field label="Hẹn gọi lại"><input type="date" name="next_follow_up" defaultValue={l.next_follow_up ?? ""} className="input" /></Field>
            {!l.id && <Field label="Cùng giới thiệu (người ngoài trường, nếu có)" className="sm:col-span-2"><input name="referrer_name" className="input" /></Field>}
          </>
        )}
        <Field label="Ghi chú" className="sm:col-span-2 lg:col-span-4"><textarea name="note" rows={2} defaultValue={l.note ?? ""} className="input" /></Field>
      </fieldset>
      {!manage && !l.id && <p className="text-sm text-muted">Bạn sẽ được ghi là người giới thiệu hồ sơ này. Văn phòng sẽ phân công người tư vấn.</p>}
      <SubmitButton>{l.id ? "Lưu thay đổi" : "Thêm hồ sơ"}</SubmitButton>
    </ActionForm>
  );
}
