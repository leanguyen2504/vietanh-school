import { createClient } from "@/lib/supabase/client";

/** Client trình duyệt đã gắn phiên đăng nhập cho Realtime (để RLS lọc đúng tin của từng người). */
export async function realtimeClient() {
  const supabase = createClient();
  const { data: { session } } = await supabase.auth.getSession();
  if (session) await supabase.realtime.setAuth(session.access_token);
  return supabase;
}

/** Báo cho thanh đầu trang và danh sách cuộc trò chuyện cập nhật số tin chưa đọc. */
export const CHAT_READ_EVENT = "chat:read";
export const announceChatRead = () => window.dispatchEvent(new Event(CHAT_READ_EVENT));
