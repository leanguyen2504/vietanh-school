"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { dbError, guardModule, isErr, type ActionState, type Ctx } from "@/lib/auth";
import { WEEKDAYS, mondayOf } from "@/lib/format";
import { canEditCost, canEditMenu, DISH_CATEGORIES, FOOD_UNITS, SLOTS } from "@/lib/menus";

const UUID = /^[0-9a-f-]{36}$/i;
const NO_RIGHT: ActionState = { error: "Bạn không có quyền thực hiện thao tác này." };

async function editor(): Promise<Ctx | ActionState> {
  const ctx = await guardModule("menus");
  if (isErr(ctx)) return ctx;
  return canEditMenu(ctx) ? ctx : NO_RIGHT;
}

async function costEditor(): Promise<Ctx | ActionState> {
  const ctx = await guardModule("menus");
  if (isErr(ctx)) return ctx;
  return canEditCost(ctx) ? ctx : NO_RIGHT;
}

const done = (message: string): ActionState => {
  revalidatePath("/menus");
  return { ok: true, message };
};

// ---------------------------------------------------------------------
// Thực đơn tuần: ngày × bữa, mỗi bữa nhiều món + số suất
// ---------------------------------------------------------------------
const PlanSchema = z.record(
  z.string().regex(/^(mon|tue|wed|thu|fri|sat)_(sang|trua|chieu)$/),
  z.object({
    dishes: z.array(z.string().regex(UUID)).max(12),
    servings: z.number().int().min(0).max(5000).default(0),
    note: z.string().max(300).optional(),
  }),
);

export async function saveWeek(_: ActionState, fd: FormData): Promise<ActionState> {
  const ctx = await editor();
  if (isErr(ctx)) return ctx;
  const week = String(fd.get("week_start") ?? "");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(week) || mondayOf(week) !== week) return { error: "Tuần không hợp lệ." };
  let plan: z.infer<typeof PlanSchema>;
  try {
    const p = PlanSchema.safeParse(JSON.parse(String(fd.get("plan") ?? "{}")));
    if (!p.success) return { error: "Dữ liệu thực đơn không hợp lệ." };
    plan = p.data;
  } catch {
    return { error: "Dữ liệu thực đơn không hợp lệ." };
  }

  // Tên món để ghi kèm dạng chữ (trợ lý tra cứu, thực đơn cũ vẫn đọc cột items)
  const ids = [...new Set(Object.values(plan).flatMap((c) => c.dishes))];
  const names = new Map<string, string>();
  if (ids.length) {
    const { data } = await ctx.supabase.from("dishes").select("id, name").in("id", ids);
    for (const d of data ?? []) names.set(d.id, d.name);
  }
  const items: Record<string, string> = {};
  for (const d of WEEKDAYS) {
    const lines = SLOTS.map((s) => {
      const c = plan[`${d.key}_${s.key}`];
      const list = (c?.dishes ?? []).map((id) => names.get(id)).filter(Boolean);
      return list.length ? `${s.label}: ${list.join(", ")}` : "";
    }).filter(Boolean);
    if (lines.length) items[d.key] = lines.join("\n").slice(0, 500);
  }

  const publish = fd.get("intent") === "publish";
  const row: any = { week_start: week, items, note: String(fd.get("note") ?? "").trim().slice(0, 500) || null };
  if (publish) row.status = "published";
  const { data: menu, error } = await ctx.supabase.from("menus").upsert(row, { onConflict: "week_start" }).select("id").single();
  if (error || !menu) return { error: dbError(error) };

  const { error: delErr } = await ctx.supabase.from("menu_meals").delete().eq("menu_id", menu.id);
  if (delErr) return { error: dbError(delErr) };
  const cells = Object.entries(plan).filter(([, c]) => c.dishes.length || c.servings);
  if (cells.length) {
    const { data: meals, error: mErr } = await ctx.supabase
      .from("menu_meals")
      .insert(cells.map(([k, c]) => {
        const [day, slot] = k.split("_");
        return { menu_id: menu.id, day, slot, servings: c.servings, note: c.note?.trim() || null };
      }))
      .select("id, day, slot");
    if (mErr) return { error: dbError(mErr) };
    const links = (meals ?? []).flatMap((m) =>
      [...new Set(plan[`${m.day}_${m.slot}`]?.dishes ?? [])].map((dish_id, i) => ({ meal_id: m.id, dish_id, sort_order: i })));
    if (links.length) {
      const { error: lErr } = await ctx.supabase.from("menu_meal_dishes").insert(links);
      if (lErr) return { error: dbError(lErr) };
    }
  }
  revalidatePath("/menus/phieu");
  return done(publish ? "Đã lưu và phát hành thực đơn. Thực đơn hiện trên website sau khoảng 1 phút." : "Đã lưu thực đơn (chưa phát hành).");
}

