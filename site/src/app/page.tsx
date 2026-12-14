import Link from "next/link";
import { FacebookFeed } from "@/components/facebook-feed";
import { PostCard } from "@/components/post-card";
import { fmtDay, getContent, listJobs, listPosts, telHref } from "@/lib/site";

export const revalidate = 60;

export default async function Home() {
  const [c, posts, notices, admissions, jobs] = await Promise.all([
    getContent(),
    listPosts(null, 7),
    listPosts("Thông báo", 5),
    listPosts("Tuyển sinh", 3),
    listJobs(),
  ]);
  // Mục tuyển dụng chỉ hiện khi có tin đang tuyển hoặc nhà trường đã ghi dòng thông báo tuyển dụng
  const hiring = jobs.length > 0 || !!c.recruitment_banner;
  const pinned = posts.filter((p) => p.pinned);
  const featured = [...pinned, ...posts.filter((p) => !p.pinned)].slice(0, 6);
  const showFeed = !!c.facebook && c.facebook_feed_enabled !== "0";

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

      <section className="border-t border-white/15 bg-navy text-white">
        <div className={`container-x grid md:gap-10 ${hiring ? "md:grid-cols-2" : ""}`}>
          <Highlight
            href="/tuyen-sinh#dang-ky"
            tag="Tuyển sinh"
            text={c.admissions_banner || "Nhà trường đang nhận đăng ký tư vấn tuyển sinh năm học mới"}
            cta="Đăng ký tư vấn"
          />
          {hiring && (
            <Highlight
              href="/tuyen-dung"
              tag="Tuyển dụng"
              text={c.recruitment_banner || `Nhà trường đang tuyển ${jobs.length} vị trí, mời quý thầy cô ứng tuyển`}
              cta="Xem vị trí và ứng tuyển"
            />
          )}
        </div>
      </section>

      <section className="border-b border-line bg-brand-soft">
        <div className="container-x grid gap-4 py-6 sm:grid-cols-2 lg:grid-cols-4">
          <QuickLink href="/tuyen-sinh" title="Tuyển sinh" text="Thông tin tuyển sinh và đăng ký tư vấn trực tuyến" />
          <QuickLink href="/tuyen-dung" title="Tuyển dụng" text={hiring ? "Nhà trường đang tuyển giáo viên, ứng tuyển trực tuyến" : "Cơ hội làm việc tại Trường Việt-Anh"} />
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
        <div className={`container-x grid gap-8 py-12 ${showFeed ? "lg:grid-cols-[1fr_400px]" : "lg:grid-cols-2"}`}>
          <div className="space-y-8">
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
          {showFeed && <FacebookFeed pageUrl={c.facebook} title={c.facebook_feed_title} />}
        </div>
      </section>

      {hiring && (
        <section className="container-x py-12">
          <div className="mb-6 flex items-end justify-between gap-4">
            <div>
              <h2 className="section-title">Tuyển dụng giáo viên</h2>
              <p className="mt-1 text-muted">{c.recruitment_banner || "Cùng đồng hành với Trường Việt-Anh"}</p>
            </div>
            <Link href="/tuyen-dung" className="link shrink-0 text-sm font-medium">Xem tất cả</Link>
          </div>
          {jobs.length > 0 && (
            <form action="/tuyen-dung" role="search" className="mb-6 flex flex-col gap-2 sm:flex-row">
              <label className="sr-only" htmlFor="job-q">Tìm vị trí tuyển dụng</label>
              <input id="job-q" name="q" type="search" placeholder="Tìm vị trí: tiếng anh, toán, trợ giảng…" className="input flex-1" autoComplete="off" />
              <button type="submit" className="btn btn-primary">Tìm việc</button>
            </form>
          )}
          {jobs.length ? (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {jobs.slice(0, 6).map((j) => (
                <Link key={j.slug} href={`/tuyen-dung/${j.slug}`} className="group rounded-2xl border border-line p-5 transition hover:border-brand hover:shadow-md">
                  <p className="text-xs font-semibold uppercase tracking-wide text-brand-dark">{j.category}</p>
                  <h3 className="mt-1 font-semibold text-navy group-hover:text-brand-dark">{j.title}</h3>
                  <p className="mt-2 text-sm text-muted">
                    {[j.quantity ? `${j.quantity} người` : null, j.employment_type, j.work_mode, j.deadline ? `Hạn nộp ${fmtDay(j.deadline)}` : null].filter(Boolean).join(" · ")}
                  </p>
                  <span className="mt-3 inline-block text-sm font-semibold text-brand-dark">Ứng tuyển ›</span>
                </Link>
              ))}
            </div>
          ) : (
            <p className="rounded-xl border border-dashed border-line bg-page p-6 text-center text-muted">
              Thông tin chi tiết các vị trí đang được cập nhật.{" "}
              <Link href="/tuyen-dung" className="link">Xem trang Tuyển dụng</Link>
            </p>
          )}
        </section>
      )}
    </>
  );
}

function Highlight({ href, tag, text, cta }: { href: string; tag: string; text: string; cta: string }) {
  return (
    <Link href={href} className="group flex flex-wrap items-center gap-x-3 gap-y-1 py-3">
      <span className="rounded-full bg-brand px-2.5 py-0.5 text-xs font-bold uppercase tracking-wide text-white">{tag}</span>
      <span className="min-w-0 flex-1 text-sm text-white/90">{text}</span>
      <span className="text-sm font-semibold text-brand-soft group-hover:underline">{cta} ›</span>
    </Link>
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
