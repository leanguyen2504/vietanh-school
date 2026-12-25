import type { Metadata } from "next";
import Link from "next/link";
import { PageHero } from "@/components/page-hero";
import { getContent, telHref } from "@/lib/site";

export const revalidate = 60;
export async function generateMetadata(): Promise<Metadata> {
  const c = await getContent();
  return { title: "Liên hệ", description: [c.address, c.phone && `Hotline ${c.phone}`, c.email].filter(Boolean).join(" · ") };
}

export default async function ContactPage() {
  const c = await getContent();
  const map = `https://maps.google.com/maps?q=${encodeURIComponent(c.address)}&z=16&output=embed`;
  return (
    <>
      <PageHero title="Liên hệ" subtitle={c.school_name} />
      <div className="container-x grid section-y gap-8 lg:grid-cols-[380px_1fr]">
        <div className="space-y-5">
          <Item label="Địa chỉ"><span className="block">{c.address}</span><a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(c.address)}`} target="_blank" rel="noreferrer" className="link inline-block py-2.5">Chỉ đường</a></Item>
          {c.phone && <Item label="Điện thoại / Hotline"><a href={telHref(c.phone)} className="link inline-block py-2 text-lg font-semibold">{c.phone}</a></Item>}
          {c.email && <Item label="Email"><a href={`mailto:${c.email}`} className="link inline-block py-2.5">{c.email}</a></Item>}
          {c.office_hours && <Item label="Giờ làm việc"><span className="whitespace-pre-wrap">{c.office_hours}</span></Item>}
          {c.facebook && <Item label="Fanpage"><a href={c.facebook} target="_blank" rel="noreferrer" className="link inline-block py-2.5">Facebook của trường</a></Item>}
          <div className="rounded-2xl bg-brand-soft p-5">
            <p className="font-semibold text-navy">Quý phụ huynh cần tư vấn tuyển sinh?</p>
            <p className="mt-1 text-sm text-muted">Để lại thông tin, nhà trường sẽ gọi lại.</p>
            <Link href="/tuyen-sinh#dang-ky" className="btn btn-primary mt-4">Đăng ký tư vấn</Link>
          </div>
        </div>
        <iframe src={map} title="Bản đồ đường đến trường" className="h-[420px] lg:h-full w-full rounded-2xl border border-line" loading="lazy" referrerPolicy="no-referrer-when-downgrade" />
      </div>
    </>
  );
}

function Item({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="rounded-2xl border border-line p-5">
      <p className="text-xs font-semibold uppercase tracking-wide text-muted">{label}</p>
      <div className="mt-1 text-ink">{children}</div>
    </div>
  );
}