/** Sao chép thực đơn tuần trước sang tuần đang xem (chưa phát hành) */
export async function copyPrevWeek(_: ActionState, fd: FormData): Promise<ActionState> {
  const ctx = await editor();
  if (isErr(ctx)) return ctx;
  const week = String(fd.get("week_start") ?? "");
  const from = String(fd.get("from_week") ?? "");
  if (![week, from].every((w) => /^\d{4}-\d{2}-\d{2}$/.test(w) && mondayOf(w) === w)) return { error: "Tuần không hợp lệ." };
  const { data: src } = await ctx.supabase.from("menus").select("id, items, note, menu_meals(day, slot, servings, note, menu_meal_dishes(dish_id, sort_order))").eq("week_start", from).maybeSingle();
  if (!src) return { error: "Tuần trước chưa có thực đơn để sao chép." };
  const { data: menu, error } = await ctx.supabase.from("menus").upsert({ week_start: week, items: src.items, note: src.note }, { onConflict: "week_start" }).select("id").single();
  if (error || !menu) return { error: dbError(error) };
  await ctx.supabase.from("menu_meals").delete().eq("menu_id", menu.id);
  for (const m of (src as any).menu_meals ?? []) {
    const { data: nm, error: e } = await ctx.supabase.from("menu_meals").insert({ menu_id: menu.id, day: m.day, slot: m.slot, servings: m.servings, note: m.note }).select("id").single();
    if (e || !nm) return { error: dbError(e) };
    const links = (m.menu_meal_dishes ?? []).map((x: any) => ({ meal_id: nm.id, dish_id: x.dish_id, sort_order: x.sort_order }));
    if (links.length) await ctx.supabase.from("menu_meal_dishes").insert(links);
  }
  return done("Đã sao chép thực đơn tuần trước. Kiểm tra lại rồi bấm Lưu.");
}

