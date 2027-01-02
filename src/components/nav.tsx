"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import clsx from "clsx";
import {
  BarChart3, Bell, BookOpen, Briefcase, CalendarDays, ClipboardCheck, ClipboardList, FileCheck2, FileText, GraduationCap, LayoutDashboard, Network, School,
  Globe, IdCard, ListChecks, Menu, MessageCircle, Settings, Sparkles, UserPlus, UserSquare2, Utensils, Wallet, X,
} from "lucide-react";
import { SchoolMark } from "@/components/brand";
import { OnlineBadge, useOnlineCount } from "@/components/online-count";

const ICONS = {
  dashboard: LayoutDashboard, students: GraduationCap, classes: BookOpen, staff: UserSquare2,
  attendance: ClipboardCheck, events: CalendarDays, announcements: Bell, tasks: ListChecks,
  documents: FileText, menus: Utensils, reports: BarChart3, settings: Settings,
  owner: Briefcase, finance: Wallet, admissions: UserPlus, website: Globe, chat: MessageCircle, assistant: Sparkles, recruitment: IdCard, approvals: FileCheck2, exams: ClipboardList, portal: School, map: Network, site: Globe,
};

export type NavItem = { key: keyof typeof ICONS; href: string; label: string; count?: number; /** Web khác: mở tab mới */ external?: boolean };
export type NavGroup = { title?: string; highlight?: boolean; items: NavItem[] };

export function Sidebar({ groups, meId }: { groups: NavGroup[]; meId: string }) {
  const path = usePathname();
  const online = useOnlineCount(meId);
  const [open, setOpen] = useState(false);
  const link = (it: NavItem) => {
    const Icon = ICONS[it.key];
    const active = it.href === "/" ? path === "/" : path === it.href || path.startsWith(it.href + "/");
    return (
      <Link
        key={it.key}
        href={it.href}
        target={it.external ? "_blank" : undefined}
        onClick={() => setOpen(false)}
        aria-current={active ? "page" : undefined}
        className={clsx(
          "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition",
          active ? "bg-white/12 text-white" : "text-white/80 hover:bg-white/8 hover:text-white",
        )}
      >
        <Icon className={clsx("h-4 w-4", active && "text-brand-light")} aria-hidden />
        {it.label}
        {!!it.count && (
          <span className="ml-auto rounded-full bg-danger px-1.5 text-[11px] font-semibold text-white" aria-label={`${it.count} đang chờ`}>
            {it.count > 99 ? "99+" : it.count}
          </span>
        )}
      </Link>
    );
  };
  const list = (
    <nav className="flex flex-col gap-3 p-3" aria-label="Điều hướng chính">
      {groups.filter((g) => g.items.length).map((g, i) => (
        <div key={g.title ?? i} className={clsx(g.highlight && "rounded-xl border border-white/15 bg-white/5 p-1.5")}>
          {g.title && (
            <p className={clsx("px-3 pb-1 pt-1 text-xs font-semibold", g.highlight ? "text-brand-light" : "text-white/70")}>{g.title}</p>
          )}
          <div className="flex flex-col gap-0.5">{g.items.map(link)}</div>
        </div>
      ))}
    </nav>
  );
  return (
    <>
      <button className="rounded-lg p-2 text-ink hover:bg-page lg:hidden" onClick={() => setOpen(true)} aria-label="Mở menu">
        <Menu className="h-5 w-5" />
      </button>
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-60 flex-col bg-earth lg:flex">
        <div className="border-b border-white/10 px-4 py-3"><SchoolMark onDark /></div>
        <div className="flex-1 overflow-y-auto">{list}</div>
        <OnlineBadge online={online} />
      </aside>
      {open && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-black/30" onClick={() => setOpen(false)} />
          <aside className="absolute inset-y-0 left-0 flex w-64 flex-col bg-earth shadow-xl">
            <div className="flex items-center justify-between border-b border-white/10 px-4 py-3">
              <SchoolMark onDark />
              <button onClick={() => setOpen(false)} aria-label="Đóng menu" className="rounded p-1 text-white hover:bg-white/10"><X className="h-5 w-5" /></button>
            </div>
            <div className="flex-1 overflow-y-auto">{list}</div>
            <OnlineBadge online={online} />
          </aside>
        </div>
      )}
    </>
  );
}

export function YearSelect({ years, current, action }: { years: { id: string; name: string; status: string }[]; current?: string; action: (fd: FormData) => void }) {
  return (
    <form action={action}>
      <label className="sr-only" htmlFor="year_id">Năm học</label>
      <select
        id="year_id"
        name="year_id"
        defaultValue={current}
        onChange={(e) => e.currentTarget.form?.requestSubmit()}
        className="rounded-lg border border-line bg-white px-2 py-1.5 text-sm"
      >
        {years.map((y) => (
          <option key={y.id} value={y.id}>
            Năm học {y.name}{y.status === "active" ? " (hiện tại)" : y.status === "locked" || y.status === "archived" ? " (chỉ đọc)" : y.status === "draft" ? " (nháp)" : ""}
          </option>
        ))}
      </select>
    </form>
  );
}
