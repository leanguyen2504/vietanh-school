import Link from "next/link";
import { Bell, LogOut, Search, Sparkles, UserCircle2 } from "lucide-react";
import { ctxCanSee, getCtx } from "@/lib/auth";
import { ROLE_LABELS, can, isOwnerLike, type ModuleKey } from "@/lib/roles";
import { Sidebar, YearSelect, type NavGroup, type NavItem } from "@/components/nav";
import { PUBLIC_SITE } from "@/lib/admissions";
import { GuideLink } from "@/components/guide";
import { Badge } from "@/components/ui";
import { signOut } from "@/app/(auth)/actions";
import { chooseYear } from "./shell-actions";
import { ChatBell } from "./chat/chat-bell";

/** Thẻ chung (Trợ lý tra cứu, Tin nhắn, Thông báo) nằm ở thanh trên cùng, không lặp lại ở menu bên trái */
const NAV: { key: ModuleKey; href: string; label: string }[] = [
  { key: "dashboard", href: "/", label: "Tổng quan" },
  { key: "admissions", href: "/admissions", label: "Tuyển sinh" },
  { key: "students", href: "/students", label: "Học sinh" },
  { key: "classes", href: "/classes", label: "Lớp học" },
  { key: "staff", href: "/staff", label: "Nhân sự" },
  { key: "attendance", href: "/attendance", label: "Điểm danh" },
  { key: "portal", href: "/cong-hoc-sinh", label: "Cổng học sinh" },
  { key: "events", href: "/events", label: "Lịch công tác" },
  { key: "tasks", href: "/tasks", label: "Công việc" },
  { key: "approvals", href: "/approvals", label: "Trình duyệt văn bản" },
  { key: "documents", href: "/documents", label: "Tài liệu" },
  { key: "menus", href: "/menus", label: "Thực đơn" },
  { key: "website", href: "/website", label: "Truyền thông" },
  { key: "recruitment", href: "/recruitment", label: "Tuyển dụng" },
  { key: "finance", href: "/finance", label: "Tài chính" },
  { key: "reports", href: "/reports", label: "Báo cáo" },
  { key: "settings", href: "/settings", label: "Cấu hình" },
];

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const ctx = await getCtx();
  const readOnly = ctx.year && ctx.year.status !== "active" && ctx.year.status !== "draft";
  const canChat = ctxCanSee(ctx, "chat");
  const canAssistant = ctxCanSee(ctx, "assistant");
  const canApprove = can(ctx.role, ["head", "principal"]);
  const examUrl = process.env.EXAM_SITE_URL;
  const [{ count: unread }, { data: chatUnread }, { data: approvalInbox }, { data: examAccess }] = await Promise.all([
    ctx.supabase
      .from("notifications")
      .select("id", { count: "exact", head: true })
      .eq("recipient_id", ctx.userId)
      .is("read_at", null),
    // Chưa chạy migration 0011 thì hàm chưa có: coi như 0 tin
    canChat ? ctx.supabase.rpc("chat_unread_total") : Promise.resolve({ data: 0 }),
    // Số văn bản đang chờ mình duyệt (chưa chạy migration 0013 thì coi như 0)
    canApprove ? ctx.supabase.rpc("doc_approval_inbox_count") : Promise.resolve({ data: 0 }),
    // Web Khảo thí: chỉ người có dòng trong exam_access thấy liên kết (RLS không trả dòng cho người khác). Chưa đặt EXAM_SITE_URL thì ẩn với mọi người.
    examUrl?.startsWith("https://") ? ctx.supabase.from("exam_access").select("role").eq("profile_id", ctx.userId).maybeSingle() : Promise.resolve({ data: null }),
  ]);
  const approvalCount = typeof approvalInbox === "number" ? approvalInbox : 0;
  const allowed = NAV.filter((n) => ctxCanSee(ctx, n.key))
    .map((n) => (n.key === "approvals" ? { ...n, count: approvalCount } : n)) as NavItem[];
  if (examAccess && examUrl) allowed.push({ key: "exams", href: examUrl, label: "Khảo thí", external: true });
  const LEAD = ["finance", "admissions", "approvals", "settings"];
  const groups: NavGroup[] = isOwnerLike(ctx.role)
    ? [
        {
          title: "Ban giám đốc",
          highlight: true,
          items: [
            { key: "map", href: "/so-do", label: "Sơ đồ các lớp" },
            { key: "owner", href: "/owner", label: "Tổng quan điều hành" },
            ...allowed.filter((i) => LEAD.includes(i.key)),
          ],
        },
        // Ban giám đốc mở trang chủ là vào Tổng quan điều hành nên không cần mục Tổng quan nội bộ
        { title: "Cổng nội bộ", items: allowed.filter((i) => !LEAD.includes(i.key) && i.key !== "portal" && !(i.key === "dashboard" && ctx.role === "owner")) },
        { title: "Cổng học sinh", items: allowed.filter((i) => i.key === "portal").map((i) => ({ ...i, label: "Quản lý cổng học sinh" })) },
        { title: "Công khai", items: [{ key: "site", href: PUBLIC_SITE, label: "Website trường", external: true }] },
      ]
    : [{ items: allowed }];

  return (
    <div className="min-h-screen">
      <div className="lg:pl-60">
        <header className="sticky top-0 z-20 flex flex-wrap items-center gap-2 border-b border-line bg-surface px-4 py-2">
          <Sidebar groups={groups} meId={ctx.userId} />
          <div className="flex flex-1 flex-wrap items-center gap-2">
            {ctx.years.length > 0 && <YearSelect years={ctx.years} current={ctx.year?.id} action={chooseYear} />}
            {readOnly && <Badge tone="warning">Năm học chỉ đọc</Badge>}
            <form action="/search" method="get" role="search" className="relative order-last w-full sm:order-none sm:w-auto sm:min-w-48 sm:max-w-80 sm:flex-1">
              <label htmlFor="global-search" className="sr-only">Tìm kiếm</label>
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" aria-hidden />
              <input
                id="global-search"
                name="q"
                type="search"
                placeholder="Tìm học sinh, nhân sự, lớp, thông báo…"
                className="w-full rounded-lg border border-line bg-page py-1.5 pl-9 pr-3 text-sm outline-none transition focus:border-brand focus:bg-white focus:ring-2 focus:ring-brand/20"
              />
            </form>
          </div>
          <div className="flex items-center gap-1">
            <GuideLink />
            {canAssistant && (
              <Link href="/assistant" className="rounded-lg p-2 text-muted hover:bg-page hover:text-ink" aria-label="Trợ lý tra cứu" title="Trợ lý tra cứu">
                <Sparkles className="h-5 w-5" aria-hidden />
              </Link>
            )}
            {canChat && <ChatBell meId={ctx.userId} initial={typeof chatUnread === "number" ? chatUnread : 0} />}
            <Link href="/notifications" className="relative rounded-lg p-2 text-muted hover:bg-page hover:text-ink" aria-label={`Thông báo${unread ? `, ${unread} chưa đọc` : ""}`} title="Thông báo">
              <Bell className="h-5 w-5" aria-hidden />
              {!!unread && (
                <span className="absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-danger px-1 text-[10px] font-semibold text-white">
                  {unread > 99 ? "99+" : unread}
                </span>
              )}
            </Link>
            <Link href="/account" className="hidden items-center gap-2 rounded-lg px-2 py-1 text-sm hover:bg-page sm:flex">
              <UserCircle2 className="h-5 w-5 text-muted" aria-hidden />
              <span className="text-left leading-tight">
                <span className="block font-medium">{ctx.fullName}</span>
                <span className="block text-xs text-muted">
                  {ROLE_LABELS[ctx.role]}{ctx.departmentName ? ` · ${ctx.departmentName}` : ""}
                </span>
              </span>
            </Link>
            <form action={signOut}>
              <button className="flex items-center gap-1 rounded-lg px-2 py-1.5 text-sm text-muted hover:bg-page hover:text-ink" title="Đăng xuất">
                <LogOut className="h-4 w-4" aria-hidden /> <span className="hidden sm:inline">Đăng xuất</span>
              </button>
            </form>
          </div>
        </header>
        <main className="mx-auto max-w-7xl p-4 sm:p-6">{children}</main>
      </div>
    </div>
  );
}
