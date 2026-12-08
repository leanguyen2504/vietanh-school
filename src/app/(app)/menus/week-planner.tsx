"use client";

import { useMemo, useState } from "react";
import { X } from "lucide-react";
import { ActionForm, SubmitButton, type ActionState } from "@/components/forms";

type Action = (prev: ActionState, fd: FormData) => Promise<ActionState>;
type DishOpt = { id: string; name: string; category: string; image_url: string | null; is_active: boolean; cost: number | null; missing: number };
type Cell = { dishes: string[]; servings: number; note?: string };

const money = (v: number) => `${Math.round(v).toLocaleString("vi-VN")} đ`;

export function WeekPlanner({ action, week, days, slots, dishes, initial, note, canPublish, showCost, budgets }: {
  action: Action;
  week: string;
  days: { key: string; label: string; date: string }[];
  slots: { key: string; label: string }[];
  dishes: DishOpt[];
  initial: Record<string, Cell>;
  note: string;
  canPublish: boolean;
  showCost: boolean;
  budgets: Record<string, number>;
}) {
  const [plan, setPlan] = useState<Record<string, Cell>>(initial);
  const [defaultServings, setDefaultServings] = useState<number>(() => Math.max(0, ...Object.values(initial).map((c) => c.servings || 0)));
  const byId = useMemo(() => new Map(dishes.map((d) => [d.id, d])), [dishes]);
  const groups = useMemo(() => {
    const g = new Map<string, DishOpt[]>();
    for (const d of dishes) if (d.is_active) g.set(d.category, [...(g.get(d.category) ?? []), d]);
    return [...g.entries()];
  }, [dishes]);

  const get = (k: string): Cell => plan[k] ?? { dishes: [], servings: 0 };
  const put = (k: string, c: Cell) => setPlan((p) => ({ ...p, [k]: c }));
  const add = (k: string, id: string) => {
    const c = get(k);
    if (!id || c.dishes.includes(id)) return;
    put(k, { ...c, dishes: [...c.dishes, id], servings: c.servings || defaultServings });
  };
  const remove = (k: string, id: string) => { const c = get(k); put(k, { ...c, dishes: c.dishes.filter((x) => x !== id) }); };

  const cellCost = (k: string) => {
    let sum = 0; let missing = 0;
    for (const id of get(k).dishes) { const d = byId.get(id); if (!d) continue; sum += d.cost ?? 0; missing += d.missing; }
    return { sum, missing };
  };

  const applyServingsAll = () => setPlan((p) => Object.fromEntries(Object.entries(p).map(([k, c]) => [k, c.dishes.length ? { ...c, servings: defaultServings } : c])));

  const weekCost = showCost
    ? Object.keys(plan).reduce((t, k) => t + cellCost(k).sum * (get(k).servings || 0), 0)
    : 0;

  return (
    <ActionForm action={action} className="space-y-3">
      <input type="hidden" name="week_start" value={week} />
      <input type="hidden" name="plan" value={JSON.stringify(plan)} />

      <div className="flex flex-wrap items-end gap-2 rounded-lg bg-page p-3 text-sm">
        <label className="flex flex-col">
          <span className="label">Số suất mặc định mỗi bữa</span>
          <input type="number" min={0} max={5000} value={defaultServings || ""} onChange={(e) => setDefaultServings(Number(e.target.value) || 0)} className="input w-32" />
        </label>
        <button type="button" onClick={applyServingsAll} className="rounded-lg border border-line bg-white px-3 py-2 font-medium hover:bg-page">Áp cho mọi bữa đã có món</button>
        {showCost && weekCost > 0 && <span className="ml-auto font-semibold text-brand-dark">Chi phí thực phẩm cả tuần: {money(weekCost)}</span>}
      </div>

      <div className="overflow-x-auto rounded-xl border border-line">
        <table className="w-full min-w-[960px] table-fixed border-collapse text-sm">
          <thead>
            <tr className="bg-brand-soft">
              <th className="w-28 border-b border-r border-line p-2 text-left text-brand-dark">Bữa</th>
              {days.map((d) => (
                <th key={d.key} className="border-b border-r border-line p-2 text-left text-brand-dark last:border-r-0">
                  {d.label}<span className="block text-xs font-normal text-muted">{d.date}</span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {slots.map((s) => (
              <tr key={s.key} className="align-top">
                <th className="border-b border-r border-line bg-page p-2 text-left">
                  {s.label}
                  {showCost && budgets[s.key] ? <span className="block text-xs font-normal text-muted">Mức thu {money(budgets[s.key])}/suất</span> : null}
                </th>
                {days.map((d) => {
                  const k = `${d.key}_${s.key}`;
                  const c = get(k);
                  const cost = showCost ? cellCost(k) : null;
                  const over = cost && budgets[s.key] && cost.sum > budgets[s.key];
                  return (
                    <td key={d.key} className="border-b border-r border-line p-2 last:border-r-0">
                      <ul className="space-y-1">
                        {c.dishes.map((id) => {
                          const dish = byId.get(id);
                          return (
                            <li key={id} className="flex items-center gap-1.5 rounded-md border border-line bg-white p-1">
                              {dish?.image_url ? <img src={dish.image_url} alt="" className="h-8 w-8 shrink-0 rounded object-cover" /> : <span className="h-8 w-8 shrink-0 rounded bg-page" />}
                              <span className="min-w-0 flex-1 truncate" title={dish?.name}>{dish?.name ?? "(món đã xóa)"}</span>
                              <button type="button" onClick={() => remove(k, id)} className="rounded p-0.5 text-muted hover:bg-page hover:text-danger" aria-label={`Bỏ ${dish?.name ?? "món"}`}><X className="h-3.5 w-3.5" /></button>
                            </li>
                          );
                        })}
                      </ul>
                      <select value="" onChange={(e) => add(k, e.target.value)} className="input mt-1 py-1 text-xs" aria-label={`Thêm món ${s.label} ${d.label}`}>
                        <option value="">+ Thêm món…</option>
                        {groups.map(([g, list]) => (
                          <optgroup key={g} label={g}>
                            {list.filter((x) => !c.dishes.includes(x.id)).map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
                          </optgroup>
                        ))}
                      </select>
                      {c.dishes.length > 0 && (
                        <label className="mt-1 flex items-center gap-1 text-xs text-muted">
                          <input type="number" min={0} max={5000} value={c.servings || ""} onChange={(e) => put(k, { ...c, servings: Number(e.target.value) || 0 })} className="input w-20 py-1 text-xs" /> suất
                        </label>
                      )}
                      {cost && c.dishes.length > 0 && (
                        <p className={`mt-1 text-xs font-medium ${over ? "text-danger" : "text-brand-dark"}`}>
                          {money(cost.sum)}/suất{c.servings ? ` · ${money(cost.sum * c.servings)}` : ""}
                          {cost.missing ? <span className="block font-normal text-warning">Thiếu giá {cost.missing} nguyên liệu</span> : null}
                        </p>
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <label className="block"><span className="label">Ghi chú</span><input name="note" defaultValue={note} className="input" /></label>
      <div className="flex flex-wrap gap-2">
        <SubmitButton variant="secondary" name="intent" value="save">Lưu</SubmitButton>
        {canPublish && <SubmitButton name="intent" value="publish">Lưu & phát hành (hiện trên website)</SubmitButton>}
      </div>
    </ActionForm>
  );
}
