import Link from "next/link";
import { SO_PORTAL, telHref, type SiteContent } from "@/lib/site";

const a = "inline-block py-2.5 hover:text-white sm:py-1.5";

export function Footer({ c, hasNotices }: { c: SiteContent; hasNotices: boolean }) {
  const groups = [
    { title: "Nhà trường", links: [["/gioi-thieu", "Giới thiệu"], ["/tin-tuc", "Tin tức"], ["/tin-tuc?muc=tin-tuc-su-kien", "Hoạt động - Sự kiện"], ["/tuyen-dung", "Tuyển dụng"], ["/lien-he", "Liên hệ"]] },
    { title: "Phụ huynh", links: [["/tuyen-sinh", "Tuyển sinh"], ["/advanced-track", "Hệ Nâng cao – Cambridge"], ["/tuyen-sinh#dang-ky", "Đăng ký tư vấn"], ["/thuc-don", "Thực đơn bán trú"], ["/huong-dan", "Hướng dẫn sử dụng"], ...(hasNotices ? [["/tin-tuc?muc=thong-bao", "Thông báo"]] : [])] },
  ];
  return (
    <footer className="bg-earth text-white/85">
      <div className="container-x grid grid-cols-2 gap-8 py-10 lg:grid-cols-[1.5fr_1fr_1fr_1.3fr]">
        <div className="col-span-2 lg:col-span-1">
          <p className="text-lg font-bold text-white">{c.school_name}</p>
          <p className="mt-3 text-sm">Địa chỉ: {c.address}</p>
          {c.phone && <p className="text-sm">Điện thoại: <a href={telHref(c.phone)} className={a}>{c.phone}</a></p>}
          {c.email && <p className="text-sm">Email: <a href={`mailto:${c.email}`} className={a}>{c.email}</a></p>}
        </div>
        {groups.map((g) => (
          <div key={g.title}>
            <p className="font-semibold text-brand-light">{g.title}</p>
            <ul className="mt-2 text-sm">{g.links.map(([href, label]) => <li key={href}><Link href={href} className={a}>{label}</Link></li>)}</ul>
          </div>
        ))}
        <div className="col-span-2 lg:col-span-1">
          <p className="font-semibold text-brand-light">Kết nối</p>
          <ul className="mt-2 text-sm">
            {c.facebook && <li><a href={c.facebook} target="_blank" rel="noreferrer" className={a}>Fanpage Facebook của trường</a></li>}
            <li>
              <a href={SO_PORTAL} target="_blank" rel="noreferrer" className={a}>Cổng thông tin của trường trên hệ thống Sở GD&amp;ĐT Hải Phòng</a>
              <span className="block text-xs text-white/70">Nơi đăng các nội dung công khai theo quy định</span>
            </li>
          </ul>
        </div>
      </div>
      <div className="border-t border-white/10 py-4 text-center text-xs text-white/70">© {new Date().getFullYear()} {c.school_name}</div>
    </footer>
  );
}
