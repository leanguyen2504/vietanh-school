import { ExternalLink } from "lucide-react";
import Link from "next/link";
import { requireModule } from "@/lib/auth";
import { PORTAL_SITE } from "@/lib/admissions";
import { layers, parentSystem, shareText } from "@/lib/layers";
import { CopyButton } from "@/components/copy-button";
import { Badge, PageHeader } from "@/components/ui";

export const metadata = { title: "Sơ đồ các lớp — Việt Anh Portal" };

/** Sơ đồ các lớp: ai được vào đâu, và link để gửi đúng người. Chỉ Ban giám đốc và quản trị hệ thống. */
export default async function LayersPage() {
  await requireModule("owner");
  const parent = parentSystem();
  const exam = process.env.EXAM_SITE_URL;
  const list = layers(PORTAL_SITE, exam?.startsWith("https://") ? exam : null);
  return (
    <>
      <PageHeader title="Sơ đồ các lớp" description="Từ trên xuống: càng xuống dưới càng nhiều người vào được. Lớp trên quản lý lớp dưới." />
      <div className="mx-auto max-w-4xl">
        <div className="rounded-xl border border-dashed border-line px-5 py-4">
          <p className="font-semibold text-ink">{parent.url ? <a href={parent.url} className="link">{parent.name}</a> : parent.name}</p>
          <p className="text-sm text-muted">{parent.url ? "Web quản lý chung, Việt Anh Portal là một phần của hệ thống này." : "Chưa có web. Khi có, Việt Anh Portal sẽ nối vào đây."}</p>
        </div>
        <ol>
          {list.map((l) => {
            const text = shareText(l);
            return (
              <li key={l.level} className="relative pt-6 before:absolute before:left-8 before:top-0 before:h-6 before:w-px before:bg-line">
                <section className="overflow-hidden rounded-xl border border-line bg-surface">
                  <div className={l.level === 1 ? "bg-earth px-5 py-4 text-white" : "border-b border-line px-5 py-4"}>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                      <h2 className="text-lg font-semibold">Lớp {l.level}. {l.name}</h2>
                      {l.level === 1 ? <span className="text-sm text-white/85">{l.who}</span> : <Badge tone={l.level === 4 ? "success" : "info"}>{l.who}</Badge>}
                    </div>
                    <p className={l.level === 1 ? "mt-1 text-sm text-white/85" : "mt-1 text-sm text-muted"}>{l.can}</p>
                  </div>
                  <div className="flex flex-wrap gap-2 px-5 py-4">
                    {l.links.map((k) => (
                      <Link key={k.name} href={k.href} target={k.external ? "_blank" : undefined} className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-line px-3 text-sm font-medium hover:bg-page">
                        {k.name}{k.external && <ExternalLink className="h-3.5 w-3.5 text-muted" aria-hidden />}
                      </Link>
                    ))}
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line bg-page px-5 py-3 text-sm">
                    <span className="text-muted">{l.share}</span>
                    {text && <CopyButton text={text} label="Chép lời nhắn và link" />}
                  </div>
                </section>
              </li>
            );
          })}
        </ol>
      </div>
    </>
  );
}
