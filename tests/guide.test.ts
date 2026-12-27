import { describe, expect, it } from "vitest";
import { existsSync } from "node:fs";
import { GUIDE, GUIDE_GROUPS, guideFor, searchGuide } from "../src/lib/guide";
import { canSee, type AppRole, type ModuleKey } from "../src/lib/roles";

const see = (role: AppRole, unit: "teaching" | "office" | "kitchen" | "accounting" | null) => (m: ModuleKey) => canSee({ role, unit, grants: [] }, m);

describe("hướng dẫn sử dụng", () => {
  it("giáo viên không thấy hướng dẫn của mục mình không được dùng", () => {
    const ids = guideFor("teacher", see("teacher", "teaching")).map((t) => t.id);
    expect(ids).toContain("attendance");
    for (const id of ["finance", "settings", "owner", "admissions", "them-hoc-sinh", "soan-thong-bao", "duyet-van-ban"]) expect(ids).not.toContain(id);
  });
  it("đường dẫn có thật, mã không trùng, nhóm hợp lệ", () => {
    expect(new Set(GUIDE.map((t) => t.id)).size).toBe(GUIDE.length);
    const groups = GUIDE_GROUPS.map(([k]) => k);
    for (const t of GUIDE) {
      expect(groups).toContain(t.group);
      if (t.href) expect(existsSync(`src/app/(app)${t.href}/page.tsx`), t.href).toBe(true);
    }
  });
  it("tìm không cần gõ dấu", () => expect(searchGuide(GUIDE, "thuc don").map((t) => t.id)).toContain("menus"));
});
