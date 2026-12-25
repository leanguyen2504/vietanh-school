import type { Metadata } from "next";
import Link from "next/link";
import { PageHero } from "@/components/page-hero";
import { PostCard } from "@/components/post-card";
import { CATEGORIES, categoryBySlug, countPosts, listPosts } from "@/lib/site";

export const revalidate = 60;
type Search = { searchParams: Promise<{ muc?: string; trang?: string }> };

export async function generateMetadata({ searchParams }: Search): Promise<Metadata> {
  const cat = categoryBySlug((await searchParams).muc);
  return { title: cat?.name ?? "Tin tức", description: "Hoạt động, thông báo và tin tuyển sinh của Trường Tiểu học và THCS Việt-Anh, Hải Phòng." };
}

const PER_PAGE = 12;

export default async function NewsPage({ searchParams }: Search) {
  const sp = await searchParams;
  const cat = categoryBySlug(sp.muc);
  const page = Math.max(1, Math.min(500, Number(sp.trang) || 1));
  const [posts, total, ...counts] = await Promise.all([
    listPosts(cat?.name ?? null, PER_PAGE, (page - 1) * PER_PAGE),
    countPosts(cat?.name ?? null),
    ...CATEGORIES.map((c) => countPosts(c.name)),
  ]);
  // Ẩn chuyên mục chưa có bài (trừ mục đang xem)
  const cats = CATEGORIES.filter((c, i) => counts[i] > 0 || c.slug === cat?.slug);
  // Lẻ một bài ở hàng cuối thì bài mới nhất chiếm cả hàng đầu, để các hàng dưới đều nhau
  const lead = page === 1 && posts.length > 3 && posts.length % 3 === 1;
  const pages = Math.max(1, Math.ceil(total / PER_PAGE));
  const href = (p: number) => `/tin-tuc?${new URLSearchParams({ ...(cat ? { muc: cat.slug } : {}), ...(p > 1 ? { trang: String(p) } : {}) })}`;

  return (
    <>
      <PageHero title={cat?.name ?? "Tin tức"} subtitle="Hoạt động, thông báo và tin tuyển sinh của nhà trường" />
      <div className="container-x section-y">
        <div className="mb-8 flex flex-wrap gap-2">
          <Chip href="/tin-tuc" active={!cat}>Tất cả</Chip>
          {cats.map((c) => <Chip key={c.slug} href={`/tin-tuc?muc=${c.slug}`} active={cat?.slug === c.slug}>{c.name}</Chip>)}
          <Chip href="/thuc-don" active={false}>Thực đơn bán trú</Chip>
        </div>
        {posts.length ? (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{posts.map((p, i) => <PostCard key={p.slug} p={p} heading="h2" wide={lead && i === 0} />)}</div>
        ) : (
          <p className="rounded-xl border border-dashed border-line bg-page p-6 text-center text-muted">Chưa có bài viết trong mục này. <Link href="/tin-tuc" className="link">Xem tất cả tin tức</Link></p>
        )}
        {pages > 1 && (
          <div className="mt-10 flex items-center justify-center gap-3 text-sm">
            {page > 1 && <Link href={href(page - 1)} className="btn btn-ghost">‹ Trang trước</Link>}
            <span className="text-muted">Trang {page}/{pages}</span>
            {page < pages && <Link href={href(page + 1)} className="btn btn-ghost">Trang sau ›</Link>}
          </div>
        )}
      </div>
    </>
  );
}

function Chip({ href, active, children }: { href: string; active: boolean; children: React.ReactNode }) {
  return (
    <Link href={href} aria-current={active ? "page" : undefined} className={`inline-flex min-h-11 items-center rounded-full border px-4 text-sm sm:min-h-9 ${active ? "border-brand bg-brand text-white" : "border-line text-ink hover:border-brand hover:text-brand-dark"}`}>
      {children}
    </Link>
  );
}
