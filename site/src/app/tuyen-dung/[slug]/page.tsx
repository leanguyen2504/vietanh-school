import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { RichText } from "@/components/rich-text";
import { fmtDay, getContent, getJob, LOGO_URL } from "@/lib/site";
import { ApplicationForm } from "./form";

export const revalidate = 60;

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const j = await getJob((await params).slug);
  if (!j) return { title: "Không tìm thấy tin tuyển dụng" };
  const title = `Tuyển dụng: ${j.title}`;
  const description = [j.employment_type, j.school_level, j.salary && `Lương: ${j.salary.toLowerCase()}`, j.deadline && `Hạn nộp ${fmtDay(j.deadline)}`, j.work_location].filter(Boolean).join(" · ");
  const c = await getContent();
  return { title, description, openGraph: { title, description, siteName: c.school_name, locale: "vi_VN", type: "website", images: [c.hero_image || LOGO_URL] } };
}

export default async function JobPage({ params }: { params: Promise<{ slug: string }> }) {
  const j = await getJob((await params).slug);
  if (!j) notFound();
  const facts = [
    ["Năm học", j.academic_year],
    ["Vị trí", j.category],
    ["Môn dạy", j.subject],
    ["Cấp học", j.school_level],
    ["Làm việc", j.work_mode],
    ["Số lượng", j.quantity ? String(j.quantity) : null],
    ["Hình thức", j.employment_type],
    ["Mức lương", j.salary],
    ["Nơi làm việc", j.work_location],
    ["Hạn nộp hồ sơ", j.deadline ? fmtDay(j.deadline) : null],
  ].filter(([, v]) => v) as [string, string][];
  const sections = [
    ["Mô tả công việc", j.description],
    ["Yêu cầu", j.requirements],
    ["Quyền lợi", j.benefits],
    ["Cách nộp hồ sơ", j.how_to_apply],
  ].filter(([, v]) => v) as [string, string][];

  return (
    <div className="container-x section-y grid gap-10 lg:grid-cols-[1fr_420px]">
      <article>
        <nav className="text-sm text-muted"><Link href="/tuyen-dung" className="hover:text-brand-dark">Tuyển dụng</Link></nav>
        <h1 className="mt-3 text-3xl font-bold leading-tight text-navy sm:text-4xl">{j.title}</h1>
        {!j.is_open && <p className="mt-3 inline-block rounded-full bg-page px-3 py-1 text-sm text-muted">Đã hết hạn nhận hồ sơ</p>}
        {j.is_open && <a href="#ung-tuyen" className="btn btn-primary mt-5 lg:hidden">Ứng tuyển ngay</a>}
        <dl className="mt-6 grid gap-3 rounded-2xl bg-brand-soft p-5 sm:grid-cols-2">
          {facts.map(([k, v]) => <div key={k}><dt className="text-xs font-semibold uppercase text-muted">{k}</dt><dd className="font-medium text-ink">{v}</dd></div>)}
        </dl>
        {sections.map(([h, t]) => (
          <section key={h} className="mt-8">
            <h2 className="text-xl font-bold text-navy">{h}</h2>
            <RichText text={t} heading="h3" />
          </section>
        ))}
      </article>
      <aside id="ung-tuyen" className="scroll-mt-24 lg:scroll-mt-28">
        <div className="rounded-2xl border border-line bg-white p-5 shadow-sm lg:sticky lg:top-24">
          {j.is_open ? (
            <>
              <h2 className="text-xl font-bold text-navy">Ứng tuyển vị trí này</h2>
              <p className="mb-4 mt-1 text-sm text-muted">Nhà trường sẽ liên hệ ứng viên phù hợp.</p>
              <ApplicationForm slug={j.slug} />
            </>
          ) : (
            <p className="text-muted">Vị trí này đã ngừng nhận hồ sơ. <Link href="/tuyen-dung" className="link">Xem các vị trí khác</Link>.</p>
          )}
        </div>
      </aside>
    </div>
  );
}
