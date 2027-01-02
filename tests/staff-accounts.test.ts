import { describe, expect, it } from "vitest";
import { ISSUABLE_ROLES, suggestRole } from "../src/lib/staff-accounts";
import { isInternalAddress, loginEmail, staffLogin, STAFF_EMAIL_DOMAIN } from "../src/lib/student-login";
import * as core from "../supabase/functions/cap-tai-khoan/core";

const ID = (n: number) => `00000000-0000-4000-8000-00000000000${n}`;
const ADMIN = ID(9);

/** Cơ sở dữ liệu giả, đủ cho các lệnh hàm dùng */
function fake(opts: { caller?: any; linkFails?: boolean } = {}) {
  const t: Record<string, any[]> = {
    profiles: [
      { id: ADMIN, role: "admin", is_active: true, must_change_password: false, staff_id: ID(5), email: "qt@x.test", ...opts.caller },
      { id: ID(8), role: "teacher", is_active: true, must_change_password: false, staff_id: ID(2), email: `nv002@${STAFF_EMAIL_DOMAIN}` },
    ],
    staff: [
      { id: ID(1), code: "NV-001", full_name: "Người A", status: "working" },
      { id: ID(2), code: "NV-002", full_name: "Người B", status: "working" },
      { id: ID(3), code: "NV-003", full_name: "Người C", status: "resigned" },
      { id: ID(4), code: "ABC", full_name: "Người D", status: "working" },
      { id: ID(5), code: "NV-005", full_name: "Quản trị", status: "working" },
    ],
  };
  const calls: any[] = [];
  const client = (who: string) => ({
    from: (name: string) => {
      let patch: any, rows = t[name];
      const q: any = {
        select: () => q,
        update: (v: any) => ((patch = v), q),
        eq: (k: string, v: any) => ((rows = rows.filter((r) => r[k] === v)), q),
        maybeSingle: async () => ({ data: rows[0] ?? null, error: null }),
        then: (ok: any) => {
          if (patch) {
            calls.push([who, "update", name, patch]);
            if (who === "caller" && opts.linkFails) return ok({ data: [], error: null });
            rows.forEach((r) => Object.assign(r, patch));
          }
          return ok({ data: rows, error: null });
        },
      };
      return q;
    },
    rpc: async (...a: any[]) => (calls.push([who, "rpc", ...a]), { error: null }),
    auth: { admin: {
      createUser: async (u: any) => {
        calls.push([who, "create", u]);
        t.profiles.push({ id: ID(7), email: u.email, role: null, staff_id: null, is_active: false, must_change_password: !!u.user_metadata.must_change_password });
        return { data: { user: { id: ID(7) } }, error: null };
      },
      updateUserById: async (id: string) => (calls.push([who, "password", id]), { error: null }),
      deleteUser: async (id: string) => (calls.push([who, "delete", id]), { error: null }),
    } },
  });
  const go = (items: core.Item[]) => core.run({ admin: client("service"), asCaller: client("caller"), callerId: ADMIN }, items);
  return { t, calls, go };
}

describe("đăng nhập bằng mã cán bộ", () => {
  it("NV-004 và nv004 là một, mã học sinh không bị ảnh hưởng", () => {
    for (const x of ["NV-004", "nv004", " Nv 004 "]) expect(loginEmail(x)).toBe(`nv004@${STAFF_EMAIL_DOMAIN}`);
    expect(loginEmail("HS2627L1001")).toMatch(/@hocsinh\./);
    expect(isInternalAddress(`NV004@${STAFF_EMAIL_DOMAIN}`)).toBe(true);
    expect(isInternalAddress("a@gmail.com")).toBe(false);
  });
  it("trang web và Edge Function dùng cùng quy tắc", () => {
    expect(core.STAFF_EMAIL_DOMAIN).toBe(STAFF_EMAIL_DOMAIN);
    for (const x of ["NV-004", "nv4", "HS26", "NV-", "ABC", "nv-004@x"]) expect(core.staffLogin(x)).toBe(staffLogin(x));
    expect([...core.ISSUABLE_ROLES].sort()).toEqual([...ISSUABLE_ROLES].sort());
  });
});

