/** Các ô nội dung của website công khai, nhóm theo trang. Tên khóa khớp bảng site_content. */
export const SITE_CONTENT_KEYS: { key: string; label: string; group: string; long?: boolean; hint?: string }[] = [
  { key: "hero_title", label: "Dòng chữ lớn trên trang chủ", group: "Trang chủ" },
  { key: "hero_subtitle", label: "Câu giới thiệu ngắn dưới dòng chữ lớn", group: "Trang chủ" },
  { key: "hero_image", label: "Link ảnh nền trang chủ", group: "Trang chủ", hint: "Dùng nút \"Chọn ảnh\" hoặc dán link ảnh" },
  { key: "intro", label: "Về nhà trường", group: "Giới thiệu", long: true },
  { key: "mission", label: "Sứ mệnh và tầm nhìn", group: "Giới thiệu", long: true },
  { key: "facilities", label: "Đội ngũ và cơ sở vật chất", group: "Giới thiệu", long: true },
  { key: "achievements", label: "Thành tích nhà trường", group: "Giới thiệu", long: true },
  { key: "admissions_info", label: "Thông tin tuyển sinh (đối tượng, hồ sơ, học phí, lịch…)", group: "Tuyển sinh", long: true },
  { key: "school_name", label: "Tên trường", group: "Liên hệ" },
  { key: "address", label: "Địa chỉ", group: "Liên hệ" },
  { key: "phone", label: "Điện thoại / Hotline", group: "Liên hệ" },
  { key: "email", label: "Email", group: "Liên hệ" },
  { key: "office_hours", label: "Giờ làm việc", group: "Liên hệ" },
  { key: "facebook", label: "Link fanpage Facebook", group: "Liên hệ" },
];
