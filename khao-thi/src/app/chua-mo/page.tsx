import { SubmitButton } from "@/components/forms";
import { SchoolMark } from "@/components/brand";
import { signOut } from "../(auth)/actions";

export default function NotOpenPage() {
  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center gap-5 p-4">
      <SchoolMark size="lg" />
      <h1 className="text-xl font-semibold">Tài khoản này chưa được cấp quyền</h1>
      <p className="text-sm text-muted">Hệ thống khảo thí chưa mở cho toàn trường. Nếu bạn cần dùng, hãy liên hệ Quản trị Web.</p>
      <form action={signOut}><SubmitButton variant="secondary">Đăng xuất</SubmitButton></form>
    </main>
  );
}
