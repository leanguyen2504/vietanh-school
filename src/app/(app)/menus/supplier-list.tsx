import { fmtDate } from "@/lib/format";
import { fmtMoney, priceBasisLabel, type Ingredient } from "@/lib/menus";
import type { SupplierOffer } from "@/lib/menus-data";
import { ActionButton, ActionForm, SubmitButton } from "@/components/forms";
import { Badge } from "@/components/ui";
import { chooseSupplier, deleteSupplierPrice, saveSupplierPrice } from "./actions";

/** Các nhà cung cấp của một nguyên liệu; nơi "Đang dùng" quyết định giá tính chi phí suất ăn */
export function SupplierList({ ingredient, offers, current, edit }: {
  ingredient: Ingredient; offers: SupplierOffer[]; current: string | null; edit: boolean;
}) {
  const basis = priceBasisLabel(ingredient.unit);
  return (
    <div className="min-w-[240px] space-y-2">
      {offers.length === 0 && <span>{current ?? "—"}</span>}
      <ul className="space-y-2">
        {offers.map((o) => {
          const fields = { ingredient_id: ingredient.id, supplier: o.supplier };
          return (
            <li key={o.supplier}>
              <div className="flex flex-wrap items-center gap-2">
                <span>{o.supplier}: <b>{fmtMoney(o.unit_price)}/{basis}</b></span>
                {o.supplier === current && <Badge tone="success">Đang dùng</Badge>}
                {edit && o.supplier !== current && (
                  <>
                    <ActionButton action={chooseSupplier} fields={fields}>Dùng</ActionButton>
                    <ActionButton action={deleteSupplierPrice} fields={fields} variant="ghost" confirm={`Xóa "${o.supplier}" khỏi nguyên liệu "${ingredient.name}"?`}>Xóa</ActionButton>
                  </>
                )}
              </div>
              {(o.price_date || o.source) && <div className="text-xs text-muted">{[o.price_date && fmtDate(o.price_date), o.source].filter(Boolean).join(" · ")}</div>}
            </li>
          );
        })}
      </ul>
      {edit && (
        <details>
          <summary className="cursor-pointer text-brand-dark">Thêm nhà cung cấp / cập nhật giá</summary>
          <ActionForm action={saveSupplierPrice} resetOnSuccess className="mt-2 grid gap-2">
            <input type="hidden" name="ingredient_id" value={ingredient.id} />
            <input name="supplier" required maxLength={120} list="ds-nha-cung-cap" placeholder="Nhà cung cấp" aria-label="Nhà cung cấp" className="input" />
            <input name="unit_price" required inputMode="numeric" placeholder={`Đơn giá / ${basis}`} aria-label="Đơn giá" className="input" />
            <input name="price_date" type="date" aria-label="Ngày báo giá hoặc hóa đơn" className="input" />
            <input name="source" maxLength={200} placeholder="Nguồn, ví dụ: hóa đơn số 123" aria-label="Nguồn" className="input" />
            <label className="flex items-center gap-2"><input type="checkbox" name="use" value="1" /> Dùng giá này để tính chi phí</label>
            <SubmitButton variant="secondary">Lưu giá</SubmitButton>
          </ActionForm>
        </details>
      )}
    </div>
  );
}
