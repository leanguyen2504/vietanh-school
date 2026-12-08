"use client";

import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { ActionForm, SubmitButton, type ActionState } from "@/components/forms";
import { CoverInput } from "../website/image-upload";

type Action = (prev: ActionState, fd: FormData) => Promise<ActionState>;
type Ing = { id: string; name: string; unit: string; category: string | null; price: number | null };
type Line = { ingredient_id: string; qty: string };

const basis = (u: string) => (u === "g" || u === "ml" ? 1000 : 1);
const money = (v: number) => `${Math.round(v).toLocaleString("vi-VN")} đ`;

export function DishForm({ action, dish, ingredients, categories, showCost }: {
  action: Action;
  dish?: { id: string; name: string; category: string; description: string | null; image_url: string | null; kcal: number | null; is_active: boolean; lines: { ingredient_id: string; qty: number }[] };
  ingredients: Ing[];
  categories: string[];
  showCost: boolean;
}) {
  const [lines, setLines] = useState<Line[]>(() => dish?.lines.map((l) => ({ ingredient_id: l.ingredient_id, qty: String(l.qty) })) ?? [{ ingredient_id: "", qty: "" }]);
  const byId = new Map(ingredients.map((i) => [i.id, i]));
  const groups = [...new Set(ingredients.map((i) => i.category ?? "Khác"))];
  const set = (i: number, patch: Partial<Line>) => setLines((ls) => ls.map((l, j) => (j === i ? { ...l, ...patch } : l)));
  const clean = lines.filter((l) => l.ingredient_id && Number(l.qty.replace(",", ".")) > 0).map((l) => ({ ingredient_id: l.ingredient_id, qty: Number(l.qty.replace(",", ".")) }));

  let total = 0; let missing = 0;
  for (const l of clean) {
    const i = byId.get(l.ingredient_id);
    if (!i || i.price == null) { missing++; continue; }
    total += (l.qty / basis(i.unit)) * i.price;
  }

  return (
    <ActionForm action={action} resetOnSuccess={!dish} className="grid gap-4 lg:grid-cols-[220px_1fr]">
      {dish && <input type="hidden" name="id" value={dish.id} />}
      <input type="hidden" name="lines" value={JSON.stringify(clean)} />
      <div>
        <span className="label">Ảnh món ăn</span>
        <CoverInput name="image_url" defaultValue={dish?.image_url} folder="menu" aspect="aspect-[4/3]" label="Chọn ảnh món" />
        <p className="mt-1 text-xs text-muted">Ảnh hiện trên phiếu thực đơn và website trường.</p>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block sm:col-span-2"><span className="label">Tên món *</span><input name="name" required defaultValue={dish?.name} className="input" placeholder="Ví dụ: Thịt rang đậu phụ sốt cà chua" /></label>
        <label className="block"><span className="label">Nhóm món</span>
          <select name="category" defaultValue={dish?.category ?? categories[1]} className="input">{categories.map((c) => <option key={c}>{c}</option>)}</select>
        </label>
        <label className="block"><span className="label">Năng lượng (kcal/suất)</span><input name="kcal" type="number" min={0} max={5000} defaultValue={dish?.kcal ?? ""} className="input" /></label>
        <label className="block sm:col-span-2"><span className="label">Mô tả ngắn (hiện trên website)</span><input name="description" defaultValue={dish?.description ?? ""} className="input" /></label>

        <div className="sm:col-span-2">
          <span className="label">Định lượng cho 1 suất (khối lượng sống)</span>
          <div className="space-y-1.5">
            {lines.map((l, i) => {
              const ing = byId.get(l.ingredient_id);
              const q = Number(l.qty.replace(",", "."));
              const c = showCost && ing?.price != null && q > 0 ? (q / basis(ing.unit)) * ing.price : null;
              return (
                <div key={i} className="flex flex-wrap items-center gap-1.5">
                  <select value={l.ingredient_id} onChange={(e) => set(i, { ingredient_id: e.target.value })} className="input min-w-0 flex-1">
                    <option value="">Chọn nguyên liệu…</option>
                    {groups.map((g) => (
                      <optgroup key={g} label={g}>
                        {ingredients.filter((x) => (x.category ?? "Khác") === g).map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
                      </optgroup>
                    ))}
                  </select>
                  <input value={l.qty} onChange={(e) => set(i, { qty: e.target.value })} inputMode="decimal" placeholder="Số lượng" className="input w-24" />
                  <span className="w-10 text-sm text-muted">{ing?.unit ?? ""}</span>
                  {showCost && <span className="w-24 text-right text-xs text-muted">{c != null ? money(c) : ing ? "chưa có giá" : ""}</span>}
                  <button type="button" onClick={() => setLines((ls) => ls.filter((_, j) => j !== i))} className="rounded p-1.5 text-muted hover:bg-page hover:text-danger" aria-label="Bỏ dòng"><Trash2 className="h-4 w-4" /></button>
                </div>
              );
            })}
          </div>
          <button type="button" onClick={() => setLines((ls) => [...ls, { ingredient_id: "", qty: "" }])} className="mt-1.5 inline-flex items-center gap-1 text-sm font-medium text-brand-dark hover:underline"><Plus className="h-4 w-4" /> Thêm nguyên liệu</button>
          {showCost && clean.length > 0 && (
            <p className="mt-2 text-sm font-semibold text-brand-dark">Giá thành 1 suất: {money(total)}{missing ? <span className="font-normal text-warning"> (thiếu giá {missing} nguyên liệu)</span> : null}</p>
          )}
        </div>
        {dish && (
          <label className="block"><span className="label">Trạng thái</span>
            <select name="is_active" defaultValue={dish.is_active ? "1" : "0"} className="input"><option value="1">Đang dùng</option><option value="0">Ngừng dùng (ẩn khỏi danh sách chọn)</option></select>
          </label>
        )}
        <div className="sm:col-span-2"><SubmitButton>{dish ? "Lưu món" : "Thêm món"}</SubmitButton></div>
      </div>
    </ActionForm>
  );
}
