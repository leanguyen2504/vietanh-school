import { PUBLIC_SITE, SCHOOL_FANPAGE } from "@/lib/admissions";

/**
 * Sơ đồ các lớp của Việt Anh Portal (trang /so-do), từ người quản lý xuống mọi người.
 * Lớp 0 (hệ thống giáo dục chung, quản lý nhiều trường) là web khác, chưa có: khi có thì đặt PARENT_SYSTEM_URL và PARENT_SYSTEM_NAME trên Vercel.
 * Quyền thật nằm ở database (RLS) và src/lib/roles.ts; tệp này chỉ mô tả và dẫn đường.
 */
export type LayerLink = { name: string; href: string; external?: boolean };
export type Layer = { level: 1 | 2 | 3 | 4; name: string; who: string; can: string; share: string; url: string; send?: string; links: LayerLink[] };

export function parentSystem(env: Record<string, string | undefined> = process.env) {
  const url = env.PARENT_SYSTEM_URL;
  return { name: env.PARENT_SYSTEM_NAME || "Hệ thống giáo dục chung", url: url?.startsWith("https://") ? url : null };
}

export const layers = (origin: string, examUrl?: string | null): Layer[] => [
  {
    level: 1, name: "Ban giám đốc", who: "Chủ đầu tư, Ban giám đốc và quản trị hệ thống", url: `${origin}/owner`,
    can: "Thấy và quản lý mọi việc của trường.", share: "Không gửi link này ra ngoài.",
    links: [
      { name: "Tổng quan điều hành", href: "/owner" }, { name: "Tài chính", href: "/finance" },
      { name: "Tuyển sinh", href: "/admissions" }, { name: "Trình duyệt văn bản", href: "/approvals" },
    ],
  },
  {
    level: 2, name: "Cổng nội bộ", who: "Cán bộ, giáo viên, nhân viên", url: `${origin}/login`,
    can: "Nhận việc, xem lịch, điểm danh. Mỗi người chỉ thấy học sinh và mục thuộc việc của mình.", share: "Gửi khi người nhận đã có tài khoản.",
    send: "Cổng nội bộ Trường Việt Anh, đăng nhập bằng email nhà trường đã cấp",
    links: [
      { name: "Công việc", href: "/tasks" }, { name: "Lịch công tác", href: "/events" }, { name: "Học sinh", href: "/students" },
      { name: "Lớp học", href: "/classes" }, { name: "Nhân sự", href: "/staff" }, { name: "Điểm danh", href: "/attendance" },
      ...(examUrl ? [{ name: "Khảo thí", href: examUrl, external: true }] : []),
    ],
  },
  {
    level: 3, name: "Cổng học sinh", who: "Học sinh có tài khoản", url: `${origin}/login`,
    can: "Xem thời khóa biểu, đăng ký học, nhắn tin với giáo viên đang dạy mình. Không thấy thông tin của bạn khác.", share: "Gửi sau khi đã cấp tài khoản và mở cổng.",
    send: "Cổng học sinh Trường Việt Anh, đăng nhập bằng mã học sinh",
    links: [
      { name: "Lớp mở đăng ký", href: "/cong-hoc-sinh" }, { name: "Tin nhắn học sinh", href: "/cong-hoc-sinh?tab=tin-nhan" },
      { name: "Tài khoản học sinh", href: "/cong-hoc-sinh?tab=tai-khoan" },
    ],
  },
  {
    level: 4, name: "Trang công khai", who: "Mọi người", url: PUBLIC_SITE,
    can: "Giới thiệu trường, tin tức, tuyển sinh, tuyển dụng, thực đơn.", share: "Gửi thoải mái.",
    send: "Website Trường Tiểu học và THCS Việt Anh",
    links: [
      { name: "Website trường", href: PUBLIC_SITE, external: true }, { name: "Tin tức", href: `${PUBLIC_SITE}/tin-tuc`, external: true },
      { name: "Tuyển sinh", href: `${PUBLIC_SITE}/tuyen-sinh`, external: true }, { name: "Thực đơn", href: `${PUBLIC_SITE}/thuc-don`, external: true },
      { name: "Form đăng ký tuyển sinh", href: "/dang-ky", external: true }, { name: "Fanpage", href: SCHOOL_FANPAGE, external: true },
    ],
  },
];

export const shareText = (l: Layer): string | null => (l.send ? `${l.send}: ${l.url}` : null);
