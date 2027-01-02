export type AppRole = "admin" | "owner" | "board" | "principal" | "head" | "teacher" | "office" | "accountant" | "health" | "support" | "parent";

export const ROLE_LABELS: Record<AppRole, string> = {
  admin: "Quản trị hệ thống",
  owner: "Chủ đầu tư (Hội đồng quản trị)",
  board: "Hội đồng trường",
  principal: "Ban Giám hiệu",
  head: "Tổ trưởng / Trưởng bộ phận",
  teacher: "Giáo viên",
  office: "Nhân viên văn phòng",
  accountant: "Kế toán",
  health: "Nhân viên y tế / bán trú",
  support: "Nhân viên phục vụ",
  parent: "Phụ huynh",
};

export type ModuleKey =
  | "dashboard" | "students" | "classes" | "staff" | "attendance" | "events" | "announcements"
  | "tasks" | "documents" | "menus" | "reports" | "settings" | "finance" | "owner" | "search"
  | "admissions" | "website" | "chat" | "assistant" | "recruitment" | "approvals" | "portal";

/** Module hiển thị theo vai trò. Chủ đầu tư có mọi quyền của Ban Giám hiệu (xem hàm can). Quyền thật được kiểm tra ở database (RLS) và server action. */
export const MODULE_ACCESS: Record<ModuleKey, AppRole[]> = {
  dashboard: ["admin", "board", "principal", "head", "teacher", "office", "accountant", "health", "support"],
  students: ["admin", "principal", "head", "teacher", "office", "health"],
  classes: ["admin", "principal", "head", "teacher", "office", "health", "board"],
  staff: ["admin", "principal", "head", "teacher", "office", "health", "board"],
  attendance: ["admin", "principal", "head", "teacher", "office"],
  events: ["admin", "board", "principal", "head", "teacher", "office", "accountant", "health", "support"],
  announcements: ["admin", "board", "principal", "head", "teacher", "office", "accountant", "health", "support"],
  tasks: ["admin", "principal", "head", "teacher", "office", "accountant", "health", "support"],
  documents: ["admin", "board", "principal", "head", "teacher", "office", "accountant", "health", "support"],
  menus: ["admin", "board", "principal", "head", "teacher", "office", "accountant", "health", "support"],
  reports: ["admin", "board", "principal", "head", "office"],
  settings: ["admin"],
  /** Quản trị hệ thống có quyền ngang Chủ đầu tư */
  finance: ["principal", "accountant", "admin"],
  /** Tổng quan Chủ đầu tư: Chủ đầu tư và Quản trị hệ thống */
  owner: ["owner", "admin"],
  search: ["admin", "board", "principal", "head", "teacher", "office", "accountant", "health", "support"],
  /** Không dùng theo vai trò: chỉ Chủ đầu tư và người trong đội tuyển sinh (ctx.admissionsRole) */
  admissions: [],
  website: ["admin", "principal", "head", "teacher", "office"],
  /** Tin nhắn nội bộ: mọi cán bộ (Chủ đầu tư có qua quyền BGH) */
  chat: ["admin", "board", "principal", "head", "teacher", "office", "accountant", "health", "support"],
  /** Trợ lý tra cứu nhanh (trả lời tự động, không dùng AI): mọi cán bộ; chỉ đọc bằng phiên của người hỏi nên RLS vẫn quyết định họ thấy gì */
  assistant: ["admin", "board", "principal", "head", "teacher", "office", "accountant", "health", "support"],
  /** Tuyển dụng: đăng tin lên website, xem hồ sơ ứng viên (Chủ đầu tư có qua quyền BGH) */
  recruitment: ["admin", "principal", "office"],
  /** Trình duyệt văn bản nhiều cấp: mọi cán bộ gửi; người duyệt theo cấp (Tổ trưởng → Hiệu trưởng → Giám đốc → Chủ đầu tư) do database quyết định */
  approvals: ["admin", "board", "principal", "head", "teacher", "office", "accountant", "health", "support"],
  /** Cổng học sinh (phần cán bộ): mở lớp đăng ký, cấp tài khoản (Văn phòng, BGH), trả lời tin nhắn (giáo viên) */
  portal: ["admin", "principal", "head", "teacher", "office"],
};

/** Quản trị hệ thống có quyền ngang Chủ đầu tư (từ 14/12/2026, migration 0022). */
export const isOwnerLike = (role: AppRole | null | undefined) => role === "owner" || role === "admin";

/** Chủ đầu tư (và Quản trị hệ thống) được coi như Ban Giám hiệu; Quản trị hệ thống được coi như Chủ đầu tư
 * ở mọi chỗ kiểm tra quyền (giống hàm app.is_role trong database). */
export const can = (role: AppRole | null | undefined, roles: AppRole[]) =>
  !!role &&
  (roles.includes(role) ||
    (isOwnerLike(role) && roles.includes("principal")) ||
    (role === "admin" && roles.includes("owner")));

