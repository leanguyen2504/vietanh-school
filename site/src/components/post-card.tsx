import Link from "next/link";
import { fmtDate, LOGO_URL, type PostSummary } from "@/lib/site";

export function PostCard({ p }: { p: PostSummary }) {
  return (
    <Link href={`/tin-tuc/${p.slug}`} className="group flex flex-col overflow-hidden rounded-2xl border border-line bg-white transition hover:-translate-y-0.5 hover:shadow-md">
      <div className="aspect-[16/9] overflow-hidden bg-brand-soft">
        {p.cover_url
          ? <img src={p.cover_url} alt="" loading="lazy" className="h-full w-full object-cover transition group-hover:scale-105" />
          : <div className="flex h-full items-center justify-center"><img src={LOGO_URL} alt="" className="h-16 w-16 rounded-full opacity-80" /></div>}
      </div>
      <div className="flex flex-1 flex-col p-4">
        <p className="text-xs font-medium text-brand-dark">{p.category} · {fmtDate(p.published_at)}</p>
        <h3 className="mt-1.5 line-clamp-2 font-semibold text-ink group-hover:text-brand-dark">{p.title}</h3>
        {p.summary && <p className="mt-2 line-clamp-3 text-sm text-muted">{p.summary}</p>}
      </div>
    </Link>
  );
}