describe("gợi ý vai trò", () => {
  it("đúng nhóm, chỉ nhà đầu tư được gợi ý vai trò Chủ đầu tư, không gợi ý quản trị", () => {
    expect(suggestRole("TH", "GV Tiểu học")).toBe("teacher");
    expect(suggestRole("THCS", "GV Toán - Tổ trưởng chuyên môn")).toBe("head");
    expect(suggestRole("VP", "Tổng Phụ trách kiêm Chủ nhiệm 8A1")).toBe("teacher");
    expect(suggestRole("VP", "Văn thư - Giáo vụ")).toBe("office");
    expect(suggestRole("BGH", "Hiệu trưởng")).toBe("principal");
    expect(suggestRole("BTB", "Bếp trưởng")).toBe("health");
    for (const p of ["Bảo vệ", "Tạp vụ"]) expect(suggestRole("BTB", p)).toBe("support");
    expect(suggestRole("HDT", "Nhà đầu tư")).toBe("owner");
    expect(suggestRole("HDT", "Thành viên")).toBe("");
    expect(suggestRole("VP", "Nhà đầu tư")).not.toBe("owner");
    expect(suggestRole(null, "Quản trị hệ thống")).toBe("");
  });
});

describe("cấp tài khoản", () => {
  it("tạo đúng tài khoản, bắt đổi mật khẩu, gắn hồ sơ bằng phiên của người quản trị", async () => {
    const f = fake();
    const r = (await f.go([{ staff_id: ID(1), role: "teacher" }])).body.results[0];
    expect(r.login).toBe("nv001");
    expect(r.password).toMatch(/^[a-hjkmnp-z2-9]{10}$/);
    expect(f.t.profiles.at(-1)).toMatchObject({ role: "teacher", staff_id: ID(1), is_active: true, must_change_password: true });
    expect(f.calls.some((c) => c[0] === "caller" && c[1] === "update")).toBe(true);
  });
  it.each([{ role: "owner" }, { role: "principal" }, { role: null }, { is_active: false }, { must_change_password: true }])("chặn người gọi %j", async (caller) => {
    const f = fake({ caller });
    expect((await f.go([{ staff_id: ID(1), role: "teacher" }])).status).toBe(403);
    expect(f.calls).toEqual([]);
  });
  it("không cấp quyền quản trị, không cấp cho người đã nghỉ hoặc mã sai dạng", async () => {
    const f = fake();
    const { results } = (await f.go([{ staff_id: ID(1), role: "admin" }, { staff_id: ID(1) }, { staff_id: ID(3), role: "teacher" }, { staff_id: ID(4), role: "teacher" }])).body;
    expect(results.every((r: any) => r.error && !r.password)).toBe(true);
    expect(f.calls).toEqual([]);
  });
  it("cấp lại mật khẩu: bật cờ trước, giữ nguyên vai trò, không đụng tài khoản quản trị", async () => {
    const f = fake();
    const { results } = (await f.go([{ staff_id: ID(2), role: "owner" }, { staff_id: ID(5) }])).body;
    expect(results[0]).toMatchObject({ login: "nv002", reset: true });
    expect(f.calls.map((c) => c[1])).toEqual(["update", "password", "rpc"]);
    expect(f.t.profiles[1]).toMatchObject({ role: "teacher", must_change_password: true });
    expect(results[1].error).toBeTruthy();
  });
  it("gắn hồ sơ lỗi thì xóa tài khoản vừa tạo và không trả mật khẩu", async () => {
    const f = fake({ linkFails: true });
    const r = (await f.go([{ staff_id: ID(1), role: "teacher" }])).body.results[0];
    expect(r.password).toBeUndefined();
    expect(f.calls.at(-1)).toEqual(["service", "delete", ID(7)]);
  });
  it("từ chối yêu cầu sai dạng hoặc quá nhiều người", () => {
    expect(core.parseItems(null)).toBeNull();
    expect(core.parseItems({ items: [] })).toBeNull();
    expect(core.parseItems({ items: [{ staff_id: "x" }] })).toBeNull();
    expect(core.parseItems({ items: Array(11).fill({ staff_id: ID(1) }) })).toBeNull();
  });
});