// ---------------------------------------------------------------------
// Món ăn: ảnh + định lượng nguyên liệu cho 1 suất
// ---------------------------------------------------------------------
const text = (max: number) => z.string().trim().max(max).optional().transform((v) => v || null);
const DishSchema = z.object({
  name: z.string().trim().min(1, "Nhập tên món").max(120),
  category: z.string().trim().max(40).default(DISH_CATEGORIES[1]),
  description: text(1000),
  image_url: z.string().trim().max(1000).optional().transform((v) => (v && /^https?:\/\//.test(v) ? v : null)),
  kcal: z.string().optional().transform((v) => (v && /^\d{1,4}$/.test(v) ? Number(v) : null)),
  is_active: z.string().optional().transform((v) => v !== "0"),
});
const LinesSchema = z.array(z.object({ ingredient_id: z.string().regex(UUID), qty: z.number().positive().max(100000) })).max(40);

export async function saveDish(_: ActionState, fd: FormData): Promise<ActionState> {
  const ctx = await editor();
  if (isErr(ctx)) return ctx;
  const p = DishSchema.safeParse(Object.fromEntries(fd));
  if (!p.success) return { error: p.error.issues[0]?.message ?? "Dữ liệu không hợp lệ" };
  let lines: z.infer<typeof LinesSchema>;
  try {
    const l = LinesSchema.safeParse(JSON.parse(String(fd.get("lines") ?? "[]")));
    if (!l.success) return { error: "Định lượng không hợp lệ: mỗi dòng cần chọn nguyên liệu và nhập số lượng lớn hơn 0." };
    lines = l.data;
  } catch {
    return { error: "Định lượng không hợp lệ." };
  }
  const id = String(fd.get("id") ?? "");
  const res = id && UUID.test(id)
    ? await ctx.supabase.from("dishes").update(p.data).eq("id", id).select("id").single()
    : await ctx.supabase.from("dishes").insert(p.data).select("id").single();
  if (res.error || !res.data) return { error: dbError(res.error) };
  const dishId = res.data.id;
  const { error: dErr } = await ctx.supabase.from("dish_ingredients").delete().eq("dish_id", dishId);
  if (dErr) return { error: dbError(dErr) };
  const uniq = new Map(lines.map((l, i) => [l.ingredient_id, { dish_id: dishId, ingredient_id: l.ingredient_id, qty: l.qty, sort_order: i }]));
  if (uniq.size) {
    const { error: iErr } = await ctx.supabase.from("dish_ingredients").insert([...uniq.values()]);
    if (iErr) return { error: dbError(iErr) };
  }
  revalidatePath("/menus/phieu");
  return done(id ? "Đã lưu món." : "Đã thêm món.");
}

export async function deleteDish(_: ActionState, fd: FormData): Promise<ActionState> {
  const ctx = await editor();
  if (isErr(ctx)) return ctx;
  const id = String(fd.get("id") ?? "");
  const { error, count } = await ctx.supabase.from("dishes").delete({ count: "exact" }).eq("id", id);
  if (error?.code === "23503") return { error: "Món đang có trong thực đơn một tuần nào đó. Hãy chọn \"Ngừng dùng\" thay vì xóa." };
  if (error) return { error: dbError(error) };
  if (!count) return NO_RIGHT;
  return done("Đã xóa món.");
}

// ---------------------------------------------------------------------
// Nguyên liệu và giá (giá chỉ Chủ đầu tư, Kế toán, Bếp sửa được)
// ---------------------------------------------------------------------
const IngSchema = z.object({
  name: z.string().trim().min(1, "Nhập tên nguyên liệu").max(120),
  unit: z.enum(FOOD_UNITS as [string, ...string[]]).default("g"),
  category: text(60),
  note: text(500),
  is_active: z.string().optional().transform((v) => v !== "0"),
});

export async function saveIngredient(_: ActionState, fd: FormData): Promise<ActionState> {
  const ctx = await guardModule("menus");
  if (isErr(ctx)) return ctx;
  if (!canEditMenu(ctx) && !canEditCost(ctx)) return NO_RIGHT;
  const p = IngSchema.safeParse(Object.fromEntries(fd));
  if (!p.success) return { error: p.error.issues[0]?.message ?? "Dữ liệu không hợp lệ" };
  const id = String(fd.get("id") ?? "");
  const res = id && UUID.test(id)
    ? await ctx.supabase.from("food_ingredients").update(p.data).eq("id", id).select("id").single()
    : await ctx.supabase.from("food_ingredients").insert(p.data).select("id").single();
  if (res.error || !res.data) return { error: dbError(res.error) };

  const raw = String(fd.get("unit_price") ?? "").replace(/[.\s,đ]/g, "");
  if (canEditCost(ctx) && fd.has("unit_price")) {
    if (raw === "") {
      await ctx.supabase.from("food_prices").delete().eq("ingredient_id", res.data.id);
    } else {
      if (!/^\d{1,10}$/.test(raw)) return { error: "Đơn giá chỉ gồm chữ số (đồng)." };
      const { error } = await ctx.supabase.from("food_prices").upsert({
        ingredient_id: res.data.id, unit_price: Number(raw), supplier: String(fd.get("supplier") ?? "").trim().slice(0, 120) || null, updated_by: ctx.userId,
      });
      if (error) return { error: dbError(error) };
    }
  }
  return done(id ? "Đã lưu nguyên liệu." : "Đã thêm nguyên liệu.");
}

export async function deleteIngredient(_: ActionState, fd: FormData): Promise<ActionState> {
  const ctx = await editor();
  if (isErr(ctx)) return ctx;
  const { error, count } = await ctx.supabase.from("food_ingredients").delete({ count: "exact" }).eq("id", String(fd.get("id") ?? ""));
  if (error?.code === "23503") return { error: "Nguyên liệu đang dùng trong định lượng của món. Hãy chọn \"Ngừng dùng\" thay vì xóa." };
  if (error) return { error: dbError(error) };
  if (!count) return NO_RIGHT;
  return done("Đã xóa nguyên liệu.");
}

// ---------------------------------------------------------------------
// Nhà cung cấp: mỗi nguyên liệu nhiều nơi bán; food_prices giữ giá đang dùng để tính chi phí
// ---------------------------------------------------------------------
const OfferSchema = z.object({
  ingredient_id: z.string().regex(UUID, "Nguyên liệu không hợp lệ."),
  supplier: z.string().trim().min(1, "Nhập tên nhà cung cấp.").max(120),
  unit_price: z.string().transform((v) => v.replace(/[.\s,đ]/g, "")).pipe(z.string().regex(/^\d{1,10}$/, "Đơn giá chỉ gồm chữ số (đồng).")).transform(Number),
  price_date: z.string().optional().transform((v) => (v && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : null)),
  source: text(200),
});

/** Thêm nhà cung cấp hoặc cập nhật giá của nhà cung cấp đã có */
export async function saveSupplierPrice(_: ActionState, fd: FormData): Promise<ActionState> {
  const ctx = await costEditor();
  if (isErr(ctx)) return ctx;
  const p = OfferSchema.safeParse(Object.fromEntries(fd));
  if (!p.success) return { error: p.error.issues[0]?.message ?? "Dữ liệu không hợp lệ" };
  const o = p.data;
  const { error } = await ctx.supabase.from("food_supplier_prices").upsert({ ...o, updated_by: ctx.userId });
  if (error) return { error: dbError(error) };
  const { data: cur, error: cErr } = await ctx.supabase.from("food_prices").select("supplier").eq("ingredient_id", o.ingredient_id).maybeSingle();
  if (cErr) return { error: dbError(cErr) };
  if (!cur || cur.supplier === o.supplier || fd.get("use") === "1") {
    const { error: uErr } = await ctx.supabase.from("food_prices").upsert({ ingredient_id: o.ingredient_id, supplier: o.supplier, unit_price: o.unit_price, updated_by: ctx.userId });
    if (uErr) return { error: dbError(uErr) };
  }
  return done("Đã lưu giá của nhà cung cấp.");
}

/** Chọn nhà cung cấp đang dùng: chỉ đổi giá tính chi phí, định lượng món giữ nguyên */
export async function chooseSupplier(_: ActionState, fd: FormData): Promise<ActionState> {
  const ctx = await costEditor();
  if (isErr(ctx)) return ctx;
  const { data: o, error } = await ctx.supabase.from("food_supplier_prices").select("ingredient_id, supplier, unit_price")
    .eq("ingredient_id", String(fd.get("ingredient_id") ?? "")).eq("supplier", String(fd.get("supplier") ?? "")).maybeSingle();
  if (error) return { error: dbError(error) };
  if (!o) return { error: "Không tìm thấy giá của nhà cung cấp này." };
  const { error: uErr } = await ctx.supabase.from("food_prices").upsert({ ...o, updated_by: ctx.userId });
  if (uErr) return { error: dbError(uErr) };
  return done(`Đã chuyển sang ${o.supplier}.`);
}

export async function deleteSupplierPrice(_: ActionState, fd: FormData): Promise<ActionState> {
  const ctx = await costEditor();
  if (isErr(ctx)) return ctx;
  const id = String(fd.get("ingredient_id") ?? "");
  const supplier = String(fd.get("supplier") ?? "");
  const { data: cur, error: cErr } = await ctx.supabase.from("food_prices").select("supplier").eq("ingredient_id", id).maybeSingle();
  if (cErr) return { error: dbError(cErr) };
  if (cur?.supplier === supplier) return { error: "Đây là nhà cung cấp đang dùng. Hãy chọn nhà cung cấp khác trước khi xóa." };
  const { error, count } = await ctx.supabase.from("food_supplier_prices").delete({ count: "exact" }).eq("ingredient_id", id).eq("supplier", supplier);
  if (error) return { error: dbError(error) };
  if (!count) return NO_RIGHT;
  return done("Đã xóa nhà cung cấp khỏi nguyên liệu.");
}

/** Mức thu mỗi suất theo bữa, để so với chi phí thực phẩm */
export async function saveBudgets(_: ActionState, fd: FormData): Promise<ActionState> {
  const ctx = await costEditor();
  if (isErr(ctx)) return ctx;
  for (const s of SLOTS) {
    const raw = String(fd.get(s.key) ?? "").replace(/[.\s,đ]/g, "");
    if (raw === "") {
      await ctx.supabase.from("meal_budgets").delete().eq("slot", s.key);
      continue;
    }
    if (!/^\d{1,9}$/.test(raw)) return { error: `Mức thu ${s.label} chỉ gồm chữ số.` };
    const { error } = await ctx.supabase.from("meal_budgets").upsert({ slot: s.key, price_per_serving: Number(raw), updated_by: ctx.userId });
    if (error) return { error: dbError(error) };
  }
  return done("Đã lưu mức thu mỗi suất.");
}
