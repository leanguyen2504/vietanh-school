"use client";

import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import { Field, phoneProps, Select, TextArea } from "@/components/field";
import type { FormState } from "@/lib/form";
import { submitRegistration } from "./actions";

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
  const s = { state };
  return (
    <form key={state.attempt ?? 0} action={action} className="grid gap-4 sm:grid-cols-2">
      <input name="website" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden />
      <p className="text-xs text-muted sm:col-span-2">Ô có dấu <span className="text-red-700">*</span> là bắt buộc.</p>
      <Field {...s} name="student_name" label="Họ tên học sinh" required maxLength={120} className="sm:col-span-2" />
      <Field {...s} name="date_of_birth" label="Ngày sinh" type="date" />
      <Select {...s} name="grade_id" label="Đăng ký vào khối" empty="Chưa xác định / khóa ngắn hạn" options={grades} />
      {!!programs.length && <Select {...s} name="program_id" label="Chương trình quan tâm" empty="Chưa chọn" options={programs} className="sm:col-span-2" />}
      <Field {...s} name="parent_name" label="Họ tên phụ huynh" required maxLength={120} autoComplete="name" />
      <Field {...s} {...phoneProps} name="parent_phone" label="Số điện thoại / Zalo" />
      <Field {...s} name="parent_email" label="Email" type="email" autoComplete="email" className="sm:col-span-2" />
      <TextArea {...s} name="note" label="Quý phụ huynh muốn được tư vấn thêm về" rows={3} maxLength={1000} className="sm:col-span-2" />
      {state.error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700 sm:col-span-2" role="alert">{state.error}</p>}
      <div className="sm:col-span-2"><Submit /></div>
      <p className="text-xs text-muted sm:col-span-2">Thông tin của quý phụ huynh chỉ dùng để nhà trường liên hệ tư vấn.</p>
    </form>
  );
}
