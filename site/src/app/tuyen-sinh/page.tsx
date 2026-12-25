import type { Metadata } from "next";
import Link from "next/link";
import { PageHero } from "@/components/page-hero";
import { PostCard } from "@/components/post-card";
import { RichText } from "@/components/rich-text";
import { splitSections } from "@/lib/sections";
import { admissionOptions, getContent, listPosts, telHref } from "@/lib/site";
import { RegistrationForm } from "./form";

export const revalidate = 60;
export const metadata: Metadata = { title: "Tuyển sinh", description: "Thông tin tuyển sinh và đăng ký tư vấn trực tuyến Trường Tiểu học và THCS Việt-Anh, Hải Phòng." };

export default async function AdmissionsPage() {
  const [c, o, posts] = await Promise.all([getContent(), admissionOptions(), listPosts("Tuyển sinh", 6)]);
  // Đợt nhập học chính khóa đứng đầu trang, khóa hè và luyện thi gom riêng
  const main = o.programs.filter((p) => /^Nhập học/i.test(p.name));
  const others = o.programs.filter((p) => !main.includes(p));
  const info = splitSections(c.admissions_info);
  return (
    <>
      <PageHero title="Tuyển sinh" subtitle="Thông tin tuyển sinh và đăng ký tư vấn trực tuyến" />
      <div className="container-x section-y grid gap-10 lg:grid-cols-[1fr_440px]">
        <div className="min-w-0 space-y-12">
          <div className="space-y-5">
            {c.admissions_banner && (
              <p className="rounded-2xl bg-brand-soft p-5 text-lg font-semibold text-navy">{c.admissions_banner}</p>
            )}
            <div className="flex flex-wrap gap-3 lg:hidden">
              <a href="#dang-ky" className="btn btn-primary">Đăng ký tư vấn</a>
              {c.phone && <a href={telHref(c.phone)} className="btn btn-ghost">Gọi {c.phone}</a>}
            </div>
            {main.map((p) => (
              <div key={p.id} className="rounded-2xl border border-line border-t-4 border-t-brand-bright p-5 sm:p-6">
                <h2 className="text-xl font-bold text-navy">{p.name}</h2>
                {p.tuition_note && <p className="mt-1 font-medium text-brand-dark">{p.tuition_note}</p>}
                {p.description && <p className="mt-2 whitespace-pre-wrap leading-relaxed text-ink">{p.description}</p>}
              </div>
            ))}
            <Link href="/advanced-track" className="group block rounded-2xl bg-navy p-5 text-white transition hover:shadow-lg sm:p-6">
              <p className="text-xs font-semibold uppercase tracking-wider text-brand-light">Năm học 2026–2027 · Mới</p>
              <p className="mt-1 text-xl font-bold">Hệ Nâng cao – Cambridge Advanced Track</p>
              <p className="mt-2 text-white/90 sm:text-sm">Lộ trình tiếng Anh Cambridge 9 năm (lớp 1–9), chuẩn CEFR, định hướng IELTS từ lớp 6.</p>
              <span className="mt-3 inline-block text-sm font-semibold text-brand-light group-hover:underline">Xem lộ trình chi tiết ›</span>
            </Link>
          </div>
          {!!others.length && (
            <section id="chuong-trinh" className="scroll-mt-28">
              <h2 className="section-title mb-6">Khóa hè và luyện thi</h2>
              <div className="grid gap-5 sm:grid-cols-2">
                {others.map((p) => (
                  <div key={p.id} className="rounded-2xl border border-line p-5">
                    <h3 className="font-semibold text-navy">{p.name}</h3>
                    {p.tuition_note && <p className="mt-1 text-sm font-medium text-brand-dark">{p.tuition_note}</p>}
                    {p.description && <p className="mt-2 whitespace-pre-wrap leading-relaxed text-muted sm:text-sm">{p.description}</p>}
                  </div>
                ))}
              </div>
            </section>
          )}
          <section>
            <h2 className="section-title mb-6">Chương trình và lộ trình học</h2>
            {info.intro && <RichText text={info.intro} heading="h3" />}
            {!!info.sections.length && (
              <div className="divide-y divide-line rounded-2xl border border-line">
                {info.sections.map((s, i) => (
                  <details key={s.title} className="group px-5" open={i === 0}>
                    <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 py-3 font-semibold text-navy [&::-webkit-details-marker]:hidden">
                      <h3>{s.title}</h3>
                      <span aria-hidden className="text-xl text-brand transition group-open:rotate-45">+</span>
                    </summary>
                    <div className="pb-3"><RichText text={s.body} heading="h3" /></div>
                  </details>
                ))}
              </div>
            )}
            <p className="mt-5 rounded-2xl bg-page p-5 text-ink">
              <strong className="text-navy">Học phí:</strong> quý phụ huynh vui lòng <a href="#dang-ky" className="link font-semibold">để lại thông tin</a>
              {c.phone && <> hoặc gọi <a href={telHref(c.phone)} className="link font-semibold">{c.phone}</a></>} để được tư vấn.
            </p>
          </section>
          {!!posts.length && (
            <section>
              <h2 className="section-title mb-6">Tin tuyển sinh</h2>
              <div className="grid gap-5 sm:grid-cols-2">{posts.map((p) => <PostCard key={p.slug} p={p} />)}</div>
            </section>
          )}
        </div>
        <aside id="dang-ky" className="scroll-mt-24 lg:scroll-mt-28">
          <div className="rounded-2xl border border-line bg-white p-5 shadow-sm lg:sticky lg:top-24">
            <h2 className="text-xl font-bold text-navy">Đăng ký tư vấn</h2>
            <p className="mb-4 mt-1 text-sm text-muted">Nhà trường sẽ gọi lại cho quý phụ huynh.</p>
            <RegistrationForm grades={o.grades} programs={o.programs} />
          </div>
        </aside>
      </div>
    </>
  );
}
