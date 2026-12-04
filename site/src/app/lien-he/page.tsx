import type { Metadata } from "next";
import { PageHero } from "@/components/page-hero";
import { getContent, telHref } from "@/lib/site";

export const revalidate = 60;
export const metadata: Metadata = { title: "Liên hệ" };

export default async function ContactPage() {
  const c = await getContent();
  const map = `https://maps.google.com/maps?q=${encodeURIComponent(c.address)}&z=16&output=embed`;
  return (
    <>
      <PageHero title="Liên hệ" subtitle={c.school_name} />
      <div className="container-x grid gap-8 py-10 lg:grid-cols-[380px_1fr]">
        <div className="space-y-5">
          <Item label="Địa chỉ">{c.address} · <a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(c.address)}`} target="_blank" rel="noreferrer" className="link">Chỉ đường</a></Item>
          {c.phone && <Item label="Điện thoại / Hotline"><a href={telHref(c.phone)} className="link text-lg font-semibold">{c.phone}</a></Item>}
          {c.email && <Item label="Email"><a href={`mailto:${c.email}`} className="link">{c.email}</a></Item>}
          {c.office_hours && <Item label="Giờ làm việc"><span className="whitespace-pre-wrap">{c.office_hours}</span></Item>}
          {c.facebook && <Item label="Fanpage"><a href={c.facebook} target="_blank" rel="noreferrer" className="link">Facebook của trường</a></Item>}
        </div>
        <iframe src={map} title="Bản đồ đường đến trường" className="h-[420px] w-full rounded-2xl border border-line" loading="lazy" referrerPolicy="no-referrer-when-downgrade" />
      </div>
    </>
  );
}

function Item({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="rounded-2xl border border-line p-4">
      <p className="text-xs font-semibold uppercase tracking-wide text-muted">{label}</p>
      <div className="mt-1 text-ink">{children}</div>
    </div>
  );
}
