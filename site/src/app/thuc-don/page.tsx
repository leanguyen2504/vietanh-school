import type { Metadata } from "next";
import Link from "next/link";
import { PageHero } from "@/components/page-hero";
import { fmtDay, getMenu, type PublicMenu } from "@/lib/site";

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
function splitDishText(text?: string | null): string[] {
  return (text ?? "")
    .split(/\r?\n|\s*[-–•;]\s*/)
    .map((s) => s.replace(/\s+/g, " ").trim())
    .filter(Boolean)
    .map((s) => s.charAt(0).toUpperCase() + s.slice(1));
}

/** Ngày hôm nay theo giờ Việt Nam, dạng YYYY-MM-DD */
const todayVN = () => new Date(Date.now() + 7 * 3600_000).toISOString().slice(0, 10);

type DishView = { name: string; image: string | null };
type DayView = { key: string; label: string; date: string; groups: { label: string | null; dishes: DishView[] }[] };

/** Gom thực đơn 1 tuần thành từng ngày -> từng bữa -> từng món (dùng chung cho dạng món có ảnh và dạng chữ). */
function buildDays(menu: PublicMenu, week: string): DayView[] {
  const imgs = menu.dish_images ?? {};
  const imgOf = (name: string) => imgs[name.trim().toLowerCase()] ?? null;
  const hasMeals = menu.meals.some((m) => m.dishes.length);
  return DAYS.map((d, i) => {
    const groups = hasMeals
      ? SLOTS.map((s) => {
          const m = menu.meals.find((x) => x.day === d.key && x.slot === s.key);
          return { label: s.label, dishes: (m?.dishes ?? []).map((x) => ({ name: x.name, image: x.image_url || imgOf(x.name) })) };
        }).filter((g) => g.dishes.length)
      : [{ label: null, dishes: splitDishText(menu.items?.[d.key]).map((name) => ({ name, image: imgOf(name) })) }].filter((g) => g.dishes.length);
    return { key: d.key, label: d.label, date: addDays(week, i), groups };
  }).filter((d) => d.groups.length);
}

export default async function MenuPage({ searchParams }: { searchParams: Promise<{ tuan?: string }> }) {
  const sp = await searchParams;
  const menu = await getMenu(sp.tuan);
  const week = menu?.week_start;
  const days = menu && week ? buildDays(menu, week) : [];
  const today = todayVN();
  const todayMenu = days.find((d) => d.date === today);
  // Đang xem thực đơn mới nhất nhưng tuần đó đã qua: báo rõ để phụ huynh không nhầm là tuần này
  const outdated = !!week && !menu.weeks.some((w) => w > week) && today > addDays(week, 6);
  const multiGroup = (d: DayView) => d.groups.length > 1 || !!d.groups[0]?.label;

  return (
    <>
      <PageHero title="Thực đơn bán trú" subtitle="Bữa ăn đủ chất, đa dạng mỗi ngày cho học sinh Việt-Anh" />
      <div className="container-x section-y space-y-8">
        {!menu || !week || !days.length ? (
          <p className="rounded-xl border border-dashed border-line bg-page p-6 text-center text-muted">Thực đơn tuần đang được nhà trường cập nhật.</p>
        ) : (
          <>
            {outdated && (
              <p role="status" className="rounded-2xl border border-brand/40 bg-brand-soft p-5 text-navy">
                <strong>Thực đơn tuần này chưa được cập nhật.</strong> Dưới đây là thực đơn gần nhất, tuần {fmtDay(week)} – {fmtDay(addDays(week, 5))}.
              </p>
            )}
            {todayMenu && (
              <section aria-labelledby="hom-nay" className="rounded-2xl border border-brand/30 bg-brand-soft/60 p-4 sm:p-5">
                <h2 id="hom-nay" className="text-lg font-bold text-navy">
                  Thực đơn hôm nay <span className="text-sm font-normal text-muted">· {todayMenu.label}, {fmtDay(todayMenu.date)}</span>
                </h2>
                <div className="mt-3 space-y-3">
                  {todayMenu.groups.map((g, gi) => (
                    <div key={gi}>
                      {g.label && <p className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-brand-dark">{g.label}</p>}
                      <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
                        {g.dishes.map((x, i) => (
                          <li key={i} className="flex items-center gap-2.5 rounded-xl border border-line bg-white p-1.5 pr-2.5">
                            {x.image ? (
                              <img src={x.image} alt={x.name} loading="lazy" width={56} height={56} className="h-14 w-14 shrink-0 rounded-lg object-cover" />
                            ) : (
                              <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-lg bg-brand-soft text-xl" aria-hidden>🍽️</span>
                            )}
                            <span className="text-sm font-medium leading-snug text-navy">{x.name}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              </section>
            )}

            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="section-title">Tuần {fmtDay(week)} – {fmtDay(addDays(week, 5))}</h2>
                {menu.weeks.length > 1 && (
                  <nav className="flex flex-wrap gap-2 text-sm" aria-label="Chọn tuần">
                    {menu.weeks.slice(0, 6).map((w) => (
                      <Link key={w} href={`/thuc-don?tuan=${w}`} aria-current={w === week ? "page" : undefined}
                        className={`inline-flex min-h-11 items-center rounded-full px-4 font-medium sm:min-h-9 ${w === week ? "bg-brand text-white" : "bg-brand-soft text-navy hover:text-brand-dark hover:ring-1 hover:ring-brand"}`}>
                        Tuần {fmtDay(w).slice(0, 5)}
                      </Link>
                    ))}
                  </nav>
                )}
              </div>
              <div className={`grid gap-5 sm:grid-cols-2 lg:grid-cols-3 ${days.length === 5 ? "xl:grid-cols-5" : ""}`}>
                {days.map((d) => {
                  const isToday = d.date === today;
                  return (
                    <div key={d.key} className={`rounded-2xl border p-5 ${isToday ? "border-brand ring-1 ring-brand" : "border-line"}`}>
                      <p className="font-semibold text-navy">
                        {d.label} <span className="text-sm font-normal text-muted">{fmtDay(d.date).slice(0, 5)}</span>
                        {isToday && <span className="ml-2 rounded-full bg-brand px-2 py-0.5 text-xs font-semibold text-white">Hôm nay</span>}
                      </p>
                      <div className="mt-2 space-y-2">
                        {d.groups.map((g, gi) => (
                          <div key={gi}>
                            {multiGroup(d) && g.label && <p className="text-xs font-semibold uppercase tracking-wide text-brand-dark">{g.label}</p>}
                            <ul className="mt-1 space-y-2 leading-snug sm:text-sm">
                              {g.dishes.map((x, j) => (
                                <li key={j} className="flex items-center gap-2"><span className="h-1.5 w-1.5 shrink-0 rounded-full bg-brand" aria-hidden />{x.name}</li>
                              ))}
                            </ul>
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
            {menu.note && <p className="rounded-xl bg-brand-soft p-4 text-sm text-navy">{menu.note}</p>}
          </>
        )}
      </div>
    </>
  );
}
