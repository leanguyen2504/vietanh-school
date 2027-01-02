import type { AppRole } from "@/lib/roles";

/** Vai trò cấp được khi tạo tài khoản. Không có Quản trị hệ thống. */
export const ISSUABLE_ROLES: AppRole[] = ["teacher", "head", "office", "accountant", "health", "support", "principal", "board", "owner"];

/** Gợi ý vai trò theo tổ và chức vụ. Trả về rỗng khi cần người quản trị tự chọn
 * Chủ đầu tư thuộc Hội đồng quản trị, tách với Giám đốc (Khánh Linh chốt 02/01/2027); không ai khác được gợi ý quyền này. */
export function suggestRole(dept: string | null | undefined, position: string | null | undefined): AppRole | "" {
  const p = (position ?? "").normalize("NFC").toLowerCase();
  const d = (dept ?? "").toUpperCase();
  if (d === "HDT" && /^(nhà|chủ) đầu tư$/.test(p.trim())) return "owner";
  if (d === "BGH") return "principal";
  if (p.includes("tổ trưởng")) return "head";
  if (p.includes("kế toán")) return "accountant";
  if (/^gv(\s|$)/.test(p) || p.includes("giáo viên") || p.includes("chủ nhiệm")) return "teacher";
  if (p.includes("bếp") || p.includes("y tế")) return "health";
  if (p.includes("tạp vụ") || p.includes("bảo vệ")) return "support";
  if (d === "VP") return "office";
  return "";
}

export type IssuedAccount = { staff_id: string; name?: string; code?: string; login?: string; password?: string; reset?: boolean; error?: string };
