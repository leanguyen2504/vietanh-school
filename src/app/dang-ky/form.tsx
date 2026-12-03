"use client";

import { useActionState } from "react";
import { CheckCircle2 } from "lucide-react";
import { SubmitButton } from "@/components/forms";
import { Alert } from "@/components/ui";
import { submitRegistration } from "./actions";

export function RegistrationForm({ grades, programs, refCode, source }: {
  grades: { id: string; name: string; level: string }[]; programs: { id: string; name: string }[]; refCode: string; source: string;
}) {
  const [state, action] = useActionState(submitRegistration, {});
  if (state.ok) {
    return (
      <div className="flex flex-col items-center gap-3 py-8 text-center">
        <CheckCircle2 className="h-12 w-12 text-success" aria-hidden />
        <p className="max-w-md text-ink">{state.message}</p>
      </div>
    );
  }
  return (
    <form action={action} className="grid gap-4 sm:grid-cols-2">
      <input type="hidden" name="ref" value={refCode} />
      <input type="hidden" name="source" value={source} />
      <input name="website" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden />
      <label className="block sm:col-span-2"><span className="label">Họ tên học sinh *</span><input name="student_name" required className="input" /></label>
      <label className="block"><span className="label">Ngày sinh</span><input type="date" name="date_of_birth" className="input" /></label>
      <label className="block"><span className="label">Đăng ký vào khối</span>
        <select name="grade_id" className="input"><option value="">Chọn khối</option>{grades.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}</select>
      </label>
      {!!programs.length && (
        <label className="block sm:col-span-2"><span className="label">Chương trình quan tâm</span>
          <select name="program_id" className="input"><option value="">Chưa chọn</option>{programs.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select>
        </label>
      )}
      <label className="block"><span className="label">Họ tên phụ huynh *</span><input name="parent_name" required className="input" /></label>
      <label className="block"><span className="label">Số điện thoại / Zalo *</span><input name="parent_phone" required inputMode="tel" className="input" /></label>
      <label className="block sm:col-span-2"><span className="label">Email</span><input type="email" name="parent_email" className="input" /></label>
      <label className="block sm:col-span-2"><span className="label">Quý phụ huynh muốn được tư vấn thêm về</span><textarea name="note" rows={3} className="input" /></label>
      {state.error && <div className="sm:col-span-2"><Alert tone="danger">{state.error}</Alert></div>}
      <div className="sm:col-span-2"><SubmitButton pendingText="Đang gửi…" className="w-full sm:w-auto">Gửi đăng ký</SubmitButton></div>
    </form>
  );
}
