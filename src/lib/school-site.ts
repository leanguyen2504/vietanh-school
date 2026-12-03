import "server-only";
import { SCHOOL_SITE } from "@/lib/admissions";

/** Các chuyên mục trên website trường (Cổng thông tin của Sở GD&ĐT Hải Phòng) */
export const SITE_CATEGORIES = [
  { key: "tin-tuc", label: "Tin tức - Sự kiện", path: "/tin-tuc-su-kien/c/2833" },
  { key: "tuyen-sinh", label: "Tuyển sinh", path: "/tuyen-sinh/c/2831" },
  { key: "thong-bao", label: "Thông báo", path: "/thong-bao/c/2836" },
  { key: "chuyen-mon", label: "Công tác chuyên môn", path: "/cong-tac-chuyen-mon/c/20796" },
];

export type SitePost = { title: string; url: string; date: string | null };

function decode(s: string) {
  return s
    .replace(/<[^>]+>/g, "")
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&nbsp;/g, " ")
    .normalize("NFKC")
    .replace(/\s+/g, " ")
    .trim();
}

/** Đọc danh sách bài mới nhất của một chuyên mục. Website không có API nên đọc từ trang HTML; lỗi thì trả mảng rỗng. */
export async function latestPosts(path: string, limit = 6): Promise<{ posts: SitePost[]; ok: boolean }> {
  try {
    const res = await fetch(SCHOOL_SITE + path, { next: { revalidate: 3600 }, signal: AbortSignal.timeout(8000), headers: { "User-Agent": "Mozilla/5.0 (VietAnh internal portal)" } });
    if (!res.ok) return { posts: [], ok: false };
    const html = await res.text();
    const posts: SitePost[] = [];
    const seen = new Set<string>();
    for (const m of html.matchAll(/<article[^>]*class="(?:qi-cm-nb|qi-tlq-the)[^"]*"[\s\S]*?<\/article>/g)) {
      const block = m[0];
      const a = block.match(/<h[23][^>]*>\s*<a[^>]+href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/);
      if (!a) continue;
      const url = a[1].startsWith("http") ? a[1] : SCHOOL_SITE + a[1];
      if (seen.has(url)) continue;
      seen.add(url);
      const date = block.match(/<time[^>]+datetime="([^"]+)"/)?.[1] ?? null;
      posts.push({ title: decode(a[2]).slice(0, 200), url, date });
      if (posts.length >= limit) break;
    }
    posts.sort((a, b) => (b.date ?? "").localeCompare(a.date ?? ""));
    return { posts, ok: true };
  } catch {
    return { posts: [], ok: false };
  }
}
