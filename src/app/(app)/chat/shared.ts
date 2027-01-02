export type Msg = {
  id: number;
  sender_id: string | null;
  body: string;
  created_at: string;
  pinned_at?: string | null;
  pinned_by?: string | null;
  file_path?: string | null;
  file_name?: string | null;
  file_size?: number | null;
  file_type?: string | null;
  recalled_at?: string | null;
  edited_at?: string | null;
  reply_to?: number | null;
  reactions?: Record<string, string> | null;
};

/** Cột tin nhắn cần tải. Chưa chạy 0036 thì dùng bộ cột cũ và ẩn các chức năng mới. */
export const MSG_COLS_BASE = "id, sender_id, body, created_at, pinned_at, pinned_by, file_path, file_name, file_size, file_type";
export const MSG_COLS = `${MSG_COLS_BASE}, recalled_at, edited_at, reply_to, reactions`;
export const MAX_PINS = 10;
/** Khớp danh sách trong hàm chat_react (0036) */
export const REACTIONS = ["👍", "❤️", "😆", "😮", "😢", "🙏"] as const;
export const EDIT_MINUTES = 15;

/** Còn sửa được: tin chữ của mình, chưa thu hồi, trong 15 phút (máy chủ kiểm tra lại) */
export const canEdit = (m: Msg, meId: string, now = Date.now()) =>
  m.sender_id === meId && !m.recalled_at && !m.file_path && now - new Date(m.created_at).getTime() < EDIT_MINUTES * 60e3;

/** Gộp cảm xúc: [["👍", 2], …], nhiều nhất đứng trước */
export function groupReactions(r?: Record<string, string> | null): [string, number][] {
  const n = new Map<string, number>();
  Object.values(r ?? {}).forEach((e) => n.set(e, (n.get(e) ?? 0) + 1));
  return [...n.entries()].sort((a, b) => b[1] - a[1]);
}

/** Người (trừ mình) đã đọc đến tin này */
export const seenBy = (m: Msg, reads: Record<string, string>, meId: string) =>
  Object.keys(reads).filter((id) => id !== meId && new Date(reads[id]).getTime() >= new Date(m.created_at).getTime());

/** Yêu cầu khung chat cuộn đến một tin (từ bảng tìm kiếm) */
export const CHAT_JUMP_EVENT = "chat:jump";
