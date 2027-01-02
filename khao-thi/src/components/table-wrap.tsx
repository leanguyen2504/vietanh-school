"use client";

import { useCallback, useEffect, useRef } from "react";
import { sortOrder } from "@/lib/table-sort";

const cellText = (c?: Element | null) => {
  const input = c?.querySelector<HTMLInputElement | HTMLSelectElement>("select, input:not([type=hidden])");
  if (input instanceof HTMLSelectElement) return input.selectedOptions[0]?.text ?? "";
  return input ? input.value : c?.textContent ?? "";
};

/**
 * Bảng có cuộn ngang trên điện thoại; bấm tiêu đề cột để xếp A→Z, bấm lại để xếp Z→A.
 * Bảng có phân trang dùng SortTh (máy chủ sắp xếp toàn bộ danh sách) nên bỏ qua ở đây.
 */
export function TableWrap({ children }: { children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const sort = useRef<{ col: number; dir: "asc" | "desc" } | null>(null);

  const apply = useCallback(() => {
    const table = ref.current?.querySelector("table");
    const head = table?.tHead?.rows[0];
    const body = table?.tBodies[0];
    if (!head || !body || head.querySelector("[data-server-sort]")) return;
    const rows = Array.from(body.rows);
    const sortable = rows.length > 1 && !rows.some((r) => Array.from(r.cells).some((c) => c.colSpan > 1 || c.rowSpan > 1));
    Array.from(head.cells).forEach((th, i) => {
      const on = sortable && !!th.textContent?.trim() && th.textContent.trim() !== "Thao tác";
      th.toggleAttribute("data-sortable", on);
      if (!on) { th.removeAttribute("tabindex"); th.removeAttribute("aria-sort"); return; }
      th.tabIndex = 0;
      const dir = sort.current?.col === i ? sort.current.dir : null;
      th.setAttribute("aria-sort", dir === "asc" ? "ascending" : dir === "desc" ? "descending" : "none");
      th.title = dir === "asc" ? "Đang xếp A→Z. Bấm để xếp Z→A" : "Bấm để xếp A→Z";
    });
    if (!sortable || !sort.current) return;
    const { col, dir } = sort.current;
    body.append(...sortOrder(rows.map((r) => cellText(r.cells[col])), dir).map((i) => rows[i]));
  }, []);

  // Chạy sau mỗi lần dữ liệu đổi để giữ thứ tự đang chọn
  useEffect(apply);

  const toggle = (target: EventTarget) => {
    const th = (target as Element).closest?.("th[data-sortable]") as HTMLTableCellElement | null;
    if (!th || !ref.current?.contains(th)) return false;
    const col = th.cellIndex;
    sort.current = { col, dir: sort.current?.col === col && sort.current.dir === "asc" ? "desc" : "asc" };
    apply();
    return true;
  };

  return (
    <div
      ref={ref}
      className="-mx-4 overflow-x-auto px-4 [scrollbar-width:thin]"
      onClick={(e) => toggle(e.target)}
      onKeyDown={(e) => { if ((e.key === "Enter" || e.key === " ") && toggle(e.target)) e.preventDefault(); }}
    >
      {children}
    </div>
  );
}
