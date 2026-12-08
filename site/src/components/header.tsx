import Link from "next/link";
import { LOGO_URL, telHref, type SiteContent } from "@/lib/site";

export const NAV = [
  { href: "/", label: "Trang chủ" },
  { href: "/gioi-thieu", label: "Giới thiệu" },
  { href: "/tin-tuc", label: "Tin tức" },
  { href: "/advanced-track", label: "Hệ Nâng cao" },
  { href: "/tuyen-sinh", label: "Tuyển sinh" },
  { href: "/thuc-don", label: "Thực đơn" },
  { href: "/tuyen-dung", label: "Tuyển dụng" },
  { href: "/lien-he", label: "Liên hệ" },
];

export function Header({ c }: { c: SiteContent }) {
  return (
    <header className="sticky top-0 z-30 border-b border-line bg-white/95 backdrop-blur">
      <div className="hidden bg-navy text-xs text-white/90 sm:block">
        <div className="container-x flex h-8 items-center justify-between gap-4">
          <span className="truncate">{c.address}</span>
          <span className="flex shrink-0 gap-4">
            {c.phone && <a href={telHref(c.phone)} className="hover:text-white">Hotline: {c.phone}</a>}
            {c.email && <a href={`mailto:${c.email}`} className="hover:text-white">{c.email}</a>}
          </span>
        </div>
      </div>
      <div className="container-x flex h-16 items-center justify-between gap-4">
        <Link href="/" className="flex min-w-0 items-center gap-3">
          <img src={LOGO_URL} alt="Logo Trường Việt-Anh" width={44} height={44} className="h-11 w-11 shrink-0 rounded-full" />
          <span className="min-w-0 leading-tight">
            <span className="block truncate text-sm font-bold text-navy sm:text-base">{c.school_name}</span>
            <span className="block text-xs text-muted">Hải Phòng</span>
          </span>
        </Link>
        <nav className="hidden shrink-0 items-center gap-0.5 lg:flex">
          {NAV.map((n) => (
            <Link key={n.href} href={n.href} className="whitespace-nowrap rounded-full px-2.5 py-2 text-sm font-medium text-ink hover:bg-brand-soft hover:text-brand-dark xl:px-3">{n.label}</Link>
          ))}
          <Link href="/tuyen-sinh#dang-ky" className="btn btn-primary ml-2 whitespace-nowrap">Đăng ký tư vấn</Link>
        </nav>
        <details className="relative lg:hidden">
          <summary className="list-none rounded-lg border border-line px-3 py-2 text-sm font-medium [&::-webkit-details-marker]:hidden">Menu</summary>
          <div className="absolute right-0 mt-2 w-56 rounded-xl border border-line bg-white p-2 shadow-lg">
            {NAV.map((n) => (
              <Link key={n.href} href={n.href} className="block rounded-lg px-3 py-2 text-sm hover:bg-brand-soft">{n.label}</Link>
            ))}
            <Link href="/tuyen-sinh#dang-ky" className="btn btn-primary mt-2 w-full">Đăng ký tư vấn</Link>
          </div>
        </details>
      </div>
    </header>
  );
}
