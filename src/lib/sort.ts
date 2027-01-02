import { sortOrder } from "./table-sort";

export type Sort = { key: string; dir: "asc" | "desc"; column: string; ascending: boolean };

/** Chỉ nhận cột có trong danh sách cho phép; giá trị lạ trên URL thì về mặc định. */
export function parseSort(sp: { sort?: string; dir?: string }, columns: Record<string, string>, fallback: { key: string; dir: "asc" | "desc" }): Sort {
  const known = !!sp.sort && Object.hasOwn(columns, sp.sort);
  const key = known ? sp.sort! : fallback.key;
  const dir = known ? (sp.dir === "desc" ? "desc" : "asc") : fallback.dir;
  return { key, dir, column: columns[key], ascending: dir === "asc" };
}

/**
 * Lấy một trang đã sắp xếp. Khi cột không xếp được bằng SQL (tên người: xếp theo chữ cuối; lớp của học sinh),
 * truyền `local`: đọc hết danh sách đã lọc theo từng 1000 dòng (giới hạn của API), xếp ở máy chủ rồi cắt trang.
 */
export async function sortedPage<T = any>(
  query: any, sort: Sort, page: number, size: number, local?: { value: (row: T) => string | null | undefined; names?: boolean },
  /** Cột xét thêm khi bằng nhau, mới nhất trước */
  newestBy?: string,
): Promise<{ data: T[] | null; count: number | null; error: any }> {
  const from = (page - 1) * size;
  const tie = (q: any) => (newestBy ? q.order(newestBy, { ascending: false }) : q).order("id");
  if (!local) return tie(query.order(sort.column, { ascending: sort.ascending, nullsFirst: false })).range(from, from + size - 1);
  const ordered = tie(query);
  const rows: T[] = [];
  let total = 0;
  do {
    const r = await ordered.range(rows.length, rows.length + 999);
    if (r.error) return { data: null, count: null, error: r.error };
    total = r.count ?? 0;
    if (!r.data?.length) break;
    rows.push(...r.data);
  } while (rows.length < total);
  const order = sortOrder(rows.map((x) => local.value(x) ?? ""), sort.dir, local.names);
  return { data: order.slice(from, from + size).map((i) => rows[i]), count: total, error: null };
}
