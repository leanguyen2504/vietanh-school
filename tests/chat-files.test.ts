import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { CHAT_FILE_TYPES, chatFileError, cleanName, fileSize } from "../src/lib/chat-files";

const f = (name: string, type = "", size = 1000) => ({ name, type, size });

describe("tệp trong Tin nhắn", () => {
  it.each(["a.mp4", "a.MOV", "a.webm"])("chặn video %s", (n) => expect(chatFileError(f(n))).toMatch(/video/));
  it("chặn video đổi đuôi", () => expect(chatFileError(f("a.pdf", "video/mp4"))).toMatch(/video/));
  it.each(["a.exe", "a.html", "a.svg", "khong-duoi"])("chặn %s", (n) => expect(chatFileError(f(n))).toBeTruthy());
  it.each(["a.pdf", "Kế hoạch.DOCX", "a.xlsx", "anh.HEIC", "a.jpeg", "a.zip"])("nhận %s", (n) => expect(chatFileError(f(n))).toBeNull());
  it("chặn tệp quá 10 MB, ảnh lớn thì được thu nhỏ", () => {
    expect(chatFileError(f("a.pdf", "", 11 * 1024 * 1024))).toMatch(/10 MB/);
    expect(chatFileError(f("a.jpg", "", 11 * 1024 * 1024))).toBeNull();
  });
  it("tên tệp tối đa 200 ký tự, giữ đuôi", () => {
    expect(cleanName("x".repeat(400) + ".pdf", "pdf")).toHaveLength(200);
    expect(cleanName("ảnh.png", "jpg")).toBe("ảnh.jpg");
  });
  it("ghi dung lượng", () => expect(fileSize(1572864)).toBe("1,5 MB"));
  it("danh sách loại tệp khớp migration", () => {
    const sql = readFileSync("supabase/migrations/0033_chat_files.sql", "utf8");
    for (const [ext, mime] of Object.entries(CHAT_FILE_TYPES)) {
      expect(sql).toContain(`'${mime}'`);
      expect(sql).toMatch(new RegExp(`[(|]${ext}[|)]`));
    }
    expect(sql).not.toMatch(/'video\//);
  });
});
