import type { Metadata } from "next";
import Link from "next/link";
import { PageHero } from "@/components/page-hero";
import { getContent, telHref } from "@/lib/site";

export const revalidate = 60;
export const metadata: Metadata = { title: "Hướng dẫn sử dụng", description: "Cách đăng ký tư vấn tuyển sinh, xem thực đơn bán trú, xem tin tức và nộp hồ sơ ứng tuyển trên website Trường Việt-Anh." };

type Topic = { title: string; steps: string[]; tip?: string; href: string; open: string };

/** Đổi tính năng hay tên nút trên website thì sửa mục tương ứng ở đây. `**chữ**` thành chữ đậm. */
const GROUPS: { title: string; topics: Topic[] }[] = [
  {
    title: "Dành cho phụ huynh",
    topics: [
      {
        title: "Đăng ký tư vấn tuyển sinh cho con", href: "/tuyen-sinh#dang-ky", open: "Mở form đăng ký",
        steps: [
          "Mở mục **Tuyển sinh**, tìm khung **Đăng ký tư vấn**.",
          "Điền họ tên học sinh, họ tên phụ huynh và số điện thoại hoặc Zalo. Các ô khác có thể để trống.",
          "Chọn khối và chương trình quan tâm nếu đã biết.",
          "Bấm **Gửi đăng ký**. Nhà trường sẽ gọi lại theo số điện thoại đã điền.",
        ],
        tip: "Gửi đăng ký chỉ để nhận tư vấn, chưa phải là nhập học.",
      },
      {
        title: "Xem chương trình học và học phí", href: "/tuyen-sinh", open: "Xem thông tin tuyển sinh",
        steps: ["Mở mục **Tuyển sinh** để xem các đợt nhập học và chương trình đang tuyển.", "Kéo xuống phần **Chương trình và lộ trình học**, bấm từng dòng để đọc chi tiết.", "Muốn biết học phí, quý phụ huynh để lại thông tin hoặc gọi cho nhà trường."],
      },
      {
        title: "Tìm hiểu Hệ Nâng cao – Cambridge", href: "/advanced-track", open: "Xem Hệ Nâng cao",
        steps: ["Trong menu **Tuyển sinh**, chọn **Hệ Nâng cao – Cambridge**.", "Trang này giới thiệu lộ trình tiếng Anh từ lớp 1 đến lớp 9 và phần câu hỏi thường gặp."],
      },
      {
        title: "Xem thực đơn bán trú của con", href: "/thuc-don", open: "Xem thực đơn",
        steps: ["Trong menu **Tin tức**, chọn **Thực đơn bán trú**.", "Khung **Thực đơn hôm nay** ở đầu trang có ảnh từng món. Bên dưới là thực đơn cả tuần.", "Bấm vào tên tuần để xem các tuần khác."],
        tip: "Trang báo thực đơn tuần này chưa được cập nhật thì phần bên dưới là thực đơn gần nhất.",
      },
      {
        title: "Đọc tin tức và thông báo", href: "/tin-tuc", open: "Xem tin tức",
        steps: ["Mở mục **Tin tức**.", "Chọn chuyên mục cần xem, ví dụ **Hoạt động - Sự kiện**, rồi bấm vào bài để đọc."],
      },
    ],
  },
  {
    title: "Dành cho ứng viên",
    topics: [
      {
        title: "Tìm việc và nộp hồ sơ ứng tuyển", href: "/tuyen-dung", open: "Xem vị trí đang tuyển",
        steps: [
          "Mở mục **Tuyển dụng**, gõ môn hoặc vị trí vào ô tìm kiếm. Bấm **Thêm bộ lọc** để lọc theo cấp học, hình thức.",
          "Bấm **Xem chi tiết và ứng tuyển** ở vị trí phù hợp, đọc yêu cầu và hạn nộp.",
          "Điền form ở cuối trang. CV để trên Google Drive thì bật quyền **Bất kỳ ai có đường liên kết** rồi dán link.",
          "Bấm **Nộp hồ sơ**. Nhà trường sẽ liên hệ với ứng viên phù hợp.",
        ],
      },
    ],
  },
  {
    title: "Liên hệ nhà trường",
    topics: [
      {
        title: "Gọi điện, gửi email hoặc tìm đường đến trường", href: "/lien-he", open: "Mở trang Liên hệ",
        steps: ["Mở mục **Liên hệ** để xem địa chỉ, số điện thoại và email.", "Trên điện thoại, bấm vào số để gọi ngay.", "Bấm **Chỉ đường** để mở bản đồ."],
      },
    ],
  },
];

const rich = (s: string) => s.split("**").map((p, i) => (i % 2 ? <strong key={i} className="font-semibold text-navy">{p}</strong> : p));

export default async function GuidePage() {
  const c = await getContent();
  return (
    <>
      <PageHero title="Hướng dẫn sử dụng" subtitle="Bấm vào việc quý phụ huynh, anh chị muốn làm để xem từng bước" />
      <div className="container-x section-y max-w-4xl space-y-10">
        {GROUPS.map((g, gi) => (
          <section key={g.title}>
            <h2 className="mb-3 text-xl font-bold text-navy">{g.title}</h2>
            <div className="divide-y divide-line rounded-2xl border border-line">
              {g.topics.map((t, ti) => (
                <details key={t.title} className="group px-5" open={!gi && !ti}>
                  <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 py-3 font-semibold text-navy [&::-webkit-details-marker]:hidden">
                    <h3>{t.title}</h3>
                    <span aria-hidden className="text-xl text-brand transition group-open:rotate-45">+</span>
                  </summary>
                  <div className="pb-5">
                    <ol className="list-decimal space-y-2 pl-5 leading-relaxed text-ink marker:font-semibold marker:text-brand">{t.steps.map((s) => <li key={s}>{rich(s)}</li>)}</ol>
                    {t.tip && <p className="mt-3 rounded-xl bg-brand-soft px-4 py-3 text-sm text-ink">{t.tip}</p>}
                    <Link href={t.href} className="btn btn-primary mt-4">{t.open}</Link>
                  </div>
                </details>
              ))}
            </div>
          </section>
        ))}
        {c.phone && <p className="rounded-2xl bg-page p-5 text-ink">Vẫn chưa làm được? Quý phụ huynh, anh chị gọi <a href={telHref(c.phone)} className="link font-semibold">{c.phone}</a> để nhà trường hỗ trợ.</p>}
      </div>
    </>
  );
}
