"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import clsx from "clsx";
import { BarChart3, BookOpen, ClipboardList, FileText, GraduationCap, LayoutDashboard, Menu, Settings, Undo2, X } from "lucide-react";
import { SchoolMark } from "@/components/brand";

const ITEMS = [
  { href: "/", label: "Tổng quan", icon: LayoutDashboard },
  { href: "/chuong-trinh", label: "Chương trình và KPI", icon: BookOpen },
  { href: "/de", label: "Kho đề", icon: FileText },
  { href: "/ky-thi", label: "Kỳ thi", icon: ClipboardList },
  { href: "/ket-qua", label: "Kết quả học sinh", icon: GraduationCap },
  { href: "/giao-vien", label: "Chất lượng giảng dạy", icon: BarChart3 },
];

export function Sidebar({ portalUrl, isOwner }: { portalUrl: string | null; isOwner: boolean }) {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const items = isOwner ? [...ITEMS, { href: "/cau-hinh", label: "Phân quyền và phòng thi", icon: Settings }] : ITEMS;
  const list = (
    <nav className="flex flex-col gap-0.5 p-3" aria-label="Điều hướng chính">
      {items.map(({ href, label, icon: Icon }) => {
        const active = href === "/" ? path === "/" : path === href || path.startsWith(href + "/");
        return (
          <Link key={href} href={href} onClick={() => setOpen(false)} aria-current={active ? "page" : undefined}
            className={clsx("flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition", active ? "bg-brand-soft text-brand-dark" : "text-muted hover:bg-page hover:text-ink")}>
            <Icon className={clsx("h-4 w-4", active && "text-brand")} aria-hidden /> {label}
          </Link>
        );
      })}
      {portalUrl && <a href={portalUrl} className="mt-3 flex items-center gap-3 rounded-lg border border-line px-3 py-2 text-sm font-medium text-muted hover:bg-page hover:text-ink"><Undo2 className="h-4 w-4" aria-hidden /> Về Cổng quản trị</a>}
    </nav>
  );
  return (
    <>
      <button className="rounded-lg p-2 text-ink hover:bg-page lg:hidden" onClick={() => setOpen(true)} aria-label="Mở menu"><Menu className="h-5 w-5" /></button>
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-60 flex-col border-r border-line bg-surface lg:flex">
        <div className="border-b border-line px-4 py-3"><SchoolMark /></div>{list}
      </aside>
      {open && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-black/30" onClick={() => setOpen(false)} />
          <aside className="absolute inset-y-0 left-0 w-64 bg-surface shadow-xl">
            <div className="flex items-center justify-between border-b border-line px-4 py-3"><SchoolMark /><button onClick={() => setOpen(false)} aria-label="Đóng menu" className="rounded p-1 hover:bg-page"><X className="h-5 w-5" /></button></div>{list}
          </aside>
        </div>
      )}
    </>
  );
}

/** Ô chọn tự gửi form khi đổi giá trị */
export function AutoSelect({ children, ...p }: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return <select {...p} onChange={(e) => e.currentTarget.form?.requestSubmit()} className={clsx("rounded-lg border border-line bg-white px-2 py-1.5 text-sm", p.className)}>{children}</select>;
}

export function PrintButton() {
  return <button type="button" onClick={() => window.print()} className="rounded-lg bg-brand px-3.5 py-2 text-sm font-medium text-white hover:bg-brand-dark">In phiếu</button>;
}
