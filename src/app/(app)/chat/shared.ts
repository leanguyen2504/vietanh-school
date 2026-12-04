export type Msg = {
  id: number;
  sender_id: string | null;
  body: string;
  created_at: string;
  pinned_at?: string | null;
  pinned_by?: string | null;
};

/** Cột tin nhắn cần tải. Bản cũ (chưa chạy 0014) không có cột ghim. */
export const MSG_COLS = "id, sender_id, body, created_at, pinned_at, pinned_by";
export const MSG_COLS_OLD = "id, sender_id, body, created_at";
export const MAX_PINS = 10;
