import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { PageHero } from "@/components/page-hero";
import { RichText } from "@/components/rich-text";
import { getContent, listJobs, telHref } from "@/lib/site";
import { JobFinder } from "./job-finder";

export const revalidate = 60;
export const metadata: Metadata = { title: "Tuyển dụng", description: "Các vị trí Trường Tiểu học và THCS Việt-Anh đang tuyển dụng." };

export default async function JobsPage() {
  const [c, jobs] = await Promise.all([getContent(), listJobs()]);
  return (
    <>
      <PageHero title="Tuyển dụng" subtitle="Cùng đồng hành với Trường Việt-Anh" />
      <div className="container-x section-y space-y-8">
        {c.recruitment_banner && (
          <p className="rounded-2xl bg-brand-soft p-5 text-lg font-semibold text-navy">{c.recruitment_banner}</p>
        )}
        {jobs.length ? (
          <Suspense fallback={
            <ul className="grid gap-5 md:grid-cols-2">
              {jobs.map((j) => <li key={j.slug} className="rounded-2xl border border-line p-5"><Link href={`/tuyen-dung/${j.slug}`} className="font-semibold text-navy">{j.title}</Link></li>)}
            </ul>
          }>
            <JobFinder jobs={jobs} phone={c.phone} email={c.email} />
          </Suspense>
        ) : (
          <p className="rounded-xl border border-dashed border-line bg-page p-6 text-center text-muted">
            {c.recruitment_banner ? "Thông tin chi tiết các vị trí đang được nhà trường cập nhật." : "Hiện nhà trường chưa có vị trí đang tuyển."}{" "}
            Quý anh chị quan tâm vui lòng liên hệ{" "}
            {c.phone ? <a href={telHref(c.phone)} className="link">{c.phone}</a> : "nhà trường"}
            {c.email && <> hoặc gửi hồ sơ về <a href={`mailto:${c.email}`} className="link">{c.email}</a></>}.
          </p>
        )}
        {c.recruitment_info && (
          <div>
            <h2 className="section-title mb-4">Làm việc tại Trường Việt-Anh</h2>
            <RichText text={c.recruitment_info} heading="h3" />
          </div>
        )}
      </div>
    </>
  );
}
