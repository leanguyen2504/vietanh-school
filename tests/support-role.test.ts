import { describe, expect, it } from "vitest";
import { canEditCost, canEditMenu, canViewCost } from "../src/lib/menus";
import { canSee, MODULE_ACCESS, workUnit, type ModuleKey } from "../src/lib/roles";

describe("Nhân viên phục vụ (tạp vụ, bảo vệ)", () => {
  const me = { role: "support" as const, unit: workUnit("support", "BTB") };
  it("chỉ thấy thẻ chung, kể cả khi được bật thêm thẻ nhạy cảm", () => {
    const all = Object.keys(MODULE_ACCESS) as ModuleKey[];
    const seen = all.filter((m) => canSee({ ...me, grants: [] }, m));
    expect(seen.sort()).toEqual(["announcements", "approvals", "assistant", "chat", "dashboard", "documents", "events", "search", "tasks"]);
    for (const m of ["students", "classes", "staff", "attendance", "finance", "reports", "portal", "settings", "website", "recruitment"] as ModuleKey[])
      expect(canSee({ ...me, grants: [m] }, m), m).toBe(false);
  });
  it("thuộc tổ bếp nhưng không sửa thực đơn, không xem hay sửa giá", () => {
    expect([canEditMenu(me), canViewCost(me), canEditCost(me)]).toEqual([false, false, false]);
  });
});
