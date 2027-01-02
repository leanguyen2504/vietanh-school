import Link from "next/link";
import { ActionForm, SubmitButton } from "@/components/forms";
import { Field } from "@/components/ui";
import { signIn } from "../actions";

export default function LoginPage() {
  return (
    <>
      <h1 className="mb-4 text-lg font-semibold">Đăng nhập</h1>
      <ActionForm action={signIn} className="space-y-4">
        <Field label="Mã cán bộ, mã học sinh hoặc email">
          <input className="input" type="text" autoCapitalize="none" spellCheck={false} name="email" autoComplete="username" required />
        </Field>
        <Field label="Mật khẩu">
          <input className="input" type="password" name="password" autoComplete="current-password" required />
        </Field>
        <SubmitButton className="w-full" pendingText="Đang đăng nhập…">Đăng nhập</SubmitButton>
      </ActionForm>
      <p className="mt-4 text-center text-sm">
        <Link href="/forgot-password" className="link">Quên mật khẩu?</Link>
      </p>
      <p className="mt-2 text-center text-xs text-muted">Đăng nhập bằng mã mà quên mật khẩu: cán bộ nhờ quản trị hệ thống, học sinh nhờ giáo viên hoặc văn phòng cấp lại.</p>
      <p className="mt-4 border-t border-line pt-4 text-center text-sm">
        <Link href="/bao-loi" className="link">Báo lỗi / Đề xuất</Link>
      </p>
    </>
  );
}
