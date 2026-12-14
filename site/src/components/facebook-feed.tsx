/** Khung lướt bài fanpage Facebook: khung chữ nhật đứng, bo góc, dùng Facebook Page Plugin (không cần khoá, bài mới tự hiện). */
export function FacebookFeed({ pageUrl, title }: { pageUrl: string; title?: string }) {
  const src =
    "https://www.facebook.com/plugins/page.php?" +
    new URLSearchParams({
      href: pageUrl,
      tabs: "timeline",
      width: "360",
      height: "600",
      small_header: "true",
      hide_cover: "true",
      show_facepile: "false",
      adapt_container_width: "true",
      lazy: "true",
    }).toString();

  return (
    <aside aria-label="Bài viết mới trên Facebook" className="mx-auto w-full max-w-[400px]">
      <div className="overflow-hidden rounded-[2rem] border-[10px] border-navy bg-white shadow-xl">
        <div className="flex items-center justify-between gap-2 bg-navy px-3 pb-2 text-white">
          <span className="truncate text-sm font-semibold">{title || "Fanpage Trường Việt-Anh"}</span>
          <a href={pageUrl} target="_blank" rel="noreferrer" className="shrink-0 text-xs font-semibold text-brand-soft hover:underline">
            Mở Facebook ›
          </a>
        </div>
        <iframe
          title="Bài viết mới trên fanpage Facebook của trường"
          src={src}
          loading="lazy"
          scrolling="yes"
          allow="encrypted-media"
          className="block h-[560px] w-full border-0 sm:h-[600px]"
        />
      </div>
      <p className="mt-3 text-center text-xs text-muted">
        Không xem được khung?{" "}
        <a href={pageUrl} target="_blank" rel="noreferrer" className="link">Mở fanpage trên Facebook</a>
      </p>
    </aside>
  );
}
