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
};

/** Cột tin nhắn cần tải. Chưa chạy 0034 thì không có cột tệp; chưa chạy 0014 thì không có cột ghim. */
export const MSG_COLS = "id, sender_id, body, created_at, pinned_at, pinned_by, file_path, file_name, file_size, file_type";
export const MSG_COLS_PIN = "id, sender_id, body, created_at, pinned_at, pinned_by";
export const MSG_COLS_OLD = "id, sender_id, body, created_at";
export const MAX_PINS = 10;
