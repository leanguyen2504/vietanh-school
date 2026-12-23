/**
 * Đọc đề dán từ Word / văn bản thường. Hàm thuần, có kiểm thử ở tests/khao-thi.test.ts.
 *   # Phần I – Trắc nghiệm            → phần mới; các dòng trước "Câu" đầu tiên là đoạn văn dùng chung
 *   Câu 1 (0,5 điểm) [NB] {Số và Đại số}: Nội dung…
 *   A. …  B. …                        → phương án, một hoặc nhiều phương án trên một dòng
 *   Đáp án: B   |  A, C  |  Đúng  |  7 | bảy (trả lời ngắn, các cách ghi chấp nhận ngăn bởi "|")
 *   Giải thích: …
 * Không có phương án và không có đáp án → tự luận.
 */
export type QKind = "single" | "multi" | "true_false" | "short" | "essay";
export type ParsedQuestion = {
  section: number | null; kind: QKind; prompt: string; options: { key: string; text: string }[]; answer: any;
  points: number; cognitive: string | null; outcome: string | null; explanation: string | null;
};
export type Parsed = { sections: { title: string; passage: string | null }[]; questions: ParsedQuestion[]; errors: string[] };

const Q = /^\s*(?:Câu|Question|Bài)\s+(\d+)\s*(.*)$/i;
const OPT = /^\s*([A-H])\s*[.)]\s*(.+)$/;
const ANS = /^\s*(?:Đáp án|ĐA|Answer)\s*[:：]\s*(.*)$/i;
const EXP = /^\s*(?:Giải thích|Lời giải|Hướng dẫn chấm)\s*[:：]\s*(.*)$/i;

const splitOptions = (line: string) => line.split(/(?:\t+|\s{2,})(?=[A-H]\s*[.)]\s*\S)/).map((s) => s.trim());

/** Suy ra loại câu + đáp án từ phương án và chuỗi đáp án. Trả về chuỗi lỗi nếu không hợp lệ. */
export function resolveAnswer(options: { key: string; text: string }[], raw: string): { kind: QKind; answer: any } | string {
  const a = raw.trim();
  if (options.length) {
    if (options.length < 2) return "cần ít nhất 2 phương án";
    if (new Set(options.map((o) => o.key)).size !== options.length) return "trùng ký hiệu phương án";
    const keys = [...new Set(a.toUpperCase().split(/[\s,;]+/).filter(Boolean))];
    if (!keys.length) return "thiếu đáp án";
    if (keys.some((k) => !options.some((o) => o.key === k))) return `đáp án "${a}" không khớp phương án nào`;
    return keys.length === 1 ? { kind: "single", answer: keys[0] } : { kind: "multi", answer: keys.sort() };
  }
  if (!a) return { kind: "essay", answer: null };
  if (/^(đúng|true)$/i.test(a)) return { kind: "true_false", answer: true };
  if (/^(sai|false)$/i.test(a)) return { kind: "true_false", answer: false };
  return { kind: "short", answer: a.split("|").map((s) => s.trim()).filter(Boolean) };
}

export const parseOptions = (text: string) =>
  text.split(/\r?\n/).flatMap(splitOptions).map((l) => l.match(OPT)).filter((m): m is RegExpMatchArray => !!m).map((m) => ({ key: m[1], text: m[2].trim() }));

export function parseQuestions(text: string): Parsed {
  const out: Parsed = { sections: [], questions: [], errors: [] };
  let cur: { no: string; prompt: string[]; opts: { key: string; text: string }[]; ans: string; exp: string[]; mode: "p" | "a" | "e"; head: Partial<ParsedQuestion> } | null = null;
  let passage: string[] = [];
  const flush = () => {
    if (!cur) return;
    const c = cur; cur = null;
    const prompt = c.prompt.join("\n").trim();
    if (!prompt) { out.errors.push(`Câu ${c.no}: thiếu nội dung`); return; }
    const r = resolveAnswer(c.opts, c.ans);
    if (typeof r === "string") { out.errors.push(`Câu ${c.no}: ${r}`); return; }
    out.questions.push({ section: out.sections.length ? out.sections.length - 1 : null, kind: r.kind, answer: r.answer, prompt, options: c.opts,
      points: c.head.points ?? 1, cognitive: c.head.cognitive ?? null, outcome: c.head.outcome ?? null, explanation: c.exp.join("\n").trim() || null });
  };
  const closePassage = () => {
    const p = passage.join("\n").trim(); passage = [];
    if (p && out.sections.length) out.sections[out.sections.length - 1].passage = p;
  };
  for (const line of text.replace(/\u00a0/g, " ").split(/\r?\n/)) {
    if (/^\s*#/.test(line)) { flush(); closePassage(); out.sections.push({ title: line.replace(/^\s*#+\s*/, "").trim() || "Phần", passage: null }); continue; }
    const q = line.match(Q);
    if (q) {
      flush(); closePassage();
      let rest = q[2]; const head: Partial<ParsedQuestion> = {};
      for (;;) {
        rest = rest.replace(/^[\s.:：–-]+/, (s) => (/[.:：]/.test(s) ? "\u0001" : ""));
        if (rest.startsWith("\u0001")) { rest = rest.slice(1); }
        let m;
        if ((m = rest.match(/^\(\s*(\d+(?:[.,]\d+)?)\s*(?:điểm|đ|points?)\s*\)/i))) head.points = Number(m[1].replace(",", "."));
        else if ((m = rest.match(/^\[(NB|TH|VD)\]/i))) head.cognitive = m[1].toUpperCase();
        else if ((m = rest.match(/^\{([^}]+)\}/))) head.outcome = m[1].trim();
        else break;
        rest = rest.slice(m[0].length);
      }
      cur = { no: q[1], prompt: [rest.trim()], opts: [], ans: "", exp: [], mode: "p", head };
      continue;
    }
    if (!cur) { if (out.sections.length) passage.push(line); else if (line.trim()) out.errors.push(`Dòng không thuộc câu nào: "${line.trim().slice(0, 60)}"`); continue; }
    let m;
    if ((m = line.match(ANS))) { cur.ans = m[1]; cur.mode = "a"; continue; }
    if ((m = line.match(EXP))) { cur.exp.push(m[1]); cur.mode = "e"; continue; }
    if (cur.mode === "p" && OPT.test(line)) { cur.opts.push(...parseOptions(line)); continue; }
    if (cur.mode === "e") cur.exp.push(line);
    else if (cur.mode === "p" && cur.opts.length && line.trim()) cur.opts[cur.opts.length - 1].text += " " + line.trim();
    else if (cur.mode === "p") cur.prompt.push(line);
  }
  flush();
  if (!out.questions.length && !out.errors.length) out.errors.push('Không thấy câu hỏi nào. Mỗi câu phải bắt đầu bằng "Câu 1", "Câu 2"…');
  return out;
}

/** Đáp án (jsonb) → chuỗi hiển thị / sửa */
export function answerText(kind: string, answer: any): string {
  if (answer == null) return "";
  if (kind === "true_false") return answer ? "Đúng" : "Sai";
  if (Array.isArray(answer)) return answer.join(kind === "short" ? " | " : ", ");
  return String(answer);
}
