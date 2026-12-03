import Link from "next/link";
import clsx from "clsx";
import type { Ctx } from "@/lib/auth";
import { admissionsPerms } from "@/lib/admissions";

export function AdmissionsTabs({ ctx, active }: { ctx: Ctx; active: "overview" | "leads" | "programs" | "results" | "team" }) {
  const p = admissionsPerms(ctx);
  const tabs = [
    { key: "overview", href: "/admissions", label: "Tổng quan" },
    p.leads && { key: "leads", href: "/admissions/leads", label: p.manage ? "Hồ sơ tuyển sinh" : "Hồ sơ của tôi" },
    { key: "programs", href: "/admissions/programs", label: "Chương trình & chỉ tiêu" },
    { key: "results", href: "/admissions/results", label: "Kết quả & ghi công" },
    p.team && { key: "team", href: "/admissions/team", label: "Đội tuyển sinh" },
  ].filter(Boolean) as { key: string; href: string; label: string }[];
  return (
    <nav className="mb-5 flex gap-1 overflow-x-auto border-b border-line [scrollbar-width:thin]" aria-label="Mục tuyển sinh">
      {tabs.map((t) => (
        <Link
          key={t.key}
          href={t.href}
          aria-current={active === t.key ? "page" : undefined}
          className={clsx(
            "-mb-px whitespace-nowrap border-b-2 px-3 py-2 text-sm font-medium",
            active === t.key ? "border-brand text-brand-dark" : "border-transparent text-muted hover:text-ink",
          )}
        >
          {t.label}
        </Link>
      ))}
    </nav>
  );
}
