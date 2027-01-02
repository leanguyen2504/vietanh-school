import { describe, expect, it } from "vitest";
import { cleanEmail, setOwnEmail, STAFF_EMAIL_DOMAIN } from "../supabase/functions/doi-email/core";
import { STAFF_EMAIL_DOMAIN as WEB, usesStaffCode } from "../src/lib/student-login";

const me = { id: "u1", email: `nv004@${STAFF_EMAIL_DOMAIN}` };
function fake({ profile = { role: "teacher", is_active: true, staff_id: "s1" } as any, authErr = null as any, profErr = null as any } = {}) {
  const calls: any[] = [];
  const admin = {
    from: () => ({
      select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: profile }) }) }),
      update: (v: any) => ({ eq: async (_: string, id: string) => (calls.push(["profile", id, v.email]), { error: profErr }) }),
    }),
    auth: { admin: { updateUserById: async (id: string, v: any) => (calls.push(["auth", id, v.email]), { error: authErr }) } },
  };
  return { admin, calls };
}

describe("cán bộ tự đổi sang email của mình", () => {
  it("đổi ở cả tài khoản và hồ sơ, chỉ cho chính mình", async () => {
    const f = fake();
    expect(await setOwnEmail(f.admin, me, " Co.Huyen@Gmail.com ")).toEqual({ status: 200, body: { email: "co.huyen@gmail.com" } });
    expect(f.calls).toEqual([["auth", "u1", "co.huyen@gmail.com"], ["profile", "u1", "co.huyen@gmail.com"]]);
  });
  it("đã có email thật, là học sinh hoặc giả tên miền thì không đổi được", async () => {
    for (const email of ["a@gmail.com", "hs1@hocsinh.vietanhhp.edu.vn", undefined, `x@evil-${STAFF_EMAIL_DOMAIN}`]) {
      const f = fake();
      expect((await setOwnEmail(f.admin, { id: "u1", email }, "b@gmail.com")).status).toBe(403);
      expect(f.calls).toEqual([]);
    }
  });
  it.each([null, { role: null, is_active: true, staff_id: "s" }, { role: "teacher", is_active: false, staff_id: "s" }, { role: "teacher", is_active: true, staff_id: null }])("chặn hồ sơ %j", async (profile) => {
    const f = fake({ profile });
    expect((await setOwnEmail(f.admin, me, "b@gmail.com")).status).toBe(403);
    expect(f.calls).toEqual([]);
  });
  it("email sai dạng hoặc địa chỉ nội bộ của người khác bị từ chối", () => {
    for (const x of [null, 5, "", "abc", "a@b", "a b@c.vn", `nv001@${STAFF_EMAIL_DOMAIN}`, "hs@hocsinh.vietanhhp.edu.vn"]) expect(cleanEmail(x)).toBeNull();
  });
  it("email đã có người dùng thì báo rõ; ghi hồ sơ lỗi thì trả lại địa chỉ cũ", async () => {
    const dup = fake({ authErr: { code: "email_exists" } });
    expect((await setOwnEmail(dup.admin, me, "b@gmail.com")).body.error).toMatch(/đã dùng/);
    const bad = fake({ profErr: {} });
    expect((await setOwnEmail(bad.admin, me, "b@gmail.com")).status).toBe(500);
    expect(bad.calls.at(-1)).toEqual(["auth", "u1", me.email]);
  });
  it("trang web và Edge Function dùng cùng tên miền", () => {
    expect(STAFF_EMAIL_DOMAIN).toBe(WEB);
    expect(usesStaffCode(me.email)).toBe(true);
    expect(usesStaffCode("a@gmail.com")).toBe(false);
  });
});
