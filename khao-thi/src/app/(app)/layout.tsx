import { LogOut } from "lucide-react";
import { EXAM_ROLE_LABELS, getCtx } from "@/lib/auth";
import { GuideLink } from "@/components/guide";
import { AutoSelect, Sidebar } from "@/components/nav";
import { Badge } from "@/components/ui";
import { chooseYear } from "../actions";
import { signOut } from "../(auth)/actions";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const ctx = await getCtx();
  const portal = process.env.NEXT_PUBLIC_PORTAL_URL;
  return (
    <div className="min-h-screen lg:pl-60 print:pl-0">
      <header className="sticky top-0 z-20 flex flex-wrap items-center gap-2 border-b border-line bg-surface px-4 py-2 print:hidden">
        <Sidebar portalUrl={portal?.startsWith("https://") ? portal : null} isOwner={ctx.role === "owner"} />
        <form action={chooseYear}>
          <label className="sr-only" htmlFor="year_id">Năm học</label>
          <AutoSelect key={ctx.year?.id} id="year_id" name="year_id" defaultValue={ctx.year?.id}>
            {ctx.years.map((y) => <option key={y.id} value={y.id}>Năm học {y.name}{y.status === "active" ? " (hiện tại)" : y.status === "draft" ? " (chuẩn bị)" : " (chỉ đọc)"}</option>)}
          </AutoSelect>
        </form>
        {ctx.yearLocked && <Badge tone="warning">Năm học chỉ đọc</Badge>}
        <div className="ml-auto flex items-center gap-2 text-sm">
          <GuideLink />
          <span className="hidden text-right leading-tight sm:block"><span className="block font-medium">{ctx.fullName}</span><span className="block text-xs text-muted">{EXAM_ROLE_LABELS[ctx.role]}</span></span>
          <form action={signOut}><button className="flex items-center gap-1 rounded-lg px-2 py-1.5 text-muted hover:bg-page hover:text-ink"><LogOut className="h-4 w-4" aria-hidden /> <span className="sr-only sm:not-sr-only">Đăng xuất</span></button></form>
        </div>
      </header>
      <main className="mx-auto max-w-7xl p-4 sm:p-6 print:max-w-none print:p-0">{children}</main>
    </div>
  );
}
