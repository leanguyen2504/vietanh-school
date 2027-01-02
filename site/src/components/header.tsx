import Link from "next/link";
import type { NavItem } from "@/lib/nav";
import { LOGO_URL, telHref, type SiteContent } from "@/lib/site";
import { GuideIcon } from "./guide-icon";
import { DesktopNav, MobileNav } from "./nav";

export function Header({ c, nav }: { c: SiteContent; nav: NavItem[] }) {
  return (
    <header className="sticky top-0 z-30 border-b border-line bg-white/95 backdrop-blur">
      <div className="hidden bg-earth text-xs text-white/90 sm:block">
        <div className="container-x flex h-8 items-center justify-between gap-4">
          <span className="truncate">{c.address}</span>
          <span className="flex shrink-0 gap-4">
            {c.phone && <a href={telHref(c.phone)} className="hover:text-white">Hotline: {c.phone}</a>}
            {c.email && <a href={`mailto:${c.email}`} className="hover:text-white">{c.email}</a>}
            <Link href="/huong-dan" className="flex items-center gap-1 font-medium text-white hover:underline"><GuideIcon className="h-4 w-4" />Hướng dẫn sử dụng</Link>
          </span>
        </div>
      </div>
      <div className="container-x flex h-16 items-center justify-between gap-3">
        <Link href="/" className="flex min-w-0 items-center gap-3">
          <img src={LOGO_URL} alt="Logo Trường Việt-Anh" width={44} height={44} className="h-11 w-11 shrink-0 rounded-full" />
          <span className="min-w-0 leading-tight">
            <span className="line-clamp-2 text-sm font-bold leading-tight text-navy sm:line-clamp-1 sm:text-base">{c.school_name}</span>
            <span className="hidden text-xs text-muted sm:block">Hải Phòng</span>
          </span>
        </Link>
        <DesktopNav nav={nav} />
        <div className="flex shrink-0 items-center gap-2 lg:hidden">
          {c.phone && (
            <a href={telHref(c.phone)} aria-label={`Gọi nhà trường: ${c.phone}`} className="grid h-11 w-11 place-items-center rounded-lg border border-field text-brand-dark sm:hidden">
              <svg aria-hidden viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className="h-5 w-5"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.8 19.8 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.12 4.18 2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.13.96.36 1.9.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.91.34 1.85.57 2.81.7A2 2 0 0 1 22 16.92z" /></svg>
            </a>
          )}
          <Link href="/huong-dan" aria-label="Hướng dẫn sử dụng" className="grid h-11 w-11 place-items-center rounded-lg bg-earth text-white sm:hidden"><GuideIcon className="h-5 w-5" /></Link>
          <MobileNav nav={nav} />
        </div>
      </div>
    </header>
  );
}
