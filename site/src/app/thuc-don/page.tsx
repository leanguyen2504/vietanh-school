import type { Metadata } from "next";
import Link from "next/link";
import { PageHero } from "@/components/page-hero";
import { fmtDay, getMenu } from "@/lib/site";

export const revalidate = 60;
export const metadata: Metadata = {
  title: "Thực đơn bán trú",
  description: "Thực đơn bán trú hằng tuần của Trường Tiểu học và THCS Việt-Anh, có hình ảnh từng món.",
};

const DAYS = [
  { key: "mon", label: "Thứ Hai" }, { key: "tue", label: "Thứ Ba" }, { key: "wed", label: "Thứ Tư" },
  { key: "thu", label: "Thứ Năm" }, { key: "fri", label: "Thứ Sáu" }, { key: "sat", label: "Thứ Bảy" },
];
const SLOTS = [{ key: "sang", label: "Bữa sáng" }, { key: "trua", label: "Bữa trưa" }, { key: "chieu", label: "Bữa phụ chiều" }];

const addDays = (iso: string, n: number) => {
  const d = new Date(iso + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};

/** Tách thực đơn soạn dạng chữ thành từng món: mỗi dòng, hoặc các món nối bằng dấu "-", "–", "•", ";" */
export function splitDishText(text?: string | null): string[] {
  return (text ?? "")
    .split(/\r?\n|\s*[-–•;]\s*/)
    .map((s) => s.replace(/\s+/g, " ").trim())
    .filter(Boolean)
    .map((s) => s.charAt(0).toUpperCase() + s.slice(1));
}

export default async function MenuPage({ searchParams }: { searchParams: Promise<{ tuan?: string }> }) {
  const sp = await searchParams;
  const menu = await getMenu(sp.tuan);
  const week = menu?.week_start;
  const days = DAYS.filter((d) => d.key !== "sat" || menu?.meals.some((m) => m.day === "sat" && m.dishes.length) || menu?.items?.sat);
  const hasMeals = !!menu?.meals.some((m) => m.dishes.length);

  return (
    <>
      <PageHero title="Thực đơn bán trú" subtitle="Bữa ăn đủ chất, đa dạng mỗi ngày cho học sinh Việt-Anh" />
      <div className="container-x space-y-6 py-10">
        {!menu || !week ? (
          <p className="rounded-xl border border-dashed border-line bg-page p-6 text-center text-muted">Thực đơn tuần đang được nhà trường cập nhật.</p>
        ) : (
          <>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="section-title">Tuần {fmtDay(week)} – {fmtDay(addDays(week, 5))}</h2>
              {menu.weeks.length > 1 && (
                <nav className="flex flex-wrap gap-2 text-sm" aria-label="Chọn tuần">
                  {menu.weeks.slice(0, 6).map((w) => (
                    <Link key={w} href={`/thuc-don?tuan=${w}`} aria-current={w === week ? "page" : undefined}
                      className={`rounded-full px-3 py-1 font-medium ${w === week ? "bg-brand text-white" : "bg-brand-soft text-navy hover:bg-brand hover:text-white"}`}>
                      {fmtDay(w).slice(0, 5)}
                    </Link>
                  ))}
                </nav>
              )}
            </div>

            {hasMeals ? (
              <div className="space-y-6">
                {days.map((d) => {
                  const meals = SLOTS.map((s) => ({ s, m: menu.meals.find((x) => x.day === d.key && x.slot === s.key) })).filter((x) => x.m?.dishes.length);
                  if (!meals.length) return null;
                  return (
                    <section key={d.key} className="rounded-2xl border border-line bg-white p-4 shadow-sm sm:p-5">
                      <h3 className="mb-3 text-lg font-semibold text-navy">{d.label} <span className="text-sm font-normal text-muted">{fmtDay(addDays(week, DAYS.indexOf(d)))}</span></h3>
                      <div className="space-y-4">
                        {meals.map(({ s, m }) => (
                          <div key={s.key}>
                            <p className="mb-2 text-sm font-semibold uppercase tracking-wide text-brand-dark">{s.label}</p>
                            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
                              {m!.dishes.map((x) => (
                                <figure key={x.name} className="overflow-hidden rounded-xl border border-line">
                                  {x.image_url ? (
                                    <img src={x.image_url} alt={x.name} loading="lazy" className="aspect-[4/3] w-full object-cover" />
                                  ) : (
                                    <div className="flex aspect-[4/3] items-center justify-center bg-brand-soft text-3xl" aria-hidden>🍽️</div>
                                  )}
                                  <figcaption className="p-2.5">
                                    <p className="font-medium leading-snug text-navy">{x.name}</p>
                                    {x.description && <p className="mt-0.5 text-xs text-muted">{x.description}</p>}
                                  </figcaption>
                                </figure>
                              ))}
                            </div>
                          </div>
                        ))}
                      </div>
                    </section>
                  );
                })}
              </div>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {days.filter((d) => menu.items?.[d.key]).map((d) => (
                  <div key={d.key} className="rounded-2xl border border-line p-5">
                    <p className="font-semibold text-navy">{d.label}</p>
                    <ul className="mt-2 space-y-1.5 text-sm">
                      {splitDishText(menu.items[d.key]).map((name, j) => (
                        <li key={j} className="flex items-center gap-2"><span className="h-1.5 w-1.5 shrink-0 rounded-full bg-brand" aria-hidden />{name}</li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            )}
            {menu.note && <p className="rounded-xl bg-brand-soft p-4 text-sm text-navy">{menu.note}</p>}
          </>
        )}
      </div>
    </>
  );
}
