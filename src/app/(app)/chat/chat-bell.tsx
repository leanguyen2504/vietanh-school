"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ChatIcon } from "@/components/top-icons";
import { CHAT_READ_EVENT, realtimeClient } from "@/lib/supabase/realtime";

/** Biểu tượng Tin nhắn trên thanh đầu trang: số tin chưa đọc, cập nhật ngay khi có tin mới. */
export function ChatBell({ meId, initial }: { meId: string; initial: number }) {
  const [count, setCount] = useState(initial);
  const path = usePathname();
  const pathRef = useRef(path);
  pathRef.current = path;

  const countRef = useRef(initial);

  useEffect(() => { countRef.current = initial; setCount(initial); }, [initial]);

  useEffect(() => {
    let cancelled = false;
    let cleanup = () => {};
    const refetch = async () => {
      const sb = await realtimeClient();
      const { data } = await sb.rpc("chat_unread_total");
      if (!cancelled && typeof data === "number") { countRef.current = data; setCount(data); }
      return data as number | null;
    };
    (async () => {
      const sb = await realtimeClient();
      if (cancelled) return;
      const channel = sb
        .channel(`chat-bell-${meId}`)
        .on("postgres_changes", { event: "INSERT", schema: "public", table: "chat_messages" }, async (payload) => {
          const m = payload.new as { room_id: string; sender_id: string | null; body: string };
          if (m.sender_id === meId) return;
          const viewing = pathRef.current === `/chat/${m.room_id}` && !document.hidden;
          if (viewing) return;
          // Hỏi lại tổng số: cuộc trò chuyện đã tắt thông báo không cộng vào, và không hiện thông báo
          const before = countRef.current;
          const now = await refetch();
          if (typeof now !== "number" || now <= before) return;
          if (document.hidden && "Notification" in window && Notification.permission === "granted") {
            const n = new Notification("Tin nhắn mới", { body: m.body.slice(0, 120), tag: `chat-${m.room_id}` });
            n.onclick = () => { window.focus(); window.location.href = `/chat/${m.room_id}`; };
          }
        })
        .subscribe();
      cleanup = () => { sb.removeChannel(channel); };
    })();
    window.addEventListener(CHAT_READ_EVENT, refetch);
    return () => {
      cancelled = true;
      cleanup();
      window.removeEventListener(CHAT_READ_EVENT, refetch);
    };
  }, [meId]);

  return (
    <Link href="/chat" className="relative rounded-lg p-2 text-muted hover:bg-page hover:text-ink" aria-label={`Tin nhắn${count ? `, ${count} chưa đọc` : ""}`} title="Tin nhắn">
      <ChatIcon />
      {count > 0 && (
        <span className="absolute right-0 top-0 flex h-4 min-w-4 items-center justify-center rounded-full bg-danger px-1 text-[10px] font-semibold text-white ring-2 ring-surface">
          {count > 99 ? "99+" : count}
        </span>
      )}
    </Link>
  );
}
