import Link from "next/link";
import clsx from "clsx";
import { ExternalLink, Printer } from "lucide-react";
import { requireModule } from "@/lib/auth";
import { can, PERMS } from "@/lib/roles";
import { addDays, fmtDate, fmtDateTime, mondayOf, todayVN, WEEKDAYS } from "@/lib/format";
import { PUBLIC_SITE } from "@/lib/admissions";
import {
  canEditCost, canEditMenu, DISH_CATEGORIES, dishCost, fmtAmount, fmtMoney, FOOD_CATEGORIES, FOOD_UNITS, lineCost, priceBasisLabel, SLOTS,
} from "@/lib/menus";
import { ingredientTotals, loadWeek } from "@/lib/menus-data";
import { ActionButton, ActionForm, SubmitButton } from "@/components/forms";
import { MealSheet } from "@/components/meal-sheet";
import { Alert, Badge, Card, EmptyState, PageHeader, TableWrap, btn } from "@/components/ui";
import { copyPrevWeek, deleteDish, deleteIngredient, saveBudgets, saveDish, saveIngredient, saveWeek } from "./actions";
import { DishForm } from "./dish-form";
import { SupplierList } from "./supplier-list";
import { WeekPlanner } from "./week-planner";

type Tab = "bua-an" | "lap" | "mon" | "nguyen-lieu" | "chi-phi";

