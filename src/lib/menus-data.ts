import "server-only";
import type { Ctx } from "@/lib/auth";
import { canViewCost, type Dish, type Ingredient } from "@/lib/menus";

export type Meal = { day: string; slot: string; servings: number; note: string | null; dishIds: string[] };

export type SupplierOffer = { supplier: string; unit_price: number; price_date: string | null; source: string | null };

export type WeekData = {
  menu: any | null;
  meals: Meal[];
  dishes: Dish[];
  dishById: Map<string, Dish>;
  ingredients: Ingredient[];
  ingById: Map<string, Ingredient>;
  /** Giá theo nguyên liệu: chỉ có khi người xem được phép (RLS trả rỗng với người khác) */
  price: Map<string, number>;
  supplier: Map<string, string>;
  /** Mọi nhà cung cấp của từng nguyên liệu, giá thấp trước */
  offers: Map<string, SupplierOffer[]>;
  budgets: Map<string, number>;
  showCost: boolean;
};

export async function loadWeek(ctx: Ctx, week: string | null): Promise<WeekData> {
  const showCost = canViewCost(ctx);
  const sb = ctx.supabase;
  const [menuRes, dishRes, ingRes, priceRes, budgetRes, offerRes] = await Promise.all([
    week
      ? sb.from("menus").select("*, publisher:published_by(full_name), menu_meals(day, slot, servings, note, menu_meal_dishes(dish_id, sort_order))").eq("week_start", week).maybeSingle()
      : Promise.resolve({ data: null }),
    sb.from("dishes").select("id, name, category, description, image_url, kcal, is_active, dish_ingredients(ingredient_id, qty, sort_order)").order("category").order("name").limit(1000),
    sb.from("food_ingredients").select("id, name, unit, category, note, is_active").order("category").order("name").limit(2000),
    showCost ? sb.from("food_prices").select("ingredient_id, unit_price, supplier").limit(2000) : Promise.resolve({ data: [] as any[] }),
    showCost ? sb.from("meal_budgets").select("slot, price_per_serving") : Promise.resolve({ data: [] as any[] }),
    showCost ? sb.from("food_supplier_prices").select("ingredient_id, supplier, unit_price, price_date, source").order("unit_price").order("supplier").limit(10000) : Promise.resolve({ data: [] as any[] }),
  ]);
  const menu = (menuRes as any).data ?? null;
  const meals: Meal[] = ((menu?.menu_meals ?? []) as any[]).map((m) => ({
    day: m.day, slot: m.slot, servings: m.servings ?? 0, note: m.note,
    dishIds: ((m.menu_meal_dishes ?? []) as any[]).sort((a, b) => a.sort_order - b.sort_order).map((x) => x.dish_id),
  }));
  const dishes = ((dishRes.data ?? []) as any[]).map((d) => ({
    ...d,
    dish_ingredients: ((d.dish_ingredients ?? []) as any[]).map((l) => ({ ...l, qty: Number(l.qty) })).sort((a, b) => a.sort_order - b.sort_order),
  })) as Dish[];
  const ingredients = (ingRes.data ?? []) as Ingredient[];
  const price = new Map<string, number>();
  const supplier = new Map<string, string>();
  for (const p of ((priceRes as any).data ?? []) as any[]) {
    price.set(p.ingredient_id, Number(p.unit_price));
    if (p.supplier) supplier.set(p.ingredient_id, p.supplier);
  }
  const offers = new Map<string, SupplierOffer[]>();
  for (const o of ((offerRes as any).data ?? []) as any[]) {
    const list = offers.get(o.ingredient_id) ?? [];
    list.push({ supplier: o.supplier, unit_price: Number(o.unit_price), price_date: o.price_date, source: o.source });
    offers.set(o.ingredient_id, list);
  }
  const budgets = new Map<string, number>();
  for (const b of ((budgetRes as any).data ?? []) as any[]) budgets.set(b.slot, Number(b.price_per_serving));
  return {
    menu, meals, dishes, dishById: new Map(dishes.map((d) => [d.id, d])), ingredients,
    ingById: new Map(ingredients.map((i) => [i.id, i])), price, supplier, offers, budgets, showCost,
  };
}

/** Tổng nguyên liệu cần cho các bữa (định lượng 1 suất × số suất) */
export function ingredientTotals(meals: Meal[], data: Pick<WeekData, "dishById" | "ingById">) {
  const tot = new Map<string, number>();
  for (const m of meals) {
    for (const id of m.dishIds) {
      for (const l of data.dishById.get(id)?.dish_ingredients ?? []) {
        tot.set(l.ingredient_id, (tot.get(l.ingredient_id) ?? 0) + l.qty * (m.servings || 0));
      }
    }
  }
  return [...tot.entries()]
    .map(([id, qty]) => ({ ing: data.ingById.get(id)!, qty }))
    .filter((x) => x.ing && x.qty > 0)
    .sort((a, b) => (a.ing.category ?? "").localeCompare(b.ing.category ?? "", "vi") || a.ing.name.localeCompare(b.ing.name, "vi"));
}
