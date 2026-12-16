import Link from "next/link";
import { SO_PORTAL, telHref, type SiteContent } from "@/lib/site";
import { NAV_FLAT } from "./header";

export function Footer({ c }: { c: SiteContent }) {
  return (
    <footer className="mt-16 bg-navy text-white/85">
      <div className="container-x grid gap-8 py-10 sm:grid-cols-2 lg:grid-cols-3">
        <div>
          <p className="text-lg font-bold text-white">{c.school_name}</p>
          <p className="mt-3 text-sm">Địa chỉ: {c.address}</p>
          {c.phone && <p className="mt-1 text-sm">Điện thoại: <a href={telHref(c.phone)} className="hover:text-white">{c.phone}</a></p>}
          {c.email && <p className="mt-1 text-sm">Email: <a href={`mailto:${c.email}`} className="hover:text-white">{c.email}</a></p>}
        </div>
        <div>
          <p className="font-semibold text-white">Liên kết</p>
          <ul className="mt-3 space-y-1.5 text-sm">
            {NAV_FLAT.map((n) => <li key={n.href}><Link href={n.href} className="hover:text-white">{n.label}</Link></li>)}
          </ul>
        </div>
        <div>
          <p className="font-semibold text-white">Kết nối</p>
          <ul className="mt-3 space-y-1.5 text-sm">
            {c.facebook && <li><a href={c.facebook} target="_blank" rel="noreferrer" className="hover:text-white">Fanpage Facebook của trường</a></li>}
            <li>
              <a href={SO_PORTAL} target="_blank" rel="noreferrer" className="hover:text-white">Cổng thông tin của trường trên hệ thống Sở GD&amp;ĐT Hải Phòng</a>
              <span className="block text-xs text-white/60">Nơi đăng các nội dung công khai theo quy định</span>
            </li>
          </ul>
        </div>
      </div>
      <div className="border-t border-white/10 py-4 text-center text-xs text-white/60">© {new Date().getFullYear()} {c.school_name}</div>
    </footer>
  );
}
