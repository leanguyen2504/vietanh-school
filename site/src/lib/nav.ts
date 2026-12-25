export type NavItem = { href: string; label: string; match?: string[]; children?: { href: string; label: string }[] };

/** Thanh menu. Mục Thông báo chỉ hiện khi đã có bài. `match`: các trang con làm sáng mục cha. */
export function buildNav(hasNotices: boolean): NavItem[] {
  return [
    { href: "/", label: "Trang chủ" },
    { href: "/gioi-thieu", label: "Giới thiệu" },
    {
      href: "/tin-tuc", label: "Tin tức", match: ["/thuc-don"], children: [
        { href: "/tin-tuc", label: "Tất cả tin tức" },
        { href: "/tin-tuc?muc=tin-tuc-su-kien", label: "Hoạt động - Sự kiện" },
        ...(hasNotices ? [{ href: "/tin-tuc?muc=thong-bao", label: "Thông báo" }] : []),
        { href: "/thuc-don", label: "Thực đơn bán trú" },
      ],
    },
    {
      href: "/tuyen-sinh", label: "Tuyển sinh", match: ["/advanced-track"], children: [
        { href: "/tuyen-sinh", label: "Thông tin tuyển sinh" },
        { href: "/advanced-track", label: "Hệ Nâng cao – Cambridge" },
        { href: "/tuyen-sinh#dang-ky", label: "Đăng ký tư vấn" },
      ],
    },
    { href: "/tuyen-dung", label: "Tuyển dụng" },
    { href: "/lien-he", label: "Liên hệ" },
  ];
}

export const isActive = (n: NavItem, pathname: string) =>
  n.href === "/" ? pathname === "/" : [n.href, ...(n.match ?? [])].some((h) => pathname === h || pathname.startsWith(h + "/"));
