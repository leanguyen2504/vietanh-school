import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { safeInternalPath } from "@/lib/safe-redirect";
import { csvEscape, toCSV } from "@/lib/format";

describe("Open Redirect", () => {
  it.each(["//evil.com", "/\\evil.com", "/\\/evil.com", "https://evil.com", "javascript:alert(1)", "evil.com", "/a\nb", "", null, undefined])(
    "chặn %s", (v) => expect(safeInternalPath(v as any)).toBe("/"));
  it.each(["/", "/auth/reset", "/students?x=1#a"])("cho phép %s", (v) => expect(safeInternalPath(v)).toBe(v));
  it("dùng fallback riêng", () => expect(safeInternalPath("//x", "/notifications")).toBe("/notifications"));
});

describe("CSV Injection", () => {
  it.each(["=HYPERLINK(\"http://x\")", "+cmd|' /C calc'!A0", "-2+3+cmd", "@SUM(1)", "\tx", "\rx"])(
    "vô hiệu hóa %j", (v) => expect(csvEscape(v).replace(/^"/, "")).toMatch(/^'/));
  it("giữ nguyên số và số điện thoại", () => {
    expect(csvEscape(-5)).toBe("-5");
    expect(csvEscape("+84912345678")).toBe("+84912345678");
    expect(csvEscape("Nguyễn Văn A")).toBe("Nguyễn Văn A");
  });
  it("vẫn escape dấu phẩy và ngoặc kép", () => expect(csvEscape('a,"b"')).toBe('"a,""b"""'));
  it("toCSV áp dụng cho từng ô", () => expect(toCSV(["a"], [["=1+1"]])).toContain("'=1+1"));
});

describe("Migration 0024 (kiểm tra tĩnh các bảo đảm chính)", () => {
  const sql = readFileSync("supabase/migrations/0024_security_hardening.sql", "utf8");
  it("tệp thông báo không còn mở cho mọi nhân viên", () => {
    expect(sql).not.toMatch(/announcements\/%'\s+and app\.is_staff\(\)/);
    expect(sql).toMatch(/a\.attachment_path = storage\.objects\.name/);
  });
  it("site-media chỉ cho nhóm quản trị nội dung", () => expect(sql).toMatch(/site-media' and app\.is_role\('admin', 'principal', 'office'\)/));
  it("sửa thông báo đã duyệt quay về pending", () => expect(sql).toMatch(/new\.status := 'pending'/));
  it("cờ đổi mật khẩu được cưỡng chế ở RLS và có rollback", () => {
    expect(sql).toMatch(/not p\.must_change_password/);
    expect(() => readFileSync("supabase/rollback/0024_security_hardening.down.sql")).not.toThrow();
  });
});

describe("Không còn tin user_metadata cho must_change_password", () => {
  it("auth.ts dùng cột profiles", () => {
    const s = readFileSync("src/lib/auth.ts", "utf8");
    expect(s).not.toMatch(/user_metadata/);
    expect(s).toMatch(/must_change_password/);
  });
});
