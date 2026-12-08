import { addDays, fmtDate, WEEKDAYS } from "@/lib/format";
import { fmtAmount, fmtQty, SLOTS, splitDishText } from "@/lib/menus";
import { ingredientTotals, type WeekData } from "@/lib/menus-data";

/**
 * Phiếu thực đơn dạng thời khóa biểu: cột = ngày, hàng = bữa.
 * Mỗi ô có ảnh món, tên món, định lượng 1 suất và số suất. Không bao giờ hiện giá.
 */
export function MealSheet({ week, data, showTotals = true, compact = false }: { week: string; data: WeekData; showTotals?: boolean; compact?: boolean }) {
  const days = WEEKDAYS.filter((d) => d.key !== "sat" || data.meals.some((m) => m.day === "sat"));
  const slots = SLOTS.filter((s) => data.meals.some((m) => m.slot === s.key && m.dishIds.length));
  const cell = (day: string, slot: string) => data.meals.find((m) => m.day === day && m.slot === slot);
  const oldItems = (data.menu?.items ?? {}) as Record<string, string>;
  // Thực đơn soạn dạng chữ: món nào trùng tên với món trong kho (có ảnh) thì hiện ảnh
  const norm = (s: string) => s.normalize("NFC").toLowerCase().replace(/\s+/g, " ").trim();
  const dishByName = new Map(data.dishes.filter((x) => x.image_url).map((x) => [norm(x.name), x]));

  if (!slots.length) {
    // Thực đơn cũ chỉ có chữ
    const has = days.some((d) => oldItems[d.key]);
    return has ? (
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {days.filter((d) => oldItems[d.key]).map((d, i) => (
          <div key={d.key} className="rounded-xl border border-line bg-surface p-4">
            <p className="text-sm font-semibold text-brand-dark">{d.label} · {fmtDate(addDays(week, i))}</p>
            <ul className="mt-2 space-y-1.5 text-sm">
              {splitDishText(oldItems[d.key]).map((name, j) => {
                const dish = !compact ? dishByName.get(norm(name)) : undefined;
                return (
                  <li key={j} className="flex items-center gap-2 break-inside-avoid">
                    {dish?.image_url
                      ? <img src={dish.image_url} alt="" className="h-10 w-14 shrink-0 rounded object-cover print:h-8 print:w-11" />
                      : <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-brand" aria-hidden />}
                    <span className="leading-snug">{name}</span>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </div>
    ) : <p className="rounded-lg border border-dashed border-line p-6 text-center text-sm text-muted">Tuần này chưa có thực đơn theo bữa.</p>;
  }

  const totals = showTotals ? ingredientTotals(data.meals, data) : [];

  return (
    <div className="space-y-5">
      <div className="overflow-x-auto rounded-xl border border-line print:overflow-visible print:border-black">
        <table className="w-full min-w-[900px] table-fixed border-collapse text-sm print:min-w-0">
          <thead>
            <tr className="bg-brand-soft print:bg-gray-100">
              <th className="w-28 border-b border-r border-line p-2 text-left font-semibold text-brand-dark print:border-black">Bữa</th>
              {days.map((d) => (
                <th key={d.key} className="border-b border-r border-line p-2 text-left font-semibold text-brand-dark last:border-r-0 print:border-black">
                  {d.label}<span className="block text-xs font-normal text-muted">{fmtDate(addDays(week, WEEKDAYS.indexOf(d)))}</span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {slots.map((s) => (
              <tr key={s.key} className="align-top">
                <th className="border-b border-r border-line bg-page p-2 text-left font-semibold print:border-black print:bg-white">{s.label}</th>
                {days.map((d) => {
                  const m = cell(d.key, s.key);
                  return (
                    <td key={d.key} className="border-b border-r border-line p-2 last:border-r-0 print:border-black">
                      {m?.dishIds.length ? (
                        <div className="space-y-2">
                          {m.dishIds.map((id) => {
                            const dish = data.dishById.get(id);
                            if (!dish) return null;
                            return (
                              <div key={id} className="break-inside-avoid">
                                {dish.image_url && !compact && (
                                  <img src={dish.image_url} alt={dish.name} className="mb-1 aspect-[4/3] w-full rounded-md object-cover print:max-h-24" />
                                )}
                                <p className="font-medium leading-snug text-ink">{dish.name}</p>
                                {dish.dish_ingredients.length > 0 && (
                                  <p className="text-xs leading-snug text-muted">
                                    {dish.dish_ingredients.map((l) => {
                                      const ing = data.ingById.get(l.ingredient_id);
                                      return ing ? `${ing.name} ${fmtAmount(l.qty, ing.unit)}` : null;
                                    }).filter(Boolean).join(" · ")}
                                  </p>
                                )}
                                {dish.kcal ? <p className="text-xs text-muted">{dish.kcal} kcal</p> : null}
                              </div>
                            );
                          })}
                          {(m.servings > 0 || m.note) && (
                            <p className="border-t border-dashed border-line pt-1 text-xs font-medium text-brand-dark">
                              {m.servings > 0 && `${fmtQty(m.servings)} suất`}{m.servings > 0 && m.note ? " · " : ""}{m.note}
                            </p>
                          )}
                        </div>
                      ) : <span className="text-xs text-muted">—</span>}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-xs text-muted">Định lượng ghi cho 1 suất, là khối lượng sống của nguyên liệu.</p>

      {totals.length > 0 && (
        <div className="break-before-page">
          <h3 className="mb-2 font-semibold text-ink">Tổng nguyên liệu cần trong tuần (theo số suất)</h3>
          <div className="grid gap-x-6 sm:grid-cols-2 lg:grid-cols-3 print:grid-cols-3">
            {totals.map(({ ing, qty }) => (
              <div key={ing.id} className="flex justify-between border-b border-dashed border-line py-1 text-sm">
                <span>{ing.name}</span><span className="font-medium">{fmtAmount(qty, ing.unit)}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
