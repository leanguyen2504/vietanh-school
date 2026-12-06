import type { Metadata } from "next";
import Link from "next/link";
import { PageHero } from "@/components/page-hero";
import { PostCard } from "@/components/post-card";
import { RichText } from "@/components/rich-text";
import { admissionOptions, getContent, listPosts, telHref } from "@/lib/site";
import { RegistrationForm } from "./form";

export const revalidate = 60;
export const metadata: Metadata = { title: "Tuyển sinh", description: "Thông tin tuyển sinh và đăng ký tư vấn trực tuyến Trường Tiểu học và THCS Việt-Anh, Hải Phòng." };

export default async function AdmissionsPage() {
  const [c, o, posts] = await Promise.all([getContent(), admissionOptions(), listPosts("Tuyển sinh", 6)]);
  return (
    <>
      <PageHero title="Tuyển sinh" subtitle="Thông tin tuyển sinh và đăng ký tư vấn trực tuyến" />
      <div className="container-x grid gap-10 py-10 lg:grid-cols-[1fr_440px]">
        <div className="space-y-8">
          {c.admissions_banner && (
            <p className="rounded-2xl bg-brand-soft p-5 text-lg font-semibold text-navy">{c.admissions_banner}</p>
          )}
          {c.admissions_info ? <RichText text={c.admissions_info} /> : (
            <p className="text-muted">Thông tin tuyển sinh năm học mới đang được nhà trường cập nhật. Quý phụ huynh vui lòng để lại thông tin hoặc gọi{" "}
              {c.phone ? <a href={telHref(c.phone)} className="link font-semibold">{c.phone}</a> : "cho nhà trường"} để được tư vấn.</p>
          )}
          <Link href="/advanced-track" className="group block rounded-2xl bg-navy p-6 text-white transition hover:shadow-lg">
            <p className="text-xs font-semibold uppercase tracking-wider text-brand">Năm học 2026–2027 · Mới</p>
            <p className="mt-1 text-xl font-bold">Hệ Nâng cao – Cambridge Advanced Track</p>
            <p className="mt-2 text-sm text-white/80">Lộ trình tiếng Anh Cambridge 9 năm (lớp 1–9), chuẩn CEFR, định hướng IELTS từ lớp 6.</p>
            <span className="mt-3 inline-block text-sm font-semibold text-brand group-hover:underline">Xem lộ trình chi tiết ›</span>
          </Link>
          {!!o.programs.length && (
            <div>
              <h2 className="section-title mb-4">Chương trình học</h2>
              <div className="grid gap-4 sm:grid-cols-2">
                {o.programs.map((p) => (
                  <div key={p.id} className="rounded-2xl border border-line p-5">
                    <p className="font-semibold text-navy">{p.name}</p>
                    {p.tuition_note && <p className="mt-1 text-sm font-medium text-brand-dark">{p.tuition_note}</p>}
                    {p.description && <p className="mt-2 whitespace-pre-wrap text-sm text-muted">{p.description}</p>}
                  </div>
                ))}
              </div>
            </div>
          )}
          {!!posts.length && (
            <div>
              <h2 className="section-title mb-4">Tin tuyển sinh</h2>
              <div className="grid gap-5 sm:grid-cols-2">{posts.map((p) => <PostCard key={p.slug} p={p} />)}</div>
            </div>
          )}
        </div>
        <aside id="dang-ky" className="scroll-mt-24">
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
