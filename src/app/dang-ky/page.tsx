import type { Metadata } from "next";
import { createClient } from "@/lib/supabase/server";
import { SchoolLogo } from "@/components/brand";
import { PUBLIC_SITE } from "@/lib/admissions";
import { RegistrationForm } from "./form";

export const metadata: Metadata = {
  title: "Đăng ký tuyển sinh · Trường Tiểu học & THCS Việt Anh",
  description: "Đăng ký tư vấn tuyển sinh Trường Tiểu học & THCS Việt Anh, Hải Phòng.",
};

type Opts = { grades: { id: string; name: string; level: string }[]; programs: { id: string; name: string; description: string | null; tuition_note: string | null }[] };

export default async function RegisterPage({ searchParams }: { searchParams: Promise<{ ref?: string; src?: string }> }) {
  const sp = await searchParams;
  const supabase = await createClient();
  const ref = (sp.ref ?? "").slice(0, 20);
  const [{ data: opts }, refRes] = await Promise.all([
    supabase.rpc("admission_public_options"),
    ref ? supabase.rpc("referrer_name", { p_ref: ref }) : Promise.resolve({ data: null } as any),
  ]);
  const o = (opts ?? { grades: [], programs: [] }) as Opts;
  const referrer = refRes.data as string | null;
  const source = ["facebook", "event", "website"].includes(sp.src ?? "") ? sp.src! : "website";

  return (
    <main className="min-h-screen bg-page px-4 py-8">
      <div className="mx-auto max-w-2xl">
        <div className="mb-6 flex flex-col items-center text-center">
          <SchoolLogo size={80} />
          <h1 className="mt-3 text-2xl font-semibold text-ink">Đăng ký tuyển sinh</h1>
          <p className="mt-1 text-muted">Trường Tiểu học & THCS Việt Anh · Hải Phòng</p>
          {referrer && <p className="mt-3 rounded-full bg-brand-soft px-3 py-1 text-sm text-brand-dark">Giới thiệu bởi thầy/cô {referrer}</p>}
        </div>

        {!!o.programs.length && (
          <section className="mb-5 grid gap-3 sm:grid-cols-2">
            {o.programs.map((p) => (
              <div key={p.id} className="rounded-xl border border-line bg-surface p-4">
                <p className="font-semibold text-ink">{p.name}</p>
                {p.tuition_note && <p className="text-sm text-brand-dark">{p.tuition_note}</p>}
                {p.description && <p className="mt-1 whitespace-pre-wrap text-sm text-muted">{p.description}</p>}
              </div>
            ))}
          </section>
        )}

        <section className="rounded-xl border border-line bg-surface p-5">
          <RegistrationForm grades={o.grades} programs={o.programs} refCode={referrer ? ref : ""} source={source} />
        </section>
        <p className="mt-4 text-center text-sm text-muted">
          Thông tin của quý phụ huynh chỉ dùng để nhà trường liên hệ tư vấn. Xem thêm tại <a className="link" href={PUBLIC_SITE} target="_blank" rel="noreferrer">website nhà trường</a>.
        </p>
      </div>
    </main>
  );
}
