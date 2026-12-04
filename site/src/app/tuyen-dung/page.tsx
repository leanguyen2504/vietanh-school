import type { Metadata } from "next";
import Link from "next/link";
import { PageHero } from "@/components/page-hero";
import { RichText } from "@/components/rich-text";
import { fmtDay, getContent, listJobs, telHref } from "@/lib/site";

export const revalidate = 60;
export const metadata: Metadata = { title: "Tuyển dụng", description: "Các vị trí Trường Tiểu học và THCS Việt-Anh đang tuyển dụng." };

export default async function JobsPage() {
  const [c, jobs] = await Promise.all([getContent(), listJobs()]);
  return (
    <>
      <PageHero title="Tuyển dụng" subtitle="Cùng đồng hành với Trường Việt-Anh" />
      <div className="container-x space-y-8 py-10">
        {c.recruitment_banner && (
          <p className="rounded-2xl bg-brand-soft p-5 text-lg font-semibold text-navy">{c.recruitment_banner}</p>
        )}
        {jobs.length ? (
          <div className="grid gap-4 md:grid-cols-2">
            {jobs.map((j) => (
              <Link key={j.slug} href={`/tuyen-dung/${j.slug}`} className="group rounded-2xl border border-line p-5 transition hover:border-brand hover:shadow-md">
                <p className="text-xs font-semibold uppercase tracking-wide text-brand-dark">{j.category}</p>
                <h2 className="mt-1 text-lg font-semibold text-navy group-hover:text-brand-dark">{j.title}</h2>
                <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1 text-sm text-muted">
                  {j.quantity && <><dt>Số lượng</dt><dd className="text-ink">{j.quantity}</dd></>}
                  {j.employment_type && <><dt>Hình thức</dt><dd className="text-ink">{j.employment_type}</dd></>}
                  {j.salary && <><dt>Mức lương</dt><dd className="text-ink">{j.salary}</dd></>}
                  {j.deadline && <><dt>Hạn nộp hồ sơ</dt><dd className="text-ink">{fmtDay(j.deadline)}</dd></>}
                </dl>
                <span className="mt-4 inline-block text-sm font-semibold text-brand-dark">Xem chi tiết và ứng tuyển ›</span>
              </Link>
            ))}
          </div>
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
            <RichText text={c.recruitment_info} />
          </div>
        )}
      </div>
    </>
  );
}