export default async function MenusPage({ searchParams }: { searchParams: Promise<{ w?: string; tab?: string; cat?: string }> }) {
  const sp = await searchParams;
  const ctx = await requireModule("menus");
  const week = mondayOf(sp.w && /^\d{4}-\d{2}-\d{2}$/.test(sp.w) ? sp.w : todayVN());
  const edit = canEditMenu(ctx);
  const editCost = canEditCost(ctx);
  const publish = can(ctx.role, PERMS.publishMenus);
  const data = await loadWeek(ctx, week);
  const showCost = data.showCost;

  const tabs: { key: Tab; label: string; show: boolean }[] = [
    { key: "bua-an", label: "Bữa ăn & phiếu", show: true },
    { key: "lap", label: "Lập thực đơn tuần", show: edit },
    { key: "mon", label: "Món ăn (menu)", show: true },
    { key: "nguyen-lieu", label: showCost ? "Nguyên liệu & giá" : "Nguyên liệu", show: true },
    { key: "chi-phi", label: "Chi phí suất ăn", show: showCost },
  ];
  const tab: Tab = tabs.find((t) => t.key === sp.tab && t.show)?.key ?? "bua-an";
  const href = (t: Tab, w = week) => `/menus?tab=${t}${t === "mon" || t === "nguyen-lieu" ? "" : `&w=${w}`}`;
  const m = data.menu;
  const days = WEEKDAYS.map((d, i) => ({ ...d, date: fmtDate(addDays(week, i)) }));

  const weekNav = (
    <div className="mb-4 flex flex-wrap items-center gap-2">
      <Link className={btn("secondary")} href={href(tab, addDays(week, -7))}>‹ Tuần trước</Link>
      <Link className={btn("secondary")} href={href(tab, mondayOf(todayVN()))}>Tuần này</Link>
      <Link className={btn("secondary")} href={href(tab, addDays(week, 7))}>Tuần sau ›</Link>
      <h2 className="ml-1 font-semibold">{fmtDate(week)} – {fmtDate(addDays(week, 5))}</h2>
      {m && <Badge tone={m.status === "published" ? "success" : "warning"}>{m.status === "published" ? "✓ Đã phát hành" : "● Bản nháp"}</Badge>}
      {m?.published_at && <span className="text-xs text-muted">Phát hành {fmtDateTime(m.published_at)} bởi {m.publisher?.full_name ?? "—"}</span>}
    </div>
  );

  // Giá thành 1 suất của từng món (chỉ khi xem được chi phí)
  const costOf = new Map(data.dishes.map((d) => [d.id, dishCost(d, data.ingById, data.price)]));

  const supplierNames = [...new Set([...data.offers.values()].flat().map((o) => o.supplier))].sort((a, b) => a.localeCompare(b, "vi"));

  return (
    <>
      <PageHeader
        title="Thực đơn bán trú"
        description="Món ăn có ảnh và định lượng, thực đơn tuần theo ngày và bữa, phiếu thực đơn để in và gửi."
        actions={<>
          <a href={`/phieu-thuc-don?w=${week}`} target="_blank" rel="noreferrer" className={btn("primary")}><Printer className="h-4 w-4" /> Xuất phiếu tuần</a>
          <a href={`${PUBLIC_SITE}/thuc-don`} target="_blank" rel="noreferrer" className={btn("secondary")}><ExternalLink className="h-4 w-4" /> Xem trên website</a>
        </>}
      />
      <nav className="mb-5 flex gap-1 overflow-x-auto border-b border-line">
        {tabs.filter((t) => t.show).map((t) => (
          <Link key={t.key} href={href(t.key)} aria-current={tab === t.key ? "page" : undefined}
            className={clsx("-mb-px whitespace-nowrap border-b-2 px-3 py-2 text-sm font-medium", tab === t.key ? "border-brand text-brand-dark" : "border-transparent text-muted hover:text-ink")}>
            {t.label}
          </Link>
        ))}
      </nav>

      {tab === "bua-an" && (
        <>
          {weekNav}
          {!m ? <Card><EmptyState title="Chưa có thực đơn tuần này" action={edit ? <Link href={href("lap")} className={btn()}>Lập thực đơn</Link> : undefined} /></Card> : (
            <Card title="Phiếu thực đơn tuần" actions={<a href={`/phieu-thuc-don?w=${week}`} target="_blank" rel="noreferrer" className={btn("secondary")}><Printer className="h-4 w-4" /> Xuất phiếu (in, lưu PDF)</a>}>
              <MealSheet week={week} data={data} />
              {m.note && <p className="mt-3 text-sm"><span className="font-medium">Ghi chú:</span> {m.note}</p>}
              <p className="mt-3 text-xs text-muted">Phiếu không có giá. Chi phí chỉ hiện ở mục &quot;Chi phí suất ăn&quot; cho Chủ đầu tư, Kế toán và Bếp.</p>
            </Card>
          )}
        </>
      )}

      {tab === "lap" && edit && (
        <>
          {weekNav}
          {!data.dishes.length ? (
            <Alert tone="warning">Chưa có món ăn nào. Vào thẻ <Link href={href("mon")} className="link">Món ăn (menu)</Link> để thêm món, ảnh và định lượng trước.</Alert>
          ) : (
            <Card title="Lập thực đơn theo ngày và bữa" actions={
              <ActionButton action={copyPrevWeek} fields={{ week_start: week, from_week: addDays(week, -7) }} variant="ghost" confirm="Thay thực đơn tuần này bằng bản sao của tuần trước?">Sao chép tuần trước</ActionButton>
            }>
              <WeekPlanner
                key={week + (m?.updated_at ?? "")}
                action={saveWeek}
                week={week}
                days={days}
                slots={SLOTS.map((s) => ({ key: s.key, label: s.label }))}
                dishes={data.dishes.map((d) => ({
                  id: d.id, name: d.name, category: d.category, image_url: d.image_url, is_active: d.is_active,
                  cost: showCost ? costOf.get(d.id)!.sum : null, missing: showCost ? costOf.get(d.id)!.missing : 0,
                }))}
                initial={Object.fromEntries(data.meals.map((x) => [`${x.day}_${x.slot}`, { dishes: x.dishIds, servings: x.servings, note: x.note ?? undefined }]))}
                note={m?.note ?? ""}
                canPublish={publish}
                showCost={showCost}
                budgets={Object.fromEntries(data.budgets)}
              />
              {!publish && <p className="mt-2 text-xs text-muted">Ban Giám hiệu phát hành thực đơn thì thực đơn mới hiện cho phụ huynh trên website.</p>}
            </Card>
          )}
        </>
      )}

      {tab === "mon" && (
        <div className="space-y-4">
          {edit && (
            <Card title="Thêm món ăn">
              <details>
                <summary className="cursor-pointer font-medium text-brand-dark">+ Món mới (ảnh, nhóm món, định lượng)</summary>
                <div className="mt-3">
                  <DishForm action={saveDish} ingredients={data.ingredients.filter((i) => i.is_active).map((i) => ({ ...i, price: data.price.get(i.id) ?? null }))} categories={DISH_CATEGORIES} showCost={showCost} />
                </div>
              </details>
            </Card>
          )}
          <div className="flex flex-wrap gap-2 text-sm">
            {["", ...DISH_CATEGORIES.filter((c) => data.dishes.some((d) => d.category === c))].map((c) => (
              <Link key={c || "all"} href={c ? `/menus?tab=mon&cat=${encodeURIComponent(c)}` : "/menus?tab=mon"}
                className={clsx("rounded-md px-3 py-1 font-medium", (sp.cat ?? "") === c ? "bg-brand text-white" : "bg-page text-muted hover:text-ink")}>{c || `Tất cả (${data.dishes.length})`}</Link>
            ))}
          </div>
          {!data.dishes.length ? <Card><EmptyState title="Chưa có món ăn" description="Thêm món kèm ảnh và định lượng để lập thực đơn và tính chi phí." /></Card> : (
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {data.dishes.filter((d) => !sp.cat || d.category === sp.cat).map((d) => {
                const c = costOf.get(d.id)!;
                return (
                  <div key={d.id} className={clsx("overflow-hidden rounded-xl border border-line bg-surface", !d.is_active && "opacity-60")}>
                    {d.image_url ? <img src={d.image_url} alt={d.name} className="aspect-[4/3] w-full object-cover" /> : <div className="flex aspect-[4/3] items-center justify-center bg-page text-sm text-muted">Chưa có ảnh</div>}
                    <div className="space-y-1 p-3">
                      <div className="flex items-start justify-between gap-2">
                        <p className="font-semibold text-ink">{d.name}</p>
                        <Badge>{d.category}</Badge>
                      </div>
                      {d.dish_ingredients.length ? (
                        <p className="text-xs text-muted">{d.dish_ingredients.map((l) => { const i = data.ingById.get(l.ingredient_id); return i ? `${i.name} ${fmtAmount(l.qty, i.unit)}` : null; }).filter(Boolean).join(" · ")}</p>
                      ) : <p className="text-xs text-warning">Chưa nhập định lượng</p>}
                      <p className="text-xs text-muted">{d.kcal ? `${d.kcal} kcal · ` : ""}{d.is_active ? "Đang dùng" : "Ngừng dùng"}</p>
                      {showCost && <p className="text-sm font-semibold text-brand-dark">{fmtMoney(c.sum)}/suất{c.missing ? <span className="font-normal text-warning"> · thiếu giá {c.missing}</span> : null}</p>}
                      {edit && (
                        <details className="pt-1">
                          <summary className="cursor-pointer text-sm text-brand-dark">Sửa món</summary>
                          <div className="mt-2">
                            <DishForm action={saveDish} dish={{ ...d, lines: d.dish_ingredients }}
                              ingredients={data.ingredients.filter((i) => i.is_active || d.dish_ingredients.some((l) => l.ingredient_id === i.id)).map((i) => ({ ...i, price: data.price.get(i.id) ?? null }))}
                              categories={DISH_CATEGORIES} showCost={showCost} />
                            <div className="mt-2"><ActionButton action={deleteDish} fields={{ id: d.id }} variant="ghost" confirm={`Xóa món "${d.name}"?`}>Xóa món</ActionButton></div>
                          </div>
                        </details>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {tab === "nguyen-lieu" && (
        <div className="space-y-4">
          {showCost ? (
            <Alert tone="info">Đơn giá nhập theo kg (nguyên liệu tính bằng g), theo lít (ml) hoặc theo từng quả, cái, hộp. Mỗi nguyên liệu có thể có nhiều nhà cung cấp; đổi nhà cung cấp chỉ đổi giá, định lượng món giữ nguyên. Giá chỉ Chủ đầu tư, Kế toán và Bếp xem được{editCost ? "" : "; tài khoản của anh chị chỉ xem"}.</Alert>
          ) : (
            <Alert tone="info">Danh sách nguyên liệu dùng để ghi định lượng món ăn.</Alert>
          )}
          {(edit || editCost) && (
            <Card title="Thêm nguyên liệu">
              <ActionForm action={saveIngredient} resetOnSuccess className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
                <label className="block lg:col-span-2"><span className="label">Tên nguyên liệu *</span><input name="name" required className="input" /></label>
                <label className="block"><span className="label">Đơn vị định lượng</span><select name="unit" className="input">{FOOD_UNITS.map((u) => <option key={u}>{u}</option>)}</select></label>
                <label className="block"><span className="label">Nhóm</span><select name="category" className="input">{FOOD_CATEGORIES.map((u) => <option key={u}>{u}</option>)}</select></label>
                {editCost && <label className="block"><span className="label">Đơn giá (đ / kg, lít hoặc đơn vị)</span><input name="unit_price" inputMode="numeric" className="input" /></label>}
                {editCost && <label className="block"><span className="label">Nhà cung cấp</span><input name="supplier" list="ds-nha-cung-cap" className="input" /></label>}
                <div className="sm:col-span-2 lg:col-span-6"><SubmitButton>Thêm</SubmitButton></div>
              </ActionForm>
            </Card>
          )}
          <datalist id="ds-nha-cung-cap">{supplierNames.map((n) => <option key={n} value={n} />)}</datalist>
          <Card title={`Nguyên liệu (${data.ingredients.length})`}>
            <TableWrap>
              <table className="w-full min-w-[640px] text-sm">
                <thead className="text-left text-xs text-muted">
                  <tr><th className="p-2">Tên</th><th className="p-2">Nhóm</th><th className="p-2">Đơn vị</th>{showCost && <><th className="p-2">Giá đang dùng</th><th className="p-2">Nhà cung cấp</th></>}<th className="p-2"></th></tr>
                </thead>
                <tbody>
                  {data.ingredients.map((i) => (
                    <tr key={i.id} className={clsx("border-t border-line align-top", !i.is_active && "opacity-60")}>
                      <td className="p-2 font-medium">{i.name}</td>
                      <td className="p-2">{i.category ?? "—"}</td>
                      <td className="p-2">{i.unit}</td>
                      {showCost && <><td className="p-2">{data.price.has(i.id) ? `${fmtMoney(data.price.get(i.id))}/${priceBasisLabel(i.unit)}` : <span className="text-warning">chưa có giá</span>}</td><td className="p-2"><SupplierList ingredient={i} offers={data.offers.get(i.id) ?? []} current={data.supplier.get(i.id) ?? null} edit={editCost} /></td></>}
                      <td className="p-2 text-right">
                        {(edit || editCost) && (
                          <details className="text-left">
                            <summary className="cursor-pointer text-brand-dark">Sửa</summary>
                            <ActionForm action={saveIngredient} className="mt-2 grid min-w-[280px] gap-2">
                              <input type="hidden" name="id" value={i.id} />
                              <input name="name" defaultValue={i.name} className="input" aria-label="Tên" />
                              <select name="unit" defaultValue={i.unit} className="input" aria-label="Đơn vị">{FOOD_UNITS.map((u) => <option key={u}>{u}</option>)}</select>
                              <select name="category" defaultValue={i.category ?? "Khác"} className="input" aria-label="Nhóm">{FOOD_CATEGORIES.map((u) => <option key={u}>{u}</option>)}</select>
                              <input name="note" defaultValue={i.note ?? ""} placeholder="Ghi chú, tên gọi khác" maxLength={500} className="input" aria-label="Ghi chú" />
                              <select name="is_active" defaultValue={i.is_active ? "1" : "0"} className="input" aria-label="Trạng thái"><option value="1">Đang dùng</option><option value="0">Ngừng dùng</option></select>
                              <SubmitButton variant="secondary">Lưu</SubmitButton>
                            </ActionForm>
                            {edit && <div className="mt-1"><ActionButton action={deleteIngredient} fields={{ id: i.id }} variant="ghost" confirm={`Xóa nguyên liệu "${i.name}"?`}>Xóa</ActionButton></div>}
                          </details>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </TableWrap>
          </Card>
        </div>
      )}

      {tab === "chi-phi" && showCost && (() => {
        const meals = data.meals.filter((x) => x.dishIds.length);
        const rows = SLOTS.map((s) => {
          const cells = WEEKDAYS.map((d) => {
            const mm = meals.find((x) => x.day === d.key && x.slot === s.key);
            if (!mm) return null;
            let per = 0; let missing = 0;
            for (const id of mm.dishIds) { const c = costOf.get(id); if (c) { per += c.sum; missing += c.missing; } }
            return { per, missing, servings: mm.servings, total: per * mm.servings };
          });
          return { s, cells };
        }).filter((r) => r.cells.some(Boolean));
        const dayTotal = WEEKDAYS.map((_, i) => rows.reduce((t, r) => t + (r.cells[i]?.total ?? 0), 0));
        const weekTotal = dayTotal.reduce((a, b) => a + b, 0);
        const servingsTotal = meals.reduce((t, x) => t + x.servings, 0);
        const revenue = meals.reduce((t, x) => t + (data.budgets.get(x.slot) ?? 0) * x.servings, 0);
        const totals = ingredientTotals(meals, data).map((x) => ({ ...x, cost: lineCost(x.qty, x.ing.unit, data.price.get(x.ing.id)) }));
        const anyMissing = rows.some((r) => r.cells.some((c) => c?.missing));
        return (
          <div className="space-y-4">
            {weekNav}
            <Alert tone="warning">Trang này có giá thành và chi phí: chỉ Chủ đầu tư, Kế toán, Bếp và Quản trị hệ thống thấy. Phiếu thực đơn và website không hiện các số này.</Alert>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {[["Chi phí thực phẩm cả tuần", fmtMoney(weekTotal)], ["Tổng số suất", servingsTotal.toLocaleString("vi-VN")], ["Bình quân mỗi suất", servingsTotal ? fmtMoney(weekTotal / servingsTotal) : "—"], ["Mức thu theo suất − chi phí", revenue ? fmtMoney(revenue - weekTotal) : "Chưa đặt mức thu"]].map(([k, v]) => (
                <div key={k} className="rounded-xl border border-line bg-surface p-4"><p className="text-xs text-muted">{k}</p><p className="mt-1 text-lg font-semibold text-ink">{v}</p></div>
              ))}
            </div>
            {anyMissing && <Alert tone="warning">Một số món còn nguyên liệu chưa có giá nên chi phí đang thấp hơn thực tế. Bổ sung giá ở thẻ Nguyên liệu &amp; giá.</Alert>}
            <Card title="Giá thành theo ngày và bữa">
              {!rows.length ? <EmptyState title="Tuần này chưa có thực đơn theo bữa" /> : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[860px] text-sm">
                    <thead><tr className="text-left text-xs text-muted"><th className="p-2">Bữa</th>{days.map((d) => <th key={d.key} className="p-2">{d.label}<span className="block font-normal">{d.date}</span></th>)}</tr></thead>
                    <tbody>
                      {rows.map(({ s, cells }) => (
                        <tr key={s.key} className="border-t border-line align-top">
                          <th className="p-2 text-left">{s.label}{data.budgets.get(s.key) ? <span className="block text-xs font-normal text-muted">Mức thu {fmtMoney(data.budgets.get(s.key))}</span> : null}</th>
                          {cells.map((c, i) => (
                            <td key={i} className="p-2">{c ? (<>
                              <p className={clsx("font-semibold", data.budgets.get(s.key) && c.per > data.budgets.get(s.key)! ? "text-danger" : "text-ink")}>{fmtMoney(c.per)}/suất</p>
                              <p className="text-xs text-muted">{c.servings} suất · {fmtMoney(c.total)}</p>
                              {c.missing ? <p className="text-xs text-warning">thiếu giá {c.missing}</p> : null}
                            </>) : <span className="text-muted">—</span>}</td>
                          ))}
                        </tr>
                      ))}
                      <tr className="border-t-2 border-line font-semibold"><td className="p-2">Cả ngày</td>{dayTotal.map((t, i) => <td key={i} className="p-2">{t ? fmtMoney(t) : "—"}</td>)}</tr>
                    </tbody>
                  </table>
                </div>
              )}
            </Card>
            <div className="grid gap-4 lg:grid-cols-2">
              <Card title="Nguyên liệu cần mua và chi phí">
                {!totals.length ? <EmptyState title="Chưa có số liệu" description="Cần có món, định lượng và số suất." /> : (
                  <TableWrap><table className="w-full text-sm">
                    <thead><tr className="text-left text-xs text-muted"><th className="p-1.5">Nguyên liệu</th><th className="p-1.5 text-right">Số lượng</th><th className="p-1.5 text-right">Thành tiền</th></tr></thead>
                    <tbody>
                      {totals.map((x) => (
                        <tr key={x.ing.id} className="border-t border-line"><td className="p-1.5">{x.ing.name}</td><td className="p-1.5 text-right">{fmtAmount(x.qty, x.ing.unit)}</td><td className="p-1.5 text-right">{x.cost == null ? <span className="text-warning">chưa có giá</span> : fmtMoney(x.cost)}</td></tr>
                      ))}
                    </tbody>
                  </table></TableWrap>
                )}
              </Card>
              <Card title="Mức thu mỗi suất (để so với chi phí)">
                {editCost ? (
                  <ActionForm action={saveBudgets} className="grid gap-3 sm:grid-cols-3">
                    {SLOTS.map((s) => (
                      <label key={s.key} className="block"><span className="label">{s.label} (đ/suất)</span><input name={s.key} inputMode="numeric" defaultValue={data.budgets.get(s.key) ?? ""} className="input" /></label>
                    ))}
                    <div className="sm:col-span-3"><SubmitButton variant="secondary">Lưu mức thu</SubmitButton></div>
                  </ActionForm>
                ) : (
                  <ul className="space-y-1 text-sm">{SLOTS.map((s) => <li key={s.key}>{s.label}: {data.budgets.has(s.key) ? fmtMoney(data.budgets.get(s.key)) : "chưa đặt"}</li>)}</ul>
                )}
              </Card>
            </div>
          </div>
        );
      })()}
    </>
  );
}