export const PERMS = {
  manageStudents: ["admin", "principal", "office"] as AppRole[],
  manageStaff: ["admin", "principal", "office"] as AppRole[],
  manageClasses: ["admin", "principal"] as AppRole[],
  composeAnnouncement: ["admin", "principal", "head", "office"] as AppRole[],
  approveAnnouncement: ["admin", "principal"] as AppRole[],
  manageEvents: ["admin", "principal", "office", "head"] as AppRole[],
  uploadDocuments: ["admin", "principal", "office", "head"] as AppRole[],
  editMenus: ["admin", "principal", "office", "health"] as AppRole[],
  publishMenus: ["admin", "principal"] as AppRole[],
  exportPersonal: ["admin", "principal", "office"] as AppRole[],
  createTasks: ["admin", "principal", "head", "teacher", "office", "health"] as AppRole[],
  attendanceOverview: ["admin", "principal", "head", "office"] as AppRole[],
  /** Ghi sổ thu/chi: Kế toán (chờ duyệt) và Chủ đầu tư (tự duyệt) */
  financeEntry: ["owner", "accountant"] as AppRole[],
  /** Duyệt / từ chối khoản thu/chi: BGH và Chủ đầu tư */
  financeApprove: ["principal"] as AppRole[],
  /** Quản lý hạng mục, sửa/xóa khoản đã duyệt: chỉ Chủ đầu tư */
  financeAdmin: ["owner"] as AppRole[],
  /** Tạo khoản chi thưởng tuyển sinh (quyền vào mục Tuyển sinh do Chủ đầu tư gán theo người: bảng admission_team) */
  admissionPayout: ["owner", "accountant"] as AppRole[],
  /** Quản lý kế hoạch đăng bài website trường */
  manageWebsite: ["admin", "principal", "office"] as AppRole[],
};

// ---------------------------------------------------------------------
// Thẻ menu theo tổ / bộ phận
// ---------------------------------------------------------------------
// Vai trò (MODULE_ACCESS) quyết định người đó ĐƯỢC PHÉP dùng mục nào.
// Tổ / bộ phận quyết định họ CẦN thấy mục nào: thẻ không liên quan sẽ bị ẩn khỏi menu
// và trang tương ứng cũng bị chặn (requireModule / guardModule).

/** Lãnh đạo thấy mọi thẻ vai trò cho phép, không lọc theo bộ phận */
export const LEADER_ROLES: AppRole[] = ["admin", "owner", "principal", "board"];

/** Thẻ chung: mọi cán bộ đều thấy */
export const COMMON_MODULES: ModuleKey[] = [
  "dashboard", "assistant", "chat", "events", "announcements", "tasks", "approvals", "documents", "search",
];

export type WorkUnit = "teaching" | "office" | "kitchen" | "accounting";

export const UNIT_LABELS: Record<WorkUnit, string> = {
  teaching: "Giáo viên / tổ chuyên môn",
  office: "Tổ Văn phòng",
  kitchen: "Bếp / bán trú / y tế",
  accounting: "Kế toán",
};

/** Thẻ riêng của từng nhóm bộ phận (cộng thêm vào thẻ chung) */
export const UNIT_MODULES: Record<WorkUnit, ModuleKey[]> = {
  teaching: ["students", "classes", "staff", "attendance", "reports", "portal"],
  office: ["students", "classes", "staff", "attendance", "reports", "portal"],
  kitchen: ["menus"],
  accounting: ["finance", "menus"],
};

/** Mã tổ / bộ phận → nhóm. Tổ mới chưa có trong danh sách thì xếp theo vai trò. */
export const DEPARTMENT_UNITS: Record<string, WorkUnit> = {
  TH: "teaching",
  THCS: "teaching",
  THPT: "teaching",
  NT: "teaching",
  VP: "office",
  BTB: "kitchen",
  KT: "accounting",
};

/** Thẻ có thể bật thêm cho từng người (bảng profile_modules) */
export const GRANTABLE_MODULES: { key: ModuleKey; label: string }[] = [
  { key: "website", label: "Truyền thông" },
  { key: "recruitment", label: "Tuyển dụng" },
  { key: "menus", label: "Thực đơn" },
  { key: "students", label: "Học sinh" },
  { key: "classes", label: "Lớp học" },
  { key: "staff", label: "Nhân sự" },
  { key: "attendance", label: "Điểm danh" },
  { key: "reports", label: "Báo cáo" },
];

/** Nhóm bộ phận của một người: Kế toán và Y tế/bán trú theo vai trò, còn lại theo tổ, thiếu tổ thì theo vai trò */
export function workUnit(role: AppRole | null | undefined, departmentCode: string | null | undefined): WorkUnit | null {
  if (role === "accountant") return "accounting";
  if (role === "health") return "kitchen";
  // Tạp vụ, bảo vệ chung tổ với bếp nhưng không làm thực đơn, giá thực phẩm (khớp migration 0035)
  if (role === "support") return null;
  const byDept = departmentCode ? DEPARTMENT_UNITS[departmentCode.toUpperCase()] : undefined;
  if (byDept) return byDept;
  if (role === "teacher" || role === "head") return "teaching";
  if (role === "office") return "office";
  return null;
}

export type Visibility = {
  role: AppRole;
  unit: WorkUnit | null;
  /** Thẻ bổ sung theo người */
  grants: string[];
  /** Quyền trong mục Tuyển sinh (đội tuyển sinh) */
  admissionsRole?: string | null;
};

/** Người này có thấy / vào được mục m không */
export function canSee(v: Visibility, m: ModuleKey): boolean {
  if (m === "admissions") return !!v.admissionsRole;
  if (!can(v.role, MODULE_ACCESS[m])) return false;
  if (LEADER_ROLES.includes(v.role)) return true;
  if (COMMON_MODULES.includes(m)) return true;
  if (v.unit && UNIT_MODULES[v.unit].includes(m)) return true;
  return v.grants.includes(m);
}
