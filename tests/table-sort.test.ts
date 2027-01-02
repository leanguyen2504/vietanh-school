import { describe, expect, it } from "vitest";
import { isNameHeader, sortOrder } from "../src/lib/table-sort";
import { parseSort, sortedPage } from "../src/lib/sort";

const by = (v: string[], dir: "asc" | "desc" = "asc") => sortOrder(v, dir).map((i) => v[i]);

describe("sắp xếp bảng", () => {
  it("chữ tiếng Việt, Đ sau D", () => {
    expect(by(["Đào", "Bình", "Dương", "An"])).toEqual(["An", "Bình", "Dương", "Đào"]);
    expect(by(["An", "Đào", "Dương"], "desc")).toEqual(["Đào", "Dương", "An"]);
  });
  it("ngày, tiền và lớp xếp theo giá trị", () => {
    expect(by(["02/01/2027", "15/12/2026"])).toEqual(["15/12/2026", "02/01/2027"]);
    expect(by(["1.200.000 đ", "90.000 đ", "−5.000 đ"])).toEqual(["−5.000 đ", "90.000 đ", "1.200.000 đ"]);
    expect(by(["10A1", "9A1", "1A1"])).toEqual(["1A1", "9A1", "10A1"]);
  });
  it("ô trống luôn ở cuối", () => {
    expect(by(["—", "B", "A"])).toEqual(["A", "B", "—"]);
    expect(by(["—", "A", "B"], "desc")).toEqual(["B", "A", "—"]);
  });
  it("họ tên xếp theo tên, trùng tên mới xét họ", () => {
    const v = ["Nguyễn Văn Bình", "Đào Gia Khánh", "Trần An", "Đặng Ngọc Khánh", "Lê Đức"];
    expect(sortOrder(v, "asc", true).map((i) => v[i])).toEqual(["Trần An", "Nguyễn Văn Bình", "Lê Đức", "Đào Gia Khánh", "Đặng Ngọc Khánh"]);
    expect(sortOrder(v, "desc", true).map((i) => v[i])[4]).toBe("Trần An");
    expect(["Họ tên", "Người phụ trách", "Phụ huynh"].every(isNameHeader)).toBe(true);
    expect(["Lớp", "Tên", "Học sinh đáp ứng / KPI"].some(isNameHeader)).toBe(false);
  });
  it("giá và số lượng có đơn vị", () => {
    expect(by(["1.200.000 đ/kg", "chưa có giá", "25.000 đ/kg"])).toEqual(["25.000 đ/kg", "1.200.000 đ/kg", "chưa có giá"]);
    expect(by(["1,5 kg", "500 g", "2 kg"])).toEqual(["500 g", "1,5 kg", "2 kg"]);
  });
  it("sortedPage đọc hết danh sách trên 1000 dòng rồi mới cắt trang", async () => {
    const all = Array.from({ length: 2300 }, (_, i) => ({ n: "Lê " + String(2300 - i).padStart(4, "0") }));
    const q = { order: () => q, range: async (a: number, b: number) => ({ data: all.slice(a, b + 1), count: all.length, error: null }) };
    const r = await sortedPage<{ n: string }>(q, parseSort({}, { name: "n" }, { key: "name", dir: "asc" }), 2, 20, { value: (x) => x.n, names: true });
    expect(r.count).toBe(2300);
    expect(r.data?.[0].n).toBe("Lê 0021");
    expect(r.data).toHaveLength(20);
  });
  it("cột lạ trên URL bị bỏ qua", () => {
    const cols = { name: "full_name" };
    expect(parseSort({ sort: "password", dir: "desc" }, cols, { key: "name", dir: "asc" })).toMatchObject({ column: "full_name", dir: "asc" });
    expect(parseSort({ sort: "constructor" }, cols, { key: "name", dir: "asc" }).column).toBe("full_name");
  });
});
