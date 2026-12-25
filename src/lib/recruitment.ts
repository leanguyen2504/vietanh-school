export const JOB_CATEGORIES = ["Giáo viên", "Nhân viên văn phòng", "Kế toán", "Y tế / Bán trú", "Bếp ăn / Phụ bếp", "Bảo vệ", "Lao công / Vệ sinh", "Khác"];
export const JOB_TYPES = ["Toàn thời gian", "Bán thời gian", "Thời vụ", "Thỉnh giảng"];
export const JOB_SUBJECTS = ["Toán", "Ngữ văn", "Tiếng Anh", "Khoa học tự nhiên", "Lịch sử và Địa lý", "GDCD", "Tin học", "Công nghệ", "Âm nhạc", "Mỹ thuật", "Giáo dục thể chất", "Vật lý", "Hóa học", "Sinh học", "Lịch sử", "Địa lý", "Giáo dục kinh tế và pháp luật", "Giáo dục quốc phòng và an ninh", "Chủ nhiệm, văn hóa Tiểu học", "Trợ giảng Tiếng Anh"];
export const JOB_LEVELS = ["Tiểu học", "THCS", "Tiểu học và THCS", "THPT", "THCS và THPT"];
export const JOB_MODES = ["Trực tiếp", "Online", "Kết hợp"];
export const JOB_STATUS: Record<string, string> = { draft: "Bản nháp / chờ duyệt", open: "Đang tuyển", closed: "Đã đóng" };
export const JOB_STATUS_TONE: Record<string, any> = { draft: "neutral", open: "success", closed: "warning" };
export const APP_STATUS: Record<string, string> = {
  new: "Mới nhận", contacted: "Đã liên hệ", interview: "Hẹn phỏng vấn", hired: "Đã tuyển", rejected: "Không phù hợp",
};
export const APP_STATUS_TONE: Record<string, any> = { new: "brand", contacted: "info", interview: "warning", hired: "success", rejected: "neutral" };

/** Năm học dạng 2027-2028 */
export const YEAR_RE = /^\d{4}-\d{4}$/;
