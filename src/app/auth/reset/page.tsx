import Link from "next/link";
import { ActionForm, SubmitButton } from "@/components/forms";
import { Field } from "@/components/ui";
import { SchoolMark } from "@/components/brand";
import { updatePassword } from "@/app/(auth)/actions";
import { usesStaffCode } from "@/lib/student-login";
import { createClient } from "@/lib/supabase/server";

export default async function ResetPage({ searchParams }: { searchParams: Promise<{ first?: string }> }) {
  const first = (await searchParams).first === "1";
  const { data } = await (await createClient()).auth.getUser();
  const byCode = usesStaffCode(data.user?.email);
  return (
    <main className="flex min-h-screen items-center justify-center bg-page p-4">
      <div className="w-full max-w-sm rounded-xl border border-line bg-surface p-6">
        <div className="mb-4"><SchoolMark /></div>
        <h1 className="mb-2 text-lg font-semibold">{first ? (byCode ? "Đổi email và mật khẩu lần đầu" : "Đổi mật khẩu lần đầu") : "Đặt mật khẩu mới"}</h1>
        {first && <p className="mb-4 text-sm text-muted">Bạn đang dùng mật khẩu tạm do nhà trường cấp. Hãy đặt mật khẩu riêng của mình trước khi sử dụng hệ thống.</p>}
        <ActionForm action={updatePassword} className="space-y-4" resetOnSuccess>
          <Field label="Mật khẩu mới" hint="Tối thiểu 8 ký tự">
            <input className="input" type="password" name="password" autoComplete="new-password" required minLength={8} />
          </Field>
          <Field label="Nhập lại mật khẩu">
            <input className="input" type="password" name="password2" autoComplete="new-password" required />
          </Field>
          {byCode && (
            <fieldset className="space-y-4 border-t border-line pt-4">
              <legend className="sr-only">Email của bạn</legend>
              <Field label="Email của bạn (nên có)" hint="Có email thì tự lấy lại được mật khẩu khi quên. Sau khi đổi, bạn đăng nhập bằng email thay cho mã. Để trống thì vẫn dùng mã.">
                <input className="input" type="email" name="email" autoComplete="email" maxLength={200} />
              </Field>
              <Field label="Nhập lại email">
                <input className="input" type="email" name="email2" autoComplete="off" maxLength={200} />
              </Field>
            </fieldset>
          )}
          <SubmitButton className="w-full">{byCode ? "Lưu" : "Lưu mật khẩu"}</SubmitButton>
        </ActionForm>
        <p className="mt-4 text-center text-sm"><Link className="link" href="/">{first ? "Đã đổi xong? Vào trang tổng quan" : "Vào trang tổng quan"}</Link></p>
      </div>
    </main>
  );
}
