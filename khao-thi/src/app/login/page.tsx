import Link from "next/link";
import { ActionForm, SubmitButton } from "@/components/forms";
import { SchoolMark } from "@/components/brand";
import { Field } from "@/components/ui";
import { signIn } from "../(auth)/actions";

export default function LoginPage() {
  return (
    <main className="mx-auto flex min-h-screen max-w-sm flex-col justify-center gap-6 p-4">
      <SchoolMark size="lg" />
      <section className="rounded-xl border border-line bg-surface p-6">
        <h1 className="text-lg font-semibold">Khảo thí và Kiểm định chất lượng</h1>
        <p className="mb-4 mt-1 text-sm text-muted">Dùng chung tài khoản với Cổng quản trị.</p>
        <ActionForm action={signIn} className="space-y-4">
          <Field label="Email"><input className="input" type="email" name="email" autoComplete="username" required /></Field>
          <Field label="Mật khẩu"><input className="input" type="password" name="password" autoComplete="current-password" required /></Field>
          <SubmitButton className="w-full" pendingText="Đang đăng nhập…">Đăng nhập</SubmitButton>
        </ActionForm>
      </section>
      <p className="text-center text-sm">Có phiếu dự thi? <Link href="/thi" className="link">Vào phòng thi</Link></p>
      <p className="text-center text-sm"><Link href="/bao-loi" className="link">Báo lỗi / Đề xuất</Link></p>
    </main>
  );
}
