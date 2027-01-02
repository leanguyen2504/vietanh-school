import Link from "next/link";
import { ActionForm, SubmitButton } from "@/components/forms";
import { SchoolMark } from "@/components/brand";
import { Field } from "@/components/ui";
import { sendFeedback } from "./actions";

export const metadata = { title: "Báo lỗi / Đề xuất" };

/** Mở được khi chưa đăng nhập, để người không vào được tài khoản vẫn báo lỗi được */
export default function FeedbackPage() {
  return (
    <main className="mx-auto flex min-h-screen max-w-lg flex-col justify-center gap-6 p-4">
      <div className="flex justify-center"><SchoolMark size="lg" /></div>
      <section className="rounded-xl border border-line bg-surface p-6">
        <h1 className="text-lg font-semibold">Báo lỗi / Đề xuất</h1>
        <p className="mb-4 mt-1 text-sm text-muted">Nội dung được gửi tới Quản trị hệ thống của trường. Xin đừng ghi mật khẩu vào đây.</p>
        <ActionForm action={sendFeedback} resetOnSuccess className="space-y-4">
          <fieldset className="flex flex-wrap gap-4 text-sm">
            <legend className="label">Loại</legend>
            <label className="flex items-center gap-2"><input type="radio" name="kind" value="bug" defaultChecked /> Báo lỗi</label>
            <label className="flex items-center gap-2"><input type="radio" name="kind" value="idea" /> Đề xuất</label>
          </fieldset>
          <Field label="Nội dung *" hint="Nếu báo lỗi: bạn đã bấm gì và màn hình hiện thông báo gì.">
            <textarea name="content" rows={5} required minLength={5} maxLength={2000} className="input" />
          </Field>
          <Field label="Trang hoặc mục gặp lỗi"><input name="page" maxLength={200} className="input" placeholder="Ví dụ: Đăng nhập, Học sinh" /></Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Họ tên"><input name="name" maxLength={120} autoComplete="name" className="input" /></Field>
            <Field label="Email hoặc số điện thoại"><input name="contact" maxLength={120} className="input" /></Field>
          </div>
          <SubmitButton className="w-full" pendingText="Đang gửi…">Gửi</SubmitButton>
        </ActionForm>
      </section>
      <p className="text-center text-sm"><Link href="/login" className="link">Về trang đăng nhập</Link></p>
    </main>
  );
}
