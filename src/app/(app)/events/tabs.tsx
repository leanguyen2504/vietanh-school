import Link from "next/link";
import clsx from "clsx";
import { Plus } from "lucide-react";
import { btn } from "@/components/ui";

/** Các trang trong mục Lịch */
export function CalendarTabs({ current, pending, newHref = "/events/new" }: { current: "cal" | "invites" | "free" | "none"; pending: number; newHref?: string }) {
  const tabs = [
    { key: "cal", href: "/events", label: "Lịch" },
    { key: "invites", href: "/events/invites", label: "Lời mời", count: pending },
    { key: "free", href: "/events/free", label: "Tìm giờ trống" },
  ];
  return (
    <div className="mb-4 flex flex-wrap items-center gap-2 border-b border-line">
      <nav className="-mb-px flex gap-1" aria-label="Mục lịch">
        {tabs.map((t) => (
          <Link key={t.key} href={t.href} aria-current={current === t.key ? "page" : undefined}
            className={clsx("border-b-2 px-3 py-2 text-sm font-medium", current === t.key ? "border-brand text-brand-dark" : "border-transparent text-muted hover:text-ink")}>
            {t.label}
            {t.count ? <span className="ml-1.5 rounded-full bg-danger px-1.5 text-xs text-white">{t.count}</span> : null}
          </Link>
        ))}
      </nav>
      <Link href={newHref} className={clsx(btn("primary"), "mb-1 ml-auto")}><Plus className="h-4 w-4" />Đăng ký lịch</Link>
    </div>
  );
}

export async function pendingCount(ctx: { supabase: any; userId: string }) {
  const { count } = await ctx.supabase
    .from("event_attendees")
    .select("event_id, events!inner(start_at)", { count: "exact", head: true })
    .eq("profile_id", ctx.userId)
    .eq("status", "pending")
    .gte("events.start_at", new Date(Date.now() - 864e5).toISOString());
  return count ?? 0;
}
