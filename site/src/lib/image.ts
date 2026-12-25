/**
 * Ảnh có sẵn trong mã nguồn (public/images/truong, public/images/tin-tuc) có thêm bản WebP rộng 640px
 * ở public/images/w640 để điện thoại tải nhẹ hơn. Thêm ảnh mới: tạo bản 640px cùng tên rồi ghi vào danh sách dưới
 * (kèm chiều rộng ảnh gốc). Ảnh không có trong danh sách vẫn hiện bình thường bằng ảnh gốc.
 */
const WIDTHS: Record<string, number> = {
  "tin-tuc/timo-2026-doi-tuyen-1": 1800,
  "tin-tuc/timo-2026-doi-tuyen-2": 1800,
  "truong/ban-tru-1": 1200,
  "truong/ban-tru-2": 1024,
  "truong/gioi-thieu-1": 1200,
  "truong/gioi-thieu-2": 1200,
  "truong/gioi-thieu-3": 1200,
  "truong/gioi-thieu-4": 1200,
  "truong/hero": 1380,
  "truong/phong-am-nhac-1": 1200,
  "truong/phong-am-nhac-2": 1200,
  "truong/phong-art-1": 1200,
  "truong/phong-art-2": 1200,
  "truong/phong-hoc-1": 1200,
  "truong/phong-hoc-2": 1200,
  "truong/phong-ict-1": 1200,
  "truong/phong-ict-2": 1200,
  "truong/phong-khoa-hoc-cong-nghe-1": 1181,
  "truong/phong-khoa-hoc-cong-nghe-2": 1200,
  "truong/phong-lab-1": 1200,
  "truong/phong-lab-2": 1200,
  "truong/phong-lich-su-dia-ly-1": 1200,
  "truong/phong-lich-su-dia-ly-2": 1200,
  "truong/phong-studio-1": 1200,
  "truong/phong-studio-2": 1200,
  "truong/phong-tieng-anh-1": 1200,
  "truong/phong-tieng-anh-2": 1200,
  "truong/the-chat-1": 1200,
  "truong/the-chat-2": 1200,
  "truong/thu-vien-1": 1200,
  "truong/thu-vien-2": 1200,
  "truong/van-hoc-toan-thuc-te-1": 1200,
  "truong/van-hoc-toan-thuc-te-2": 1200,
};

export function responsive(src: string): { src: string; srcSet?: string } {
  const key = /\/images\/((?:truong|tin-tuc)\/[\w-]+)\.jpg$/i.exec(src)?.[1];
  const w = key ? WIDTHS[key] : undefined;
  return w ? { src, srcSet: `/images/w640/${key}.webp 640w, ${src} ${w}w` } : { src };
}
