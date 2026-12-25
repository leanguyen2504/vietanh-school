"use client";

import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import { Field, phoneProps, TextArea } from "@/components/field";
import type { FormState } from "@/lib/form";
import { submitApplication } from "./actions";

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
  const s = { state };
  return (
    <form key={state.attempt ?? 0} action={action} className="grid gap-4">
      <input type="hidden" name="slug" value={slug} />
      <input name="website" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden />
      <p className="text-xs text-muted">Ô có dấu <span className="text-red-700">*</span> là bắt buộc.</p>
      <Field {...s} name="full_name" label="Họ và tên" required maxLength={120} autoComplete="name" />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field {...s} name="date_of_birth" label="Ngày sinh" type="date" />
        <Field {...s} {...phoneProps} name="phone" label="Số điện thoại / Zalo" />
      </div>
      <Field {...s} name="email" label="Email" type="email" autoComplete="email" />
      <TextArea {...s} name="experience" label="Trình độ, kinh nghiệm" rows={4} maxLength={3000} placeholder="Bằng cấp, nơi từng làm việc, số năm kinh nghiệm…" />
      <Field {...s} name="cv_url" label="Link CV (Google Drive, OneDrive…)" type="url" maxLength={500} placeholder="https://" hint="Nhớ bật quyền “Bất kỳ ai có đường liên kết” để nhà trường mở được CV." />
      {state.error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">{state.error}</p>}
      <Submit />
      <p className="text-xs text-muted">Thông tin của anh/chị chỉ dùng cho việc tuyển dụng của nhà trường.</p>
    </form>
  );
}
