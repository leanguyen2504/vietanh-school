import type { MetadataRoute } from "next";
import { listJobs, listPosts, siteUrl } from "@/lib/site";

export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = siteUrl();
  const [posts, jobs] = await Promise.all([listPosts(null, 50), listJobs()]);
  return [
    ...["", "/gioi-thieu", "/tin-tuc", "/advanced-track", "/tuyen-sinh", "/thuc-don", "/tuyen-dung", "/lien-he", "/huong-dan"].map((p) => ({ url: base + p })),
    ...posts.map((p) => ({ url: `${base}/tin-tuc/${p.slug}`, lastModified: p.published_at })),
    ...jobs.map((j) => ({ url: `${base}/tuyen-dung/${j.slug}`, lastModified: j.published_at })),
  ];
}
