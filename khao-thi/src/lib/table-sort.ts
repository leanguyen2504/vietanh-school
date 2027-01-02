/** So sánh giá trị ô để sắp xếp bảng: nhận ra ngày, số (kiểu Việt Nam), còn lại so theo chữ tiếng Việt. */
const collator = new Intl.Collator("vi", { numeric: true });
const isEmpty = (s: string) => s === "" || s === "—" || s === "-" || s === "chưa có giá";

/** Cột ghi họ tên người: xếp theo tên (chữ cuối), trùng tên mới xét họ và đệm */
export const isNameHeader = (h: string) => /^(Họ tên|Học sinh|Thí sinh|Giáo viên|Cán bộ|Phụ huynh|Phụ trách|Người\s.+)$/.test(h.trim());

function compareNames(a: string, b: string) {
  const last = (s: string) => s.slice(s.lastIndexOf(" ") + 1);
  return collator.compare(last(a), last(b)) || collator.compare(a, b);
}

export function parseDate(s: string): number | null {
  const d = s.match(/^(?:\d{1,2}:\d{2}(?::\d{2})?,?\s+)?(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  if (!d) return null;
  const t = s.match(/(\d{1,2}):(\d{2})/);
  return Date.UTC(+d[3], +d[2] - 1, +d[1], t ? +t[1] : 0, t ? +t[2] : 0);
}

export function parseNumber(s: string): number | null {
  // Bỏ đơn vị: "25.000 đ/kg", "500 g"; kg và lít quy về g và ml để so được với nhau
  const unit = s.match(/\d\s+(\p{L}+)$/u)?.[1].toLowerCase();
  if (unit && unit !== "đ") {
    const n = parseNumber(s.slice(0, s.length - unit.length));
    return n === null ? null : n * (["kg", "l", "lít"].includes(unit) ? 1000 : 1);
  }
  const v = s.replace(/\/\s*[\p{L}\d ]+$/u, (m) => (/[đ₫]\s*$/.test(s.slice(0, s.length - m.length)) ? "" : m)).replace(/[\s\u00a0]|đ|₫|%/g, "").replace(/^[−–]/, "-");
  if (!/^[+-]?(\d{1,3}(\.\d{3})+|\d+)(,\d+)?$/.test(v)) return /^[+-]?\d+\.\d{1,2}$/.test(v) ? Number(v) : null;
  return Number(v.replace(/\./g, "").replace(",", "."));
}

/** Trả về thứ tự chỉ số dòng. Ô trống luôn ở cuối, dù xếp tăng hay giảm. */
export function sortOrder(values: string[], dir: "asc" | "desc", names = false): number[] {
  const v = values.map((s) => s.normalize("NFC").replace(/\s+/g, " ").trim());
  const filled = v.filter((s) => !isEmpty(s));
  const compare = names ? compareNames : collator.compare;
  const parse = [parseDate, parseNumber].find((f) => filled.every((s) => f(s) !== null));
  const sign = dir === "asc" ? 1 : -1;
  return v.map((_, i) => i).sort((a, b) => {
    const ea = isEmpty(v[a]), eb = isEmpty(v[b]);
    if (ea || eb) return ea === eb ? a - b : ea ? 1 : -1;
    return sign * (parse ? parse(v[a])! - parse(v[b])! : compare(v[a], v[b])) || a - b;
  });
}
