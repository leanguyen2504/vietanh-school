/** Tạo đường dẫn từ tiêu đề: "Tuyển giáo viên Tiếng Anh" -> "tuyen-giao-vien-tieng-anh-ab12" */
export function makeSlug(title: string) {
  const base = title.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[đĐ]/g, "d").toLowerCase()
    .replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 80).replace(/-+$/, "");
  return `${base || "bai-viet"}-${crypto.randomUUID().slice(0, 4)}`;
}
