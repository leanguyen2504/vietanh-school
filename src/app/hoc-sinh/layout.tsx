import { LogOut } from "lucide-react";
import { signOut } from "@/app/(auth)/actions";
import { SchoolMark } from "@/components/brand";
import { getStudent } from "@/lib/student";
import { StudentNav } from "./student-nav";

export const metadata = { title: "Cổng học sinh — Trường Việt Anh" };

export default async function StudentLayout({ children }: { children: React.ReactNode }) {
  const { supabase, me } = await getStudent();
  const { data } = await supabase.rpc("student_unread");
  const unread = ((data ?? []) as { unread: number }[]).reduce((s, r) => s + r.unread, 0);
  return (
    <div className="min-h-screen">
      <header className="border-b-4 border-brand bg-earth text-white">
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-3 px-4 py-3">
          <SchoolMark onDark />
          <div className="flex items-center gap-2 text-right text-sm">
            <span className="leading-tight"><span className="block font-medium">{me.full_name}</span><span className="block text-white/80">{me.class_name ? `Lớp ${me.class_name}` : me.code}</span></span>
            <form action={signOut}><button className="flex min-h-11 min-w-11 items-center justify-center rounded-lg hover:bg-white/10" title="Đăng xuất" aria-label="Đăng xuất"><LogOut className="h-5 w-5" aria-hidden /></button></form>
          </div>
        </div>
      </header>
      <StudentNav unread={unread} />
      <main className="mx-auto max-w-4xl p-4 sm:py-6">{children}</main>
    </div>
  );
}
