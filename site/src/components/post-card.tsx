import Link from "next/link";
import { responsive } from "@/lib/image";
import { fmtDate, LOGO_URL, type PostSummary } from "@/lib/site";

/** Khung ảnh 4:3 và giữ phần trên của ảnh, vì ảnh bìa thường là áp phích dọc có tiêu đề ở trên cùng.
 *  `wide`: thẻ nổi bật chiếm cả hàng, ảnh bên trái, chữ bên phải. */
export function PostCard({ p, wide = false, heading: H = "h3" }: { p: PostSummary; wide?: boolean; heading?: "h2" | "h3" }) {
  return (
    <Link href={`/tin-tuc/${p.slug}`} className={`group flex flex-col overflow-hidden rounded-2xl border border-line bg-white transition hover:-translate-y-0.5 hover:shadow-md ${wide ? "sm:col-span-full sm:flex-row" : ""}`}>
      <div className={`aspect-[4/3] shrink-0 overflow-hidden bg-brand-soft ${wide ? "sm:w-1/2" : ""}`}>
        {p.cover_url
          ? <img {...responsive(p.cover_url)} sizes={wide ? "(min-width: 640px) 50vw, 100vw" : "(min-width: 1024px) 360px, (min-width: 640px) 50vw, 100vw"} alt="" loading="lazy" className="h-full w-full object-cover object-top transition group-hover:scale-105" />
          : <div className="flex h-full items-center justify-center"><img src={LOGO_URL} alt="" className="h-16 w-16 rounded-full opacity-80" /></div>}
      </div>
      <div className={`flex flex-1 flex-col p-5 ${wide ? "sm:justify-center sm:p-8" : ""}`}>
        <p className="text-xs font-medium text-brand-dark">{p.category} · {fmtDate(p.published_at)}</p>
        <H className={`mt-1.5 font-semibold text-ink group-hover:text-brand-dark ${wide ? "text-lg sm:text-2xl sm:leading-tight" : "line-clamp-2"}`}>{p.title}</H>
        {p.summary && <p className={`mt-2 line-clamp-3 leading-relaxed text-muted sm:text-sm ${wide ? "sm:line-clamp-5 sm:text-base" : ""}`}>{p.summary}</p>}
      </div>
    </Link>
  );
}
