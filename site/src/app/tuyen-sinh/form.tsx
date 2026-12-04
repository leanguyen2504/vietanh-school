"use client";

import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import { submitRegistration, type FormState } from "./actions";

function Submit() {
  const { pending } = useFormStatus();
  return <button type="submit" disabled={pending} className="btn btn-primary w-full disabled:opacity-60 sm:w-auto">{pending ? "Đang gửi…" : "Gửi đăng ký"}</button>;
}

export function RegistrationForm({ grades, programs }: { grades: { id: string; name: string }[]; programs: { id: string; name: string }[] }) {
  const [state, action] = useActionState(submitRegistration, {} as FormState);
  if (state.ok) {
    return (
      <div className="flex flex-col items-center gap-3 py-10 text-center">
        <span className="flex h-14 w-14 items-center justify-center rounded-full bg-green-100 text-2xl text-green-700" aria-hidden>✓</span>
        <p className="max-w-md text-ink">{state.message}</p>
      </div>
    );
  }
  return (
    <form action={action} className="grid gap-4 sm:grid-cols-2">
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
      {state.error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700 sm:col-span-2" role="alert">{state.error}</p>}
      <div className="sm:col-span-2"><Submit /></div>
      <p className="text-xs text-muted sm:col-span-2">Thông tin của quý phụ huynh chỉ dùng để nhà trường liên hệ tư vấn.</p>
    </form>
  );
}
