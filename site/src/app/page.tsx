import Link from "next/link";
import { PostCard } from "@/components/post-card";
import { getContent, listPosts, telHref } from "@/lib/site";

export const revalidate = 60;

export default async function Home() {
  const [c, posts, notices, admissions] = await Promise.all([
    getContent(),
    listPosts(null, 7),
    listPosts("Thông báo", 5),
    listPosts("Tuyển sinh", 3),
  ]);
  const pinned = posts.filter((p) => p.pinned);
  const featured = [...pinned, ...posts.filter((p) => !p.pinned)].slice(0, 6);

  return (
    <>
      <section className="relative isolate overflow-hidden bg-navy text-white">
        {c.hero_image && <img src={c.hero_image} alt="" className="absolute inset-0 -z-10 h-full w-full object-cover opacity-45" />}
        <div className="absolute inset-0 -z-10 bg-gradient-to-r from-navy/90 via-navy/60 to-transparent" />
        <div className="container-x py-20 sm:py-28">
          <p className="text-sm font-semibold uppercase tracking-wider text-brand-soft">Tiểu học · Trung học cơ sở · Hải Phòng</p>
          <h1 className="mt-3 max-w-2xl text-3xl font-bold leading-tight sm:text-5xl">{c.hero_title}</h1>
          {c.hero_subtitle && <p className="mt-4 max-w-xl text-lg text-white/85">{c.hero_subtitle}</p>}
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="/tuyen-sinh#dang-ky" className="btn btn-primary">Đăng ký tư vấn tuyển sinh</Link>
            <Link href="/gioi-thieu" className="btn btn-outline">Tìm hiểu về trường</Link>
          </div>
        </div>
      </section>

      <section className="border-b border-line bg-brand-soft">
        <div className="container-x grid gap-4 py-6 sm:grid-cols-3">
          <QuickLink href="/tuyen-sinh" title="Tuyển sinh" text="Thông tin tuyển sinh và đăng ký tư vấn trực tuyến" />
          <QuickLink href="/tin-tuc?muc=thong-bao" title="Thông báo" text="Thông báo mới nhất của nhà trường tới phụ huynh" />
          <QuickLink href="/lien-he" title="Liên hệ" text={c.phone ? `Hotline ${c.phone}` : "Địa chỉ và cách liên hệ với nhà trường"} />
        </div>
      </section>

      <section className="container-x py-12">
        <div className="mb-6 flex items-end justify-between gap-4">
          <h2 className="section-title">Tin tức – Sự kiện</h2>
          <Link href="/tin-tuc" className="link text-sm font-medium">Xem tất cả</Link>
        </div>
        {featured.length ? (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{featured.map((p) => <PostCard key={p.slug} p={p} />)}</div>
        ) : (
          <p className="rounded-xl border border-dashed border-line bg-page p-6 text-center text-muted">Nhà trường sẽ sớm cập nhật tin tức tại đây.</p>
        )}
      </section>

      <section className="bg-page">
        <div className="container-x grid gap-8 py-12 lg:grid-cols-2">
          <div>
            <h2 className="section-title">Thông báo</h2>
            {notices.length ? (
              <ul className="mt-5 divide-y divide-line rounded-2xl border border-line bg-white">
                {notices.map((p) => (
                  <li key={p.slug}><Link href={`/tin-tuc/${p.slug}`} className="block px-4 py-3 hover:bg-brand-soft"><span className="font-medium text-ink">{p.title}</span></Link></li>
                ))}
              </ul>
            ) : <p className="mt-5 text-muted">Chưa có thông báo mới.</p>}
          </div>
          <div className="rounded-2xl bg-gradient-to-br from-brand to-brand-dark p-6 text-white sm:p-8">
            <h2 className="text-2xl font-bold">Tuyển sinh</h2>
            <p className="mt-2 text-white/90">Quý phụ huynh để lại thông tin, nhà trường sẽ liên hệ tư vấn trong thời gian sớm nhất.</p>
            {!!admissions.length && (
              <ul className="mt-4 space-y-2 text-sm">
                {admissions.map((p) => <li key={p.slug}><Link href={`/tin-tuc/${p.slug}`} className="underline-offset-2 hover:underline">› {p.title}</Link></li>)}
              </ul>
            )}
            <div className="mt-6 flex flex-wrap gap-3">
              <Link href="/tuyen-sinh#dang-ky" className="btn bg-white text-brand-dark hover:bg-brand-soft">Đăng ký tư vấn</Link>
              {c.phone && <a href={telHref(c.phone)} className="btn btn-outline">Gọi {c.phone}</a>}
            </div>
          </div>
        </div>
      </section>
    </>
  );
}

function QuickLink({ href, title, text }: { href: string; title: string; text: string }) {
  return (
    <Link href={href} className="rounded-xl bg-white p-4 shadow-sm transition hover:shadow-md">
      <p className="font-semibold text-navy">{title}</p>
      <p className="mt-1 text-sm text-muted">{text}</p>
    </Link>
  );
}
