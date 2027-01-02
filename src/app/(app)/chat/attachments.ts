import { createClient } from "@/lib/supabase/client";
import { CHAT_FILE_TYPES, CHAT_MAX_MB, cleanName, fileExt, isImageName } from "@/lib/chat-files";

/** Thu nhỏ ảnh trên máy (tối đa 1600px, JPEG) trước khi gửi để tiết kiệm dữ liệu. Giữ nguyên ảnh động gif. */
async function shrink(file: File): Promise<Blob> {
  let bmp: ImageBitmap;
  try {
    bmp = await createImageBitmap(file);
  } catch {
    throw new Error(`Không đọc được ảnh “${file.name}”. Hãy đổi sang jpg hoặc png.`);
  }
  const scale = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(bmp.width * scale));
  canvas.height = Math.max(1, Math.round(bmp.height * scale));
  const g = canvas.getContext("2d")!;
  g.fillStyle = "#fff";
  g.fillRect(0, 0, canvas.width, canvas.height);
  g.drawImage(bmp, 0, 0, canvas.width, canvas.height);
  bmp.close();
  return new Promise((res, rej) => canvas.toBlob((b) => (b ? res(b) : rej(new Error("Không đọc được ảnh."))), "image/jpeg", 0.85));
}

/** Tải một tệp vào kho riêng của cuộc trò chuyện; trả về đường dẫn và tên để ghi vào tin nhắn. */
export async function uploadChatFile(roomId: string, meId: string, file: File): Promise<{ file_path: string; file_name: string }> {
  const src = fileExt(file.name);
  const toJpeg = isImageName(file.name) && src !== "gif";
  const blob = toJpeg ? await shrink(file) : file;
  const ext = toJpeg ? "jpg" : src;
  if (blob.size > CHAT_MAX_MB * 1024 * 1024) throw new Error(`“${file.name}” lớn hơn ${CHAT_MAX_MB} MB.`);
  const path = `${roomId}/${meId}/${crypto.randomUUID()}.${ext}`;
  const type = CHAT_FILE_TYPES[ext];
  // Đặt lại loại tệp theo đuôi: máy Windows đôi khi báo sai hoặc để trống
  const { error } = await createClient().storage.from("chat-files").upload(path, new Blob([blob], { type }), { contentType: type, upsert: false });
  if (error) throw new Error(`Chưa tải được “${file.name}”. Vui lòng thử lại.`);
  return { file_path: path, file_name: cleanName(file.name, ext) };
}
