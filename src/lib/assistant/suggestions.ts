import { can, MODULE_ACCESS, type AppRole, type ModuleKey } from "@/lib/roles";

/** Câu hỏi gợi ý sẵn, nhóm theo chủ đề. Chỉ hiện nhóm thuộc mục mà người dùng được vào. */
export type SuggestionGroup = { title: string; questions: string[] };

const GROUPS: { title: string; module: ModuleKey | "admissions"; questions: string[] }[] = [
  {
    title: "Việc của tôi",
    module: "tasks",
    questions: [
      "Hôm nay tôi có việc gì?",
      "Tôi có việc nào quá hạn không?",
      "Tôi có việc nào quá hạn hoặc sắp đến hạn trong tuần này không?",
      "Việc của tôi có hạn đến ngày mai",
      "Việc của tôi có hạn trong tháng này",
      "Tất cả việc tôi chưa làm xong",
      "Những việc tôi đã giao cho người khác đang tiến triển thế nào?",
      "Tóm tắt những gì tôi cần chú ý hôm nay",
    ],
  },
  {
    title: "Lịch",
    module: "events",
    questions: [
      "Lịch hôm nay của tôi",
      "Lịch tuần này của tôi có gì?",
      "Ngày mai tôi có họp không, mấy giờ, ở đâu?",
      "Lịch tuần sau của tôi",
      "Lịch của tôi tháng này",
      "Tôi còn lời mời họp nào chưa trả lời?",
      "Hôm nay trường có lịch gì?",
      "Tuần sau trường có sự kiện gì?",
      "Lịch Ban Giám hiệu tuần này",
      "Sự kiện của trường trong tháng sau",
    ],
  },
  {
    title: "Tuyển sinh",
    module: "admissions",
    questions: [
      "Tuần này có bao nhiêu hồ sơ tuyển sinh mới?",
      "Hôm nay có hồ sơ tuyển sinh mới nào?",
      "Tháng này có bao nhiêu hồ sơ tuyển sinh mới?",
      "Tháng trước có bao nhiêu hồ sơ tuyển sinh mới?",
      "Hồ sơ nào cần gọi lại hôm nay?",
      "Hồ sơ tuyển sinh tôi phụ trách",
      "Tổng hợp hồ sơ tuyển sinh theo trạng thái.",
    ],
  },
  {
    title: "Học sinh, lớp, nhân sự",
    module: "dashboard",
    questions: [
      "Toàn trường (trong phạm vi tôi xem) có bao nhiêu học sinh, chia theo khối?",
      "Sĩ số từng lớp",
      "Trường có bao nhiêu lớp?",
      "Có bao nhiêu nhân sự đang làm việc?",
    ],
  },
  {
    title: "Điểm danh",
    module: "attendance",
    questions: [
      "Hôm nay lớp nào chưa xác nhận điểm danh?",
      "Hôm nay có bao nhiêu học sinh vắng?",
      "Điểm danh hôm qua thế nào?",
    ],
  },
  {
    title: "Tài chính",
    module: "finance",
    questions: [
      "Tổng thu, tổng chi tháng này là bao nhiêu?",
      "Thu chi tháng trước",
      "Thu chi tuần này",
      "Tổng thu chi năm nay",
      "Có bao nhiêu khoản thu/chi đang chờ duyệt?",
    ],
  },
  {
    title: "Thông báo",
    module: "announcements",
    questions: [
      "Tuần này có thông báo mới nào?",
      "Hôm nay có thông báo gì?",
      "Thông báo trong tháng này",
    ],
  },
  {
    title: "Thực đơn",
    module: "menus",
    questions: [
      "Thực đơn bán trú tuần này thế nào?",
      "Hôm nay học sinh ăn gì?",
      "Ngày mai bữa trưa có món gì?",
      "Thực đơn tuần sau",
    ],
  },
  {
    title: "Tin nhắn",
    module: "chat",
    questions: ["Tôi có tin nhắn nào chưa đọc?"],
  },
];

export function suggestionsFor(role: AppRole, hasAdmissions: boolean): SuggestionGroup[] {
  return GROUPS.filter((g) => (g.module === "admissions" ? hasAdmissions : can(role, MODULE_ACCESS[g.module]))).map(({ title, questions }) => ({
    title,
    questions,
  }));
}
