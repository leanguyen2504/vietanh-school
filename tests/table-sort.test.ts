import { describe, expect, it } from "vitest";
import { sortOrder } from "../src/lib/table-sort";
import { parseSort } from "../src/lib/sort";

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
  it("cột lạ trên URL bị bỏ qua", () => {
    const cols = { name: "full_name" };
    expect(parseSort({ sort: "password", dir: "desc" }, cols, { key: "name", dir: "asc" })).toMatchObject({ column: "full_name", dir: "asc" });
    expect(parseSort({ sort: "constructor" }, cols, { key: "name", dir: "asc" }).column).toBe("full_name");
  });
});
