import Link from "next/link";
import { Campus3D } from "@/components/campus-3d";
import { PostCard } from "@/components/post-card";
import { responsive } from "@/lib/image";
import { bulletsOf, splitRooms } from "@/lib/sections";
import { admissionOptions, fmtDay, getContent, listJobs, listPosts, telHref } from "@/lib/site";

export const revalidate = 60;

/** Giữ "Việt-Anh" trên cùng một dòng, không để trình duyệt ngắt ở dấu gạch nối */
const keepName = (title: string) =>
  title.split(/(Việt\s?-\s?Anh)/).map((t, i) => (i % 2 ? <span key={i} className="whitespace-nowrap">{t}</span> : t));

export default async function Home() {
  const [c, posts, notices, jobs, options] = await Promise.all([
    getContent(),
    listPosts(null, 12),
    listPosts("Thông báo", 5),
    listJobs(),
    admissionOptions(),
  ]);
  // Mục tuyển dụng chỉ hiện khi có tin đang tuyển hoặc nhà trường đã ghi dòng thông báo tuyển dụng
  const hiring = jobs.length > 0 || !!c.recruitment_banner;
  // Tin tuyển sinh đã có khung riêng, nên ưu tiên tin hoạt động; thiếu thì mới lấy thêm tin tuyển sinh
  const rank = (p: (typeof posts)[number]) => (p.category === "Tuyển sinh" ? 2 : 0) + (p.pinned ? 0 : 1);
  const featured = [...posts].sort((a, b) => rank(a) - rank(b)).slice(0, 3);
  // Hai mục dưới lấy từ nội dung trang Giới thiệu, sửa ở mục Website trường là trang chủ đổi theo
  const reasons = bulletsOf(c.intro, /^Vì sao chọn/i).slice(0, 4);
  const rooms = splitRooms(c.facilities).rooms.slice(0, 6);
  const summer = options.programs.filter((p) => /^Khóa hè/i.test(p.name));
  const summerNames = summer.map((p) => p.name.replace(/^[^:]*:\s*/, "")).join(", ");

  return (
    <>
      {/* Mảng chữ navy bên trái, mô hình 3D khuôn viên bên phải; điện thoại thì mô hình nằm dưới chữ */}
      <section className="bg-navy text-white lg:grid lg:min-h-[520px] lg:grid-cols-[minmax(0,1fr)_64%]">
        <div className="flex items-center px-4 py-12 sm:px-6 lg:py-16 lg:pl-[max(1.5rem,calc((100vw-72rem)/2+1.5rem))] lg:pr-6">
          <div>
            <p className="text-sm font-semibold text-brand-light">Tiểu học · Trung học cơ sở · Hải Phòng</p>
            <h1 className="mt-3 text-3xl font-bold leading-tight sm:text-4xl sm:leading-tight lg:text-[2rem] lg:leading-tight xl:text-4xl xl:leading-tight">{keepName(c.hero_title)}</h1>
            {c.hero_subtitle && <p className="mt-4 max-w-xl text-lg text-white/90">{c.hero_subtitle}</p>}
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/tuyen-sinh#dang-ky" className="btn btn-primary">Đăng ký tư vấn tuyển sinh</Link>
              <Link href="/gioi-thieu" className="btn btn-outline">Tìm hiểu về trường</Link>
            </div>
          </div>
        </div>
        <Campus3D />
      </section>

      <section className="border-b border-line bg-brand-soft">
        <div className="container-x">
          <Link href="/tuyen-sinh" className="group flex flex-wrap items-center gap-x-4 gap-y-2 py-4">
            <span className="rounded-md bg-brand px-2.5 py-0.5 text-sm font-semibold text-white">Tuyển sinh</span>
            <span className="min-w-0 basis-full text-base text-ink sm:text-sm lg:flex-1 lg:basis-0">{c.admissions_banner || "Nhà trường đang nhận đăng ký tư vấn tuyển sinh năm học mới"}</span>
            <span className="text-sm font-semibold text-brand-dark group-hover:underline">Xem thông tin tuyển sinh ›</span>
          </Link>
        </div>
      </section>

      {!!reasons.length && (
        <section className="bg-page">
          <div className="container-x section-y">
            <h2 className="section-title mb-6">Vì sao chọn Trường <span className="whitespace-nowrap">Việt-Anh</span>?</h2>
            <ul className="grid gap-x-8 gap-y-7 sm:grid-cols-2 lg:grid-cols-4">
              {reasons.map((r) => (
                <li key={r.name} className="border-t-2 border-brand pt-4">
                  <h3 className="font-semibold text-navy">{r.name}</h3>
                  <p className="mt-2 leading-relaxed text-muted sm:text-sm">{r.text}</p>
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}

      <section className="container-x section-y">
        <h2 className="section-title mb-6">Chương trình học</h2>
        <div className={`grid gap-5 ${summer.length ? "md:grid-cols-3" : "md:grid-cols-2"}`}>
          <ProgramCard href="/tuyen-sinh" title="Hệ Chuẩn" text="Chương trình của Bộ Giáo dục và Đào tạo kết hợp tiếng Anh theo chuẩn Cambridge, học qua dự án và trải nghiệm." cta="Xem thông tin tuyển sinh" />
          <ProgramCard href="/advanced-track" title="Hệ Nâng cao – Cambridge" text="Lộ trình tiếng Anh Cambridge 9 năm (lớp 1–9), chuẩn CEFR, định hướng IELTS từ lớp 6." cta="Xem lộ trình" />
          {!!summer.length && <ProgramCard href="/tuyen-sinh#chuong-trinh" title={summer[0].name.split(":")[0]} text={`${summerNames}.`} cta="Xem các khóa học" />}
        </div>
      </section>

      {!!rooms.length && (
        <section className="bg-page">
          <div className="container-x section-y">
            <SectionHead title="Cơ sở vật chất" href="/gioi-thieu#facilities" cta="Xem tất cả" />
            <div className="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-3">
              {rooms.map((r) => (
                <figure key={r.title} className="overflow-hidden rounded-2xl border border-line bg-white">
                  <img {...responsive(r.images[0])} sizes="(min-width: 1024px) 360px, 50vw" alt="" loading="lazy" className="aspect-[3/2] w-full object-cover" />
                  <figcaption className="px-3 py-2.5 text-sm font-medium text-navy sm:px-5">{r.title}</figcaption>
                </figure>
              ))}
            </div>
          </div>
        </section>
      )}

      <section className="container-x section-y">
        <SectionHead title="Tin tức – Sự kiện" href="/tin-tuc" cta="Xem tất cả" />
        {featured.length ? (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{featured.map((p) => <PostCard key={p.slug} p={p} />)}</div>
        ) : (
          <p className="rounded-xl border border-dashed border-line bg-page p-6 text-center text-muted">Nhà trường sẽ sớm cập nhật tin tức tại đây.</p>
        )}
        <p className="mt-4"><Link href="/thuc-don" className="link inline-flex min-h-11 items-center text-sm font-medium">Xem thực đơn bán trú ›</Link></p>
      </section>

      {!!notices.length && (
        <section className="bg-page">
          <div className="container-x section-y">
            <SectionHead title="Thông báo" href="/tin-tuc?muc=thong-bao" cta="Xem tất cả" />
            <ul className="divide-y divide-line rounded-2xl border border-line bg-white">
              {notices.map((p) => (
                <li key={p.slug}><Link href={`/tin-tuc/${p.slug}`} className="block px-5 py-3 hover:bg-brand-soft"><span className="font-medium text-ink">{p.title}</span></Link></li>
              ))}
            </ul>
          </div>
        </section>
      )}

      {hiring && (
        <section className="container-x section-y">
          <SectionHead
            title="Tuyển dụng giáo viên"
            text={c.recruitment_banner || (jobs.length ? `Nhà trường đang tuyển ${jobs.length} vị trí` : "Cùng đồng hành với Trường Việt-Anh")}
            href="/tuyen-dung"
            cta="Xem tất cả vị trí"
          />
          {jobs.length ? (
            <div className="grid gap-x-8 border-t border-line md:grid-cols-3">
              {jobs.slice(0, 3).map((j) => (
                <Link key={j.slug} href={`/tuyen-dung/${j.slug}`} className="group border-b border-line py-5">
                  <h3 className="font-semibold text-navy group-hover:text-brand-dark">{j.title}</h3>
                  <p className="mt-2 text-sm text-muted">
                    {[j.quantity ? `${j.quantity} người` : null, j.employment_type, j.deadline ? `Hạn nộp ${fmtDay(j.deadline)}` : null].filter(Boolean).join(" · ")}
                  </p>
                </Link>
              ))}
            </div>
          ) : (
            <p className="rounded-xl border border-dashed border-line bg-page p-6 text-center text-muted">Thông tin chi tiết các vị trí đang được cập nhật.</p>
          )}
        </section>
      )}

      <section className="bg-brand-dark text-white">
        <div className="container-x flex flex-col gap-6 py-10 lg:flex-row lg:items-center lg:justify-between lg:py-12">
          <div>
            <h2 className="text-2xl font-bold leading-tight sm:text-3xl">Đăng ký tư vấn tuyển sinh</h2>
            <p className="mt-2 max-w-2xl">Quý phụ huynh để lại thông tin, nhà trường sẽ liên hệ tư vấn trong thời gian sớm nhất.</p>
          </div>
          <div className="flex shrink-0 flex-wrap gap-3">
            <Link href="/tuyen-sinh#dang-ky" className="btn bg-white text-brand-dark hover:bg-brand-soft">Đăng ký tư vấn</Link>
            {c.phone && <a href={telHref(c.phone)} className="btn btn-outline">Gọi {c.phone}</a>}
          </div>
        </div>
      </section>
    </>
  );
}

function SectionHead({ title, text, href, cta }: { title: string; text?: string; href: string; cta: string }) {
  return (
    <div className="mb-6 flex items-end justify-between gap-4">
      <div>
        <h2 className="section-title">{title}</h2>
        {text && <p className="mt-1 text-muted">{text}</p>}
      </div>
      <Link href={href} className="link inline-flex min-h-11 shrink-0 items-end text-sm font-medium">{cta}</Link>
    </div>
  );
}

function ProgramCard({ href, title, text, cta }: { href: string; title: string; text: string; cta: string }) {
  return (
    <Link href={href} className="group flex flex-col rounded-2xl border border-line p-5 transition hover:border-brand hover:shadow-md">
      <h3 className="text-lg font-semibold text-navy group-hover:text-brand-dark">{title}</h3>
      <p className="mt-2 flex-1 leading-relaxed text-muted sm:text-sm">{text}</p>
      <span className="mt-4 text-sm font-semibold text-brand-dark">{cta} ›</span>
    </Link>
  );
}
