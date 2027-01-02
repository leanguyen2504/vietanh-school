"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import clsx from "clsx";

const ITEMS = [["/hoc-sinh", "Lớp của em"], ["/hoc-sinh/dang-ky-hoc", "Đăng ký học"], ["/hoc-sinh/tin-nhan", "Nhắn tin"]] as const;

export function StudentNav({ unread }: { unread: number }) {
  const path = usePathname();
  return (
    <nav className="border-b border-line bg-surface" aria-label="Cổng học sinh">
      <div className="mx-auto flex max-w-4xl px-2">
        {ITEMS.map(([href, label]) => (
          <Link key={href} href={href} aria-current={path === href ? "page" : undefined}
            className={clsx("flex min-h-12 flex-1 items-center justify-center gap-1.5 border-b-2 px-2 text-center text-sm font-medium sm:flex-none sm:px-4", path === href ? "border-brand text-brand-dark" : "border-transparent text-muted hover:text-ink")}>
            {label}
            {href.endsWith("tin-nhan") && unread > 0 && <span className="rounded-full bg-danger px-1.5 text-xs font-semibold text-white" aria-label={`${unread} tin chưa đọc`}>{unread}</span>}
          </Link>
        ))}
      </div>
    </nav>
  );
}
