"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { isActive, type NavItem } from "@/lib/nav";

const item = "whitespace-nowrap border-b-2 px-2.5 py-2 text-sm font-medium hover:text-brand-dark xl:px-3";
const deskTone = (on: boolean) => (on ? "border-brand text-brand-dark" : "border-transparent text-ink");
const tone = (on: boolean) => (on ? "bg-brand-soft text-brand-dark" : "text-ink");

export function DesktopNav({ nav }: { nav: NavItem[] }) {
  const pathname = usePathname();
  // Esc: đóng menu con đang mở bằng bàn phím
  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Escape") (document.activeElement as HTMLElement | null)?.blur();
  };
  return (
    <nav aria-label="Menu chính" onKeyDown={onKeyDown} className="hidden shrink-0 items-center gap-0.5 lg:flex">
      {nav.map((n) => {
        const on = isActive(n, pathname);
        const current = pathname === n.href ? "page" : undefined;
        return n.children ? (
          <div key={n.href} className="group relative">
            <Link href={n.href} aria-current={current} className={`flex items-center gap-1 ${item} ${deskTone(on)}`}>
              {n.label}<span aria-hidden className="text-[10px] opacity-60">▾</span>
            </Link>
            <div className="invisible absolute left-0 top-full z-40 pt-2 opacity-0 transition group-focus-within:visible group-focus-within:opacity-100 group-hover:visible group-hover:opacity-100">
              <div className="w-60 rounded-xl border border-line bg-white p-2 shadow-lg">
                {n.children.map((s) => (
                  <Link key={s.href} href={s.href} className="block rounded-lg px-3 py-2 text-sm text-ink hover:bg-brand-soft hover:text-brand-dark">{s.label}</Link>
                ))}
              </div>
            </div>
          </div>
        ) : (
          <Link key={n.href} href={n.href} aria-current={current} className={`${item} ${deskTone(on)}`}>{n.label}</Link>
        );
      })}
      <Link href="/tuyen-sinh#dang-ky" className="btn btn-primary ml-2 whitespace-nowrap">Đăng ký tư vấn</Link>
    </nav>
  );
}

/** Menu điện thoại: tự đóng khi chọn mục, chạm ra ngoài hoặc bấm Esc. */
export function MobileNav({ nav }: { nav: NavItem[] }) {
  const pathname = usePathname();
  const ref = useRef<HTMLDetailsElement>(null);
  const close = () => { if (ref.current) ref.current.open = false; };

  useEffect(close, [pathname]);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    // Chặn luôn cú chạm ra ngoài để không vô tình mở liên kết nằm dưới menu
    const onClick = (e: MouseEvent) => {
      if (!el.open || el.contains(e.target as Node)) return;
      e.preventDefault();
      e.stopPropagation();
      close();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || !el.open) return;
      close();
      el.querySelector("summary")?.focus();
    };
    document.addEventListener("click", onClick, true);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("click", onClick, true);
      document.removeEventListener("keydown", onKey);
    };
  }, []);

  return (
    <details ref={ref} className="relative lg:hidden">
      <summary className="flex min-h-11 cursor-pointer list-none items-center rounded-lg border border-field px-3 text-sm font-medium [&::-webkit-details-marker]:hidden">Menu</summary>
      <nav aria-label="Menu điện thoại" onClick={(e) => { if ((e.target as HTMLElement).closest("a")) close(); }}
        className="absolute right-0 mt-2 max-h-[75vh] w-72 overflow-y-auto rounded-xl border border-line bg-white p-2 shadow-lg">
        {nav.map((n) => (
          <div key={n.href}>
            <Link href={n.href} aria-current={pathname === n.href ? "page" : undefined} className={`block rounded-lg px-3 py-3 text-sm font-medium hover:bg-brand-soft ${tone(isActive(n, pathname))}`}>{n.label}</Link>
            {n.children?.filter((s) => s.href !== n.href && !s.href.includes("#")).map((s) => (
              <Link key={s.href} href={s.href} className="block rounded-lg py-3 pl-6 pr-3 text-sm text-muted hover:bg-brand-soft hover:text-ink">{s.label}</Link>
            ))}
          </div>
        ))}
        <Link href="/tuyen-sinh#dang-ky" className="btn btn-primary mt-2 w-full">Đăng ký tư vấn</Link>
      </nav>
    </details>
  );
}
