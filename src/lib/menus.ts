import { can, PERMS, type AppRole, type WorkUnit } from "@/lib/roles";

/** Các bữa trong ngày (khớp cột slot của bảng menu_meals) */
export const SLOTS = [
  { key: "sang", label: "Bữa sáng" },
  { key: "trua", label: "Bữa trưa" },
  { key: "chieu", label: "Bữa phụ chiều" },
] as const;
export type SlotKey = (typeof SLOTS)[number]["key"];
export const slotLabel = (k: string) => SLOTS.find((s) => s.key === k)?.label ?? k;

export const DISH_CATEGORIES = ["Cơm, tinh bột", "Món mặn", "Món rau", "Canh", "Món nước, cháo", "Tráng miệng", "Bữa phụ", "Đồ uống"];
export const FOOD_UNITS = ["g", "ml", "quả", "cái", "bó", "gói", "hộp"];
export const FOOD_CATEGORIES = ["Ngũ cốc", "Thịt", "Cá, hải sản", "Trứng, sữa", "Đậu", "Rau củ", "Hoa quả", "Gia vị", "Khác"];

/** Đơn giá nhập theo kg (đơn vị g), lít (ml) hoặc từng đơn vị (quả, cái…) */
export const priceBasis = (unit: string) => (unit === "g" ? 1000 : unit === "ml" ? 1000 : 1);
export const priceBasisLabel = (unit: string) => (unit === "g" ? "kg" : unit === "ml" ? "lít" : unit);

/** Chi phí một lượng nguyên liệu: qty theo đơn vị nguyên liệu, unitPrice theo kg / lít / đơn vị */
export const lineCost = (qty: number, unit: string, unitPrice: number | null | undefined) =>
  unitPrice == null ? null : (Number(qty) / priceBasis(unit)) * Number(unitPrice);

export const fmtMoney = (v: number | null | undefined) =>
  v == null || Number.isNaN(v) ? "—" : `${Math.round(v).toLocaleString("vi-VN")} đ`;

export const fmtQty = (v: number) => (Number.isInteger(v) ? v.toLocaleString("vi-VN") : v.toLocaleString("vi-VN", { maximumFractionDigits: 2 }));

/** Hiện định lượng gọn: 1500 g -> 1,5 kg */
export function fmtAmount(qty: number, unit: string) {
  if ((unit === "g" || unit === "ml") && qty >= 1000) return `${fmtQty(Math.round(qty / 10) / 100)} ${unit === "g" ? "kg" : "lít"}`;
  return `${fmtQty(qty)} ${unit}`;
}

type Who = { role: AppRole; unit: WorkUnit | null };

/** Xem chi phí (giá nguyên liệu, giá thành suất ăn): Chủ đầu tư, Kế toán, Bếp; Quản trị hệ thống chỉ xem. Khớp app.can_view_food_cost() */
export const canViewCost = (c: Who) =>
  ["owner", "accountant", "health", "admin"].includes(c.role) || c.unit === "kitchen" || c.unit === "accounting";

/** Sửa giá, mức thu: Chủ đầu tư, Kế toán, Bếp. Khớp app.can_edit_food_cost() */
export const canEditCost = (c: Who) =>
  c.role !== "admin" && (["owner", "accountant", "health"].includes(c.role) || c.unit === "kitchen" || c.unit === "accounting");

/** Nhập món ăn, thực đơn tuần. Khớp app.can_edit_menu() */
export const canEditMenu = (c: Who) => can(c.role, PERMS.editMenus) || c.unit === "kitchen";

export type Ingredient = { id: string; name: string; unit: string; category: string | null; note: string | null; is_active: boolean };
export type DishLine = { ingredient_id: string; qty: number; sort_order: number };
export type Dish = {
  id: string; name: string; category: string; description: string | null; image_url: string | null; kcal: number | null; is_active: boolean;
  dish_ingredients: DishLine[];
};

/** Giá thành 1 suất của món (null nếu còn nguyên liệu chưa có giá) */
export function dishCost(d: Dish, ing: Map<string, Ingredient>, price: Map<string, number>) {
  let sum = 0;
  let missing = 0;
  for (const l of d.dish_ingredients ?? []) {
    const i = ing.get(l.ingredient_id);
    const p = price.get(l.ingredient_id);
    if (!i || p == null) { missing++; continue; }
    sum += lineCost(l.qty, i.unit, p) ?? 0;
  }
  return { sum, missing };
}

/** Tách thực đơn soạn dạng chữ thành từng món: mỗi dòng, hoặc các món nối bằng dấu "-", "–", "•", ";" */
export function splitDishText(text?: string | null): string[] {
  return (text ?? "")
    .split(/\r?\n|\s*[-–•;]\s*/)
    .map((s) => s.replace(/\s+/g, " ").trim())
    .filter(Boolean)
    .map((s) => s.charAt(0).toUpperCase() + s.slice(1));
}
