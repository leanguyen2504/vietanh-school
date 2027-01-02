export type Sort = { key: string; dir: "asc" | "desc"; column: string; ascending: boolean };

/** Chỉ nhận cột có trong danh sách cho phép; giá trị lạ trên URL thì về mặc định. */
export function parseSort(sp: { sort?: string; dir?: string }, columns: Record<string, string>, fallback: { key: string; dir: "asc" | "desc" }): Sort {
  const known = !!sp.sort && Object.hasOwn(columns, sp.sort);
  const key = known ? sp.sort! : fallback.key;
  const dir = known ? (sp.dir === "desc" ? "desc" : "asc") : fallback.dir;
  return { key, dir, column: columns[key], ascending: dir === "asc" };
}
