import { describe, expect, it } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import { layers, parentSystem, shareText } from "../src/lib/layers";
import { PORTAL_SITE, PUBLIC_SITE, referralLink } from "../src/lib/admissions";
import { canSee, type AppRole } from "../src/lib/roles";
import { loginEmail } from "../src/lib/student-login";

describe("các lớp của Việt Anh Portal", () => {
  const list = layers("https://x.test");
  it("đủ 4 lớp, trang trong web có thật", () => {
    expect(list.map((l) => l.level)).toEqual([1, 2, 3, 4]);
    for (const k of list.flatMap((l) => l.links).filter((k) => k.href.startsWith("/")))
      expect(existsSync(`src/app/(app)${k.href.split("?")[0]}/page.tsx`) || existsSync(`src/app${k.href}/page.tsx`), k.href).toBe(true);
  });
  it("link gửi cho người ngoài dùng tên miền trường, không dùng địa chỉ vercel", () => {
    expect(referralLink("abc123")).toBe("https://quantri.vietanhhp.edu.vn/dang-ky?ref=abc123");
    const urls = [referralLink(), PUBLIC_SITE, ...layers(PORTAL_SITE).flatMap((l) => [l.url, shareText(l) ?? "", ...l.links.map((k) => k.href)])];
    expect(urls.filter((u) => u.includes("vercel.app"))).toEqual([]);
  });
  it("lớp Ban giám đốc không có lời nhắn để gửi ra ngoài", () => expect(shareText(list[0])).toBeNull());
  it("chưa có hệ thống lớp trên thì không có link, link lạ bị bỏ", () => {
    expect(parentSystem({}).url).toBeNull();
    expect(parentSystem({ PARENT_SYSTEM_URL: "javascript:alert(1)" }).url).toBeNull();
  });
  it("chỉ Ban giám đốc và quản trị thấy lớp 1", () => {
    const see = (role: AppRole) => canSee({ role, unit: null, grants: ["owner"] }, "owner");
    expect((["owner", "admin"] as AppRole[]).every(see)).toBe(true);
    expect((["board", "principal", "head", "teacher", "office", "accountant", "health", "support", "parent"] as AppRole[]).some(see)).toBe(false);
  });
});

describe("đăng nhập", () => {
  it("email giữ nguyên, mã học sinh đổi thành địa chỉ của trường", () => {
    expect(loginEmail(" a@b.vn ")).toBe("a@b.vn");
    expect(loginEmail("HS2627L1001")).toBe("hs2627l1001@hocsinh.vietanhhp.edu.vn");
    expect(loginEmail("a b")).toBe("");
  });
});

it("cấp được mọi vai trò có trong danh sách (không lặng lẽ xóa vai trò Chủ đầu tư, Kế toán)", () => {
  expect(readFileSync("src/app/(app)/settings/actions.ts", "utf8")).toMatch(/const roles = Object\.keys\(ROLE_LABELS\)/);
});
