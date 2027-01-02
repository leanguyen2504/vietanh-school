/** Loại tệp gửi được trong Tin nhắn (khớp bucket chat-files, migration 0033). Không có video để tiết kiệm dữ liệu. */
export const CHAT_FILE_TYPES: Record<string, string> = {
  jpg: "image/jpeg", png: "image/png", webp: "image/webp", gif: "image/gif",
  pdf: "application/pdf", txt: "text/plain", csv: "text/csv",
  doc: "application/msword", docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  xls: "application/vnd.ms-excel", xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  ppt: "application/vnd.ms-powerpoint", pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  zip: "application/zip", mp3: "audio/mpeg",
};
export const CHAT_MAX_MB = 10;
export const CHAT_MAX_FILES = 10;
export const CHAT_ACCEPT = ["image/*", ...Object.keys(CHAT_FILE_TYPES).map((e) => `.${e}`)].join(",");

const IMAGE_IN = ["jpg", "jpeg", "jfif", "png", "webp", "gif", "heic", "heif", "bmp", "avif"];

export const fileExt = (name: string) => (/\.([a-z0-9]+)$/i.exec(name.trim())?.[1] ?? "").toLowerCase();
export const isImageName = (name: string) => IMAGE_IN.includes(fileExt(name));
export const isImageType = (type?: string | null) => !!type && /^image\/(jpeg|png|webp|gif)$/.test(type);

/** Lý do không gửi được tệp, hoặc null nếu hợp lệ. Ảnh được thu nhỏ trước khi gửi nên chưa xét dung lượng (trừ gif). */
export function chatFileError(file: { name: string; type: string; size: number }): string | null {
  const ext = fileExt(file.name);
  if (file.type.startsWith("video/") || ["mp4", "mov", "avi", "mkv", "webm", "m4v"].includes(ext)) return `“${file.name}” là video. Tin nhắn không gửi video để tiết kiệm dữ liệu.`;
  const image = isImageName(file.name);
  if (!image && !CHAT_FILE_TYPES[ext]) return `Không gửi được “${file.name}”. Chỉ nhận ảnh, PDF, Word, Excel, PowerPoint, txt, csv, zip, mp3.`;
  if (!file.size) return `“${file.name}” là tệp trống.`;
  if ((!image || ext === "gif") && file.size > CHAT_MAX_MB * 1024 * 1024) return `“${file.name}” lớn hơn ${CHAT_MAX_MB} MB.`;
  return null;
}

export function fileSize(n?: number | null): string {
  if (!n) return "";
  return n < 1024 * 1024 ? `${Math.max(1, Math.round(n / 1024))} KB` : `${(n / 1024 / 1024).toFixed(1).replace(".", ",")} MB`;
}

/** Tên tệp để lưu: tối đa 200 ký tự, giữ phần đuôi. */
export function cleanName(name: string, ext: string): string {
  const base = name.trim().replace(/\.[a-z0-9]+$/i, "").replace(/[\u0000-\u001f/\\]+/g, " ").trim() || "tep";
  return `${base.slice(0, 199 - ext.length)}.${ext}`;
}
