import type { MetadataRoute } from "next";
import { listPosts, siteUrl } from "@/lib/site";

export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = siteUrl();
  const posts = await listPosts(null, 50);
  return [
    ...["", "/gioi-thieu", "/tin-tuc", "/tuyen-sinh", "/lien-he"].map((p) => ({ url: base + p })),
    ...posts.map((p) => ({ url: `${base}/tin-tuc/${p.slug}`, lastModified: p.published_at })),
  ];
}
