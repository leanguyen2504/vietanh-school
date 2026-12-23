import Link from "next/link";
import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { getCtx } from "@/lib/auth";
import { PrintButton } from "@/components/nav";
import { fmtDateTime } from "@/lib/format";
import { fmtCode } from "@/lib/labels";

export default async function TicketsPrintPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase, canManage } = await getCtx();
  if (!canManage) redirect(`/ky-thi/${id}`);
  const [{ data: s }, { data: tickets }] = await Promise.all([
    supabase.from("exam_sessions").select("title, opens_at, exams(subject, duration_min)").eq("id", id).maybeSingle(),
    supabase.from("exam_tickets").select("id, code, candidate_name, classes(name)").eq("session_id", id).order("candidate_name"),
  ]);
  if (!s) notFound();
  const e = s.exams as any;
  const host = (await headers()).get("host") ?? "";
  return (
    <>
      <div className="mb-4 flex items-center gap-3 print:hidden"><PrintButton /><Link className="link text-sm" href={`/ky-thi/${id}`}>Quay lại kỳ thi</Link></div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 print:grid-cols-2">
        {(tickets ?? []).map((t: any) => (
          <section key={t.id} className="break-inside-avoid rounded-lg border border-dashed border-muted bg-white p-4">
            <p className="text-xs text-muted">Trường TH & THCS Việt-Anh · Phiếu dự thi</p>
            <p className="mt-1 font-semibold">{s.title}</p>
            <p className="text-sm">{t.candidate_name}{t.classes?.name ? ` · Lớp ${t.classes.name}` : ""}</p>
            <p className="my-2 font-mono text-2xl font-semibold tracking-wider">{fmtCode(t.code)}</p>
            <p className="text-xs text-muted">{fmtDateTime(s.opens_at)}{e?.duration_min ? ` · ${e.duration_min} phút` : ""}. Mở <strong className="text-ink">{host}/thi</strong> rồi nhập mã này. Không đưa mã cho người khác.</p>
          </section>
        ))}
      </div>
    </>
  );
}
