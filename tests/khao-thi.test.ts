import { describe, it, expect } from "vitest";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { answerText, parseQuestions } from "../khao-thi/src/lib/parse-questions";
import { classStatus, completion, teacherSummary, type ClassRow } from "../khao-thi/src/lib/quality";

const row = (o: Partial<ClassRow>): ClassRow => ({ program_id: "p", class_id: "c", class_name: "6A1", subject_code: "toan", subject_name: "Toán", sort_order: 1, grade_number: 6,
  enrolled: 10, assessed: 10, met_count: 8, avg_pct: 70, pass_rate: 80, avg_growth: null, growth_n: 0, kpi_mastery_pct: 50, kpi_pass_rate: 80, kpi_avg_pct: 65, plan_status: "approved", ...o });

describe("Đọc đề từ văn bản", () => {
  const r = parseQuestions(`# Phần I – Trắc nghiệm
Đoạn văn chung.

Câu 1 (0,5 điểm) [NB] {Số và Đại số}: Giá trị của √49 là
A. 7    B. −7
C. ±7
D. 49
Đáp án: A
Giải thích: 7 × 7 = 49
Câu 2. Chọn các số chẵn
A) 2
B) 3
C) 4
Đáp án: C, A
Câu 3: Trái Đất quay quanh Mặt Trời.
Đáp án: Đúng
Câu 4: 1 km bằng bao nhiêu mét?
Đáp án: 1000 | 1.000
# Phần II – Tự luận
Câu 5 (3 điểm): Giải hệ phương trình
x + y = 5
Hướng dẫn chấm: mỗi bước 1 điểm`);
  it("đủ câu, phần, không lỗi", () => {
    expect(r.errors).toEqual([]);
    expect(r.sections).toEqual([{ title: "Phần I – Trắc nghiệm", passage: "Đoạn văn chung." }, { title: "Phần II – Tự luận", passage: null }]);
    expect(r.questions.map((q) => q.kind)).toEqual(["single", "multi", "true_false", "short", "essay"]);
  });
  it("điểm, mức độ, yêu cầu cần đạt, nhiều phương án một dòng", () => {
    expect(r.questions[0]).toMatchObject({ points: 0.5, cognitive: "NB", outcome: "Số và Đại số", prompt: "Giá trị của √49 là", answer: "A", explanation: "7 × 7 = 49" });
    expect(r.questions[0].options.map((o) => o.text)).toEqual(["7", "−7", "±7", "49"]);
  });
  it("đáp án nhiều lựa chọn, trả lời ngắn, tự luận nhiều dòng", () => {
    expect(r.questions[1].answer).toEqual(["A", "C"]);
    expect(r.questions[3].answer).toEqual(["1000", "1.000"]);
    expect(r.questions[4]).toMatchObject({ section: 1, points: 3, prompt: "Giải hệ phương trình\nx + y = 5", explanation: "mỗi bước 1 điểm" });
  });
  it("báo lỗi rõ khi thiếu / sai đáp án", () => {
    expect(parseQuestions("Câu 1: a\nA. x\nB. y").errors[0]).toMatch(/Câu 1: thiếu đáp án/);
    expect(parseQuestions("Câu 2: a\nA. x\nB. y\nĐáp án: D").errors[0]).toMatch(/không khớp/);
    expect(parseQuestions("abc").errors.length).toBe(1);
  });
  it("hiển thị lại đáp án", () => { expect(answerText("true_false", false)).toBe("Sai"); expect(answerText("short", ["a", "b"])).toBe("a | b"); });
});

describe("So với KPI", () => {
  it("lớp", () => {
    expect(classStatus(row({}))).toBe("met");
    expect(classStatus(row({ assessed: 0, avg_pct: null, pass_rate: null }))).toBe("none");
    expect(classStatus(row({ assessed: 7 }))).toBe("partial");
    expect(classStatus(row({ pass_rate: 75 }))).toBe("near");
    expect(classStatus(row({ pass_rate: 40, avg_pct: 45 }))).toBe("below");
  });
  it("vượt chỉ tiêu này không bù cho chỉ tiêu kia", () => expect(completion(row({ pass_rate: 40, avg_pct: 100 }))).toBe(75));
  it("giáo viên: không kết luận khi chưa đủ bài", () => {
    expect(teacherSummary([]).status).toBe("none");
    expect(teacherSummary([row({ assessed: 3 })]).status).toBe("partial");
  });
  it("giáo viên: trọng số theo số học sinh, cảnh báo mẫu nhỏ và tiến bộ", () => {
    const s = teacherSummary([row({ enrolled: 4, assessed: 4, avg_pct: 40, pass_rate: 25, avg_growth: 12, growth_n: 4 })]);
    expect(s.status).toBe("below");
    expect(s.notes.join()).toMatch(/Chỉ có 4 kết quả/);
    expect(s.notes.join()).toMatch(/tiến bộ/);
    expect(teacherSummary([row({ avg_pct: 80 }), row({ enrolled: 30, assessed: 30, avg_pct: 60, pass_rate: 70 })]).avg).toBe(65);
  });
});

describe("Bảo mật web khảo thí", () => {
  const files = (d: string): string[] => readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? files(path.join(d, e.name)) : [path.join(d, e.name)]));
  const src = files("khao-thi/src").map((f) => [f, readFileSync(f, "utf8")] as const);
  it("không dùng service role, không tin user_metadata", () => {
    for (const [f, s] of src) { expect(s, f).not.toMatch(/SERVICE_ROLE/); expect(s, f).not.toMatch(/\.user_metadata/); }
  });
  it("mọi server action đều kiểm tra quyền", () => {
    for (const [f, s] of src.filter(([f]) => f.endsWith("actions.ts") && !f.includes("(auth)") && !f.includes("bao-loi"))) {
      const fns = s.split(/export async function /).slice(1);
      expect(fns.length, f).toBeGreaterThan(0);
      for (const b of fns) expect(b, `${f}: ${b.slice(0, 40)}`).toMatch(/await guard\(|await getCtx\(/);
    }
  });
  it("form báo lỗi công khai chỉ gọi hàm submit_feedback (đã giới hạn ở database)", () => {
    for (const f of ["khao-thi/src/app/bao-loi/actions.ts", "src/app/bao-loi/actions.ts"]) {
      const s = readFileSync(f, "utf8");
      expect(s.match(/export async function /g), f).toHaveLength(1);
      expect(s.match(/\.rpc\("(\w+)"/g), f).toEqual(['.rpc("submit_feedback"']);
      expect(s, f).not.toMatch(/\.from\(/);
    }
  });
  it("migration có rollback, phòng thi mặc định đóng", () => {
    expect(existsSync("supabase/rollback/0027_exam_quality.down.sql")).toBe(true);
    expect(readFileSync("supabase/migrations/0027_exam_quality.sql", "utf8")).toMatch(/'exam_room_open', 'false'/);
  });
});
