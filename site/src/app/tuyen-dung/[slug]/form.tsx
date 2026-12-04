"use client";

import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import { submitApplication, type FormState } from "./actions";

function Submit() {
  const { pending } = useFormStatus();
  return <button type="submit" disabled={pending} className="btn btn-primary w-full disabled:opacity-60 sm:w-auto">{pending ? "Đang gửi…" : "Nộp hồ sơ"}</button>;
}

export function ApplicationForm({ slug }: { slug: string }) {
  const [state, action] = useActionState(submitApplication, {} as FormState);
  if (state.ok) {
    return (
      <div className="flex flex-col items-center gap-3 py-10 text-center">
        <span className="flex h-14 w-14 items-center justify-center rounded-full bg-green-100 text-2xl text-green-700" aria-hidden>✓</span>
        <p className="max-w-md text-ink">{state.message}</p>
      </div>
    );
  }
  return (
    <form action={action} className="grid gap-4">
      <input type="hidden" name="slug" value={slug} />
      <input name="website" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden />
      <label className="block"><span className="label">Họ và tên *</span><input name="full_name" required className="input" /></label>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block"><span className="label">Ngày sinh</span><input type="date" name="date_of_birth" className="input" /></label>
        <label className="block"><span className="label">Số điện thoại / Zalo *</span><input name="phone" required inputMode="tel" className="input" /></label>
      </div>
      <label className="block"><span className="label">Email</span><input type="email" name="email" className="input" /></label>
      <label className="block"><span className="label">Trình độ, kinh nghiệm</span><textarea name="experience" rows={4} className="input" placeholder="Bằng cấp, nơi từng làm việc, số năm kinh nghiệm…" /></label>
      <label className="block"><span className="label">Link CV (Google Drive, OneDrive…)</span><input name="cv_url" type="url" placeholder="https://" className="input" /></label>
      {state.error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">{state.error}</p>}
      <Submit />
      <p className="text-xs text-muted">Thông tin của anh/chị chỉ dùng cho việc tuyển dụng của nhà trường.</p>
    </form>
  );
}
