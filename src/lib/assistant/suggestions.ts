import { can, MODULE_ACCESS, type AppRole, type ModuleKey } from "@/lib/roles";

/** Câu hỏi gợi ý sẵn, nhóm theo chủ đề. Chỉ hiện nhóm thuộc mục mà người dùng được vào. */
export type SuggestionGroup = { title: string; questions: string[] };

const GROUPS: { title: string; module: ModuleKey | "admissions"; questions: string[] }[] = [
  {
    title: "Việc của tôi",
    module: "tasks",
    questions: [
      "Hôm nay tôi có việc gì?",
      "Tôi có việc nào quá hạn hoặc sắp đến hạn trong tuần này không?",
      "Những việc tôi đã giao cho người khác đang tiến triển thế nào?",
    ],
  },
  {
    title: "Lịch",
    module: "events",
    questions: [
      "Lịch tuần này của tôi có gì?",
      "Ngày mai tôi có họp không, mấy giờ, ở đâu?",
      "Tôi còn lời mời họp nào chưa trả lời?",
      "Tuần sau trường có sự kiện gì?",
    ],
  },
  {
    title: "Tuyển sinh",
    module: "admissions",
    questions: [
      "Tuần này có bao nhiêu hồ sơ tuyển sinh mới?",
      "Hồ sơ nào cần gọi lại hôm nay?",
      "Tổng hợp hồ sơ tuyển sinh theo trạng thái.",
    ],
  },
  {
    title: "Học sinh và lớp",
    module: "dashboard",
    questions: [
      "Toàn trường (trong phạm vi tôi xem) có bao nhiêu học sinh, chia theo khối?",
      "Hôm nay lớp nào chưa xác nhận điểm danh?",
    ],
  },
  {
    title: "Tài chính",
    module: "finance",
    questions: [
      "Tổng thu, tổng chi tháng này là bao nhiêu?",
      "Có bao nhiêu khoản thu/chi đang chờ duyệt?",
    ],
  },
  {
    title: "Thông báo, thực đơn, tin nhắn",
    module: "announcements",
    questions: [
      "Tuần này có thông báo mới nào?",
      "Thực đơn bán trú tuần này thế nào?",
      "Tôi có tin nhắn nào chưa đọc?",
    ],
  },
];

export function suggestionsFor(role: AppRole, hasAdmissions: boolean): SuggestionGroup[] {
  return GROUPS.filter((g) => (g.module === "admissions" ? hasAdmissions : can(role, MODULE_ACCESS[g.module]))).map(({ title, questions }) => ({
    title,
    questions,
  }));
}
