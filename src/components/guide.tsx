"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { searchGuide, type GuideTopic } from "@/lib/guide";

export function GuideIcon({ className = "h-5 w-5" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden className={className}>
      <circle cx="10.5" cy="10.5" r="7.5" /><path d="m21 21-5.2-5.2M8.4 8.6a2.2 2.2 0 0 1 4.2.8c0 1.4-2.1 1.7-2.1 3M10.5 14.6h.01" />
    </svg>
  );
}

/** Nút trên thanh đầu trang: mở phần hướng dẫn của trang đang xem. */
export function GuideLink() {
  const page = usePathname().split("/")[1];
  return (
    <Link href={page && page !== "huong-dan" ? `/huong-dan#${page}` : "/huong-dan"} title="Hướng dẫn sử dụng" aria-label="Hướng dẫn sử dụng" className="flex items-center gap-1.5 rounded-lg bg-info/10 p-2 text-sm font-medium text-info hover:bg-info/20">
      <GuideIcon /><span className="hidden xl:inline">Hướng dẫn</span>
    </Link>
  );
}

/** `**chữ**` thành chữ đậm. */
const rich = (s: string) => s.split("**").map((p, i) => (i % 2 ? <strong key={i} className="font-semibold text-ink">{p}</strong> : p));

export function Guide({ topics, groups }: { topics: GuideTopic[]; groups: [string, string][] }) {
  const [q, setQ] = useState("");
  const [open, setOpen] = useState<string | null>(null);
  // Mở từ nút Hướng dẫn của một trang (/huong-dan#ten-trang): mở sẵn đúng mục.
  useEffect(() => {
    const go = () => {
      const id = decodeURIComponent(window.location.hash.slice(1));
      if (!topics.some((t) => t.id === id)) return;
      setQ(""); setOpen(id);
      requestAnimationFrame(() => document.getElementById(id)?.scrollIntoView({ block: "start" }));
    };
    go();
    window.addEventListener("hashchange", go);
    return () => window.removeEventListener("hashchange", go);
  }, [topics]);
  const found = searchGuide(topics, q);
  return (
    <div className="mx-auto max-w-5xl">
      <section className="rounded-2xl bg-navy p-5 text-white sm:p-7">
        <div className="flex items-center gap-3">
          <GuideIcon className="h-8 w-8 shrink-0" />
          <h1 className="text-2xl font-semibold tracking-tight">Hướng dẫn sử dụng</h1>
        </div>
        <p className="mt-2 text-sm text-white">Gõ việc bạn muốn làm, hoặc bấm vào một mục bên dưới để xem từng bước.</p>
        <label className="mt-4 block">
          <span className="sr-only">Bạn muốn làm gì?</span>
          <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Bạn muốn làm gì? Ví dụ: điểm danh" className="input h-11" />
        </label>
        <p className="sr-only" role="status">{q.trim() ? `Có ${found.length} mục phù hợp` : ""}</p>
      </section>
      {!found.length && <p className="mt-5 rounded-xl border border-line bg-surface p-5 text-sm text-muted">Không thấy mục nào phù hợp. Hãy thử từ ngắn hơn, ví dụ “lịch”, “điểm danh”, “mật khẩu”.</p>}
      {groups.map(([key, title]) => {
        const items = found.filter((t) => t.group === key);
        if (!items.length) return null;
        return (
          <section key={key} className="mt-6">
            <h2 className="mb-2 text-base font-semibold text-ink">{title}</h2>
            <div className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-surface">
              {items.map((t) => {
                const shown = open === t.id;
                return (
                  <article key={t.id} id={t.id} className="scroll-mt-20">
                    <h3>
                      <button type="button" aria-expanded={shown} aria-controls={`${t.id}-nd`} onClick={() => setOpen(shown ? null : t.id)} className="flex min-h-14 w-full items-center gap-3 px-4 py-3 text-left hover:bg-page">
                        <span className="min-w-0 flex-1">
                          <span className="block font-medium text-ink">{t.title}</span>
                          <span className="block text-sm font-normal text-muted">{t.intro}</span>
                        </span>
                        <span aria-hidden className="text-lg text-brand-dark">{shown ? "−" : "+"}</span>
                      </button>
                    </h3>
                    {shown && (
                      <div id={`${t.id}-nd`} className="px-4 pb-5 text-sm leading-relaxed text-ink">
                        <ol className="list-decimal space-y-2 pl-5 marker:font-semibold marker:text-brand-dark">{t.steps.map((s) => <li key={s}>{rich(s)}</li>)}</ol>
                        {!!t.tips?.length && (
                          <div className="mt-3 rounded-lg bg-brand-soft px-3 py-2">
                            <p className="font-semibold text-ink">Lưu ý</p>
                            <ul className="mt-1 list-disc space-y-1 pl-5">{t.tips.map((s) => <li key={s}>{rich(s)}</li>)}</ul>
                          </div>
                        )}
                        {t.href && <Link href={t.href} className="mt-4 inline-flex min-h-11 items-center rounded-lg bg-brand-dark px-4 text-sm font-medium text-white hover:opacity-90">Mở trang này</Link>}
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          </section>
        );
      })}
    </div>
  );
}
