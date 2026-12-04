import type { Metadata } from "next";
import Link from "next/link";
import { PageHero, Pending } from "@/components/page-hero";
import { PostCard } from "@/components/post-card";
import { RichText } from "@/components/rich-text";
import { getContent, listPosts } from "@/lib/site";

export const revalidate = 60;
export const metadata: Metadata = { title: "Giới thiệu" };

const SECTIONS = [
  { key: "intro", title: "Về nhà trường" },
  { key: "mission", title: "Sứ mệnh và tầm nhìn" },
  { key: "facilities", title: "Đội ngũ và cơ sở vật chất" },
  { key: "achievements", title: "Thành tích nhà trường" },
];

export default async function AboutPage() {
  const [c, posts] = await Promise.all([getContent(), listPosts("Giới thiệu", 6)]);
  const filled = SECTIONS.filter((s) => c[s.key]);
  return (
    <>
      <PageHero title="Giới thiệu" subtitle={c.school_name} />
      <div className="container-x grid gap-10 py-10 lg:grid-cols-[220px_1fr]">
        <nav className="hidden lg:block">
          <ul className="sticky top-24 space-y-1 text-sm">
            {SECTIONS.map((s) => <li key={s.key}><a href={`#${s.key}`} className="block rounded-lg px-3 py-2 hover:bg-brand-soft">{s.title}</a></li>)}
          </ul>
        </nav>
        <div className="max-w-3xl space-y-10">
          {SECTIONS.map((s) => (
            <section key={s.key} id={s.key} className="scroll-mt-24">
              <h2 className="section-title">{s.title}</h2>
              {c[s.key] ? <RichText text={c[s.key]} /> : <div className="mt-4"><Pending what={s.title.toLowerCase()} /></div>}
            </section>
          ))}
          {!filled.length && (
            <p className="text-sm text-muted">Trong lúc chờ cập nhật, quý phụ huynh có thể <Link href="/lien-he" className="link">liên hệ trực tiếp với nhà trường</Link>.</p>
          )}
        </div>
      </div>
      {!!posts.length && (
        <section className="container-x pb-6">
          <h2 className="section-title mb-6">Bài viết giới thiệu</h2>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{posts.map((p) => <PostCard key={p.slug} p={p} />)}</div>
        </section>
      )}
    </>
  );
}
