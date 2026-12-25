import type { Metadata } from "next";
import Link from "next/link";
import { PageHero, Pending } from "@/components/page-hero";
import { PostCard } from "@/components/post-card";
import { RichText } from "@/components/rich-text";
import { RoomCard } from "@/components/room-card";
import { splitRooms } from "@/lib/sections";
import { getContent, listPosts } from "@/lib/site";

export const revalidate = 60;
export const metadata: Metadata = { title: "Giới thiệu", description: "Về Trường Tiểu học và THCS Việt-Anh, Hải Phòng: sứ mệnh, đội ngũ, cơ sở vật chất và thành tích." };

const SECTIONS = [
  { key: "intro", title: "Về nhà trường" },
  { key: "achievements", title: "Thành tích nhà trường" },
  { key: "mission", title: "Sứ mệnh và tầm nhìn" },
  { key: "facilities", title: "Đội ngũ và cơ sở vật chất" },
];

export default async function AboutPage() {
  const [c, posts] = await Promise.all([getContent(), listPosts("Giới thiệu", 6)]);
  const f = splitRooms(c.facilities);
  const filled = SECTIONS.filter((s) => c[s.key]);
  return (
    <>
      <PageHero title="Giới thiệu" subtitle={c.school_name} />
      <div className="container-x grid gap-8 py-8 lg:grid-cols-[220px_1fr] lg:gap-10 lg:py-16">
        <nav aria-label="Mục trong trang">
          <ul className="flex flex-wrap gap-2 text-sm lg:sticky lg:top-28 lg:block lg:space-y-1">
            {SECTIONS.map((s) => <li key={s.key}><a href={`#${s.key}`} className="flex min-h-11 items-center rounded-full border border-line px-4 hover:bg-brand-soft lg:rounded-lg lg:border-0 lg:px-3">{s.title}</a></li>)}
          </ul>
        </nav>
        <div className="min-w-0 space-y-12">
          {SECTIONS.map((s) => (
            <section key={s.key} id={s.key} className={`scroll-mt-28 text-[17px] ${s.key === "facilities" ? "" : "max-w-3xl"}`}>
              <h2 className="section-title">{s.title}</h2>
              {s.key === "facilities" && f.rooms.length ? (
                <>
                  {f.intro && <RichText text={f.intro} heading="h3" />}
                  <div className="mt-6 grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-3">{f.rooms.map((r) => <RoomCard key={r.title} room={r} />)}</div>
                  {f.rest && <RichText text={f.rest} heading="h3" />}
                </>
              ) : c[s.key] ? <RichText text={c[s.key]} heading="h3" /> : <div className="mt-4"><Pending what={s.title.toLowerCase()} /></div>}
            </section>
          ))}
          {!filled.length && (
            <p className="text-sm text-muted">Trong lúc chờ cập nhật, quý phụ huynh có thể <Link href="/lien-he" className="link">liên hệ trực tiếp với nhà trường</Link>.</p>
          )}
        </div>
      </div>
      {!!posts.length && (
        <section className="container-x pb-12 lg:pb-16">
          <h2 className="section-title mb-6">Bài viết giới thiệu</h2>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{posts.map((p) => <PostCard key={p.slug} p={p} />)}</div>
        </section>
      )}
    </>
  );
}
