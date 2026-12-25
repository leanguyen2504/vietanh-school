import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PostCard } from "@/components/post-card";
import { RichText, contentImages } from "@/components/rich-text";
import { categorySlug, fmtDate, getPost, listPosts } from "@/lib/site";

export const revalidate = 60;

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const p = await getPost((await params).slug);
  if (!p) return { title: "Không tìm thấy bài viết" };
  return {
    title: p.title,
    description: p.summary ?? undefined,
    openGraph: { type: "article", title: p.title, description: p.summary ?? undefined, images: p.cover_url ? [p.cover_url] : undefined, publishedTime: p.published_at },
  };
}

export default async function PostPage({ params }: { params: Promise<{ slug: string }> }) {
  const p = await getPost((await params).slug);
  if (!p) notFound();
  const [same, latest] = await Promise.all([listPosts(p.category, 4), listPosts(null, 7)]);
  // Đủ 3 bài: ưu tiên cùng chuyên mục, thiếu thì lấy bài mới ở mục khác
  const related = [...same, ...latest].filter((x, i, a) => x.slug !== p.slug && a.findIndex((y) => y.slug === x.slug) === i).slice(0, 3);
  const cs = categorySlug(p.category);

  return (
    <article className="container-x section-y">
      <div className="mx-auto max-w-3xl">
        <nav className="text-sm text-muted">
          <Link href="/tin-tuc" className="hover:text-brand-dark">Tin tức</Link>
          {cs && <> › <Link href={`/tin-tuc?muc=${cs}`} className="hover:text-brand-dark">{p.category}</Link></>}
        </nav>
        <h1 className="mt-3 text-3xl font-bold leading-tight text-navy sm:text-4xl">{p.title}</h1>
        <p className="mt-3 text-sm text-muted">Đăng ngày {fmtDate(p.published_at)}</p>
        {p.summary && <p className="mt-5 text-lg font-medium text-ink/90">{p.summary}</p>}
        {p.cover_url && !contentImages(p.content).includes(p.cover_url) && <img src={p.cover_url} alt="" className="mt-6 w-full rounded-2xl" />}
        {p.content && <div className="mt-4 text-[17px]"><RichText text={p.content} /></div>}
        <div className="mt-10 rounded-2xl bg-brand-soft p-5 text-sm">
          Quý phụ huynh cần tư vấn tuyển sinh? <Link href="/tuyen-sinh#dang-ky" className="link font-semibold">Đăng ký tại đây</Link>
        </div>
      </div>
      {!!related.length && (
        <section className="mx-auto mt-14 max-w-6xl">
          <h2 className="section-title mb-6">Bài viết khác</h2>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{related.map((x) => <PostCard key={x.slug} p={x} />)}</div>
        </section>
      )}
    </article>
  );
}
