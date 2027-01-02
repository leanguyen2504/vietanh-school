import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { canEdit, groupReactions, REACTIONS, seenBy, type Msg } from "../src/app/(app)/chat/shared";

const now = Date.parse("2027-01-02T12:00:00Z");
const msg = (p: Partial<Msg> = {}): Msg => ({ id: 1, sender_id: "a", body: "x", created_at: "2027-01-02T11:50:00Z", ...p });

describe("thao tác tin nhắn", () => {
  it("chỉ sửa tin chữ của mình trong 15 phút", () => {
    expect(canEdit(msg(), "a", now)).toBe(true);
    expect(canEdit(msg(), "b", now)).toBe(false);
    expect(canEdit(msg({ created_at: "2027-01-02T11:40:00Z" }), "a", now)).toBe(false);
    expect(canEdit(msg({ file_path: "p" }), "a", now)).toBe(false);
    expect(canEdit(msg({ recalled_at: "x" }), "a", now)).toBe(false);
  });
  it("gộp cảm xúc", () => expect(groupReactions({ a: "👍", b: "❤️", c: "❤️" })).toEqual([["❤️", 2], ["👍", 1]]));
  it("đã xem không tính mình", () => expect(seenBy(msg(), { a: "2027-01-02T12:00:00Z", b: "2027-01-02T11:55:00Z", c: "2027-01-02T11:00:00Z" }, "a")).toEqual(["b"]));
  it("cảm xúc khớp database", () => {
    const sql = readFileSync("supabase/migrations/0036_chat_full.sql", "utf8");
    for (const e of REACTIONS) expect(sql).toContain(`'${e}'`);
  });
});
