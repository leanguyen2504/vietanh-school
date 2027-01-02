"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import clsx from "clsx";
import { BellOff, BellRing, Pin, Plus, Search, Users } from "lucide-react";
import { OnlineDot, OnlinePeople } from "./online";
import { CHAT_READ_EVENT, realtimeClient } from "@/lib/supabase/realtime";

export type RoomRow = {
  room_id: string;
  kind: "direct" | "group";
  title: string;
  other_id: string | null;
  member_count: number;
  last_body: string | null;
  last_sender: string | null;
  last_at: string | null;
  unread: number;
  muted?: boolean;
  pinned?: boolean;
};

const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/g, "d").replace(/Đ/g, "D").toLowerCase();

function shortTime(iso: string | null) {
  if (!iso) return "";
  const d = new Date(iso);
  const tz = "Asia/Ho_Chi_Minh";
  const day = (x: Date) => x.toLocaleDateString("en-CA", { timeZone: tz });
  if (day(d) === day(new Date())) return d.toLocaleTimeString("vi-VN", { timeZone: tz, hour: "2-digit", minute: "2-digit" });
  return d.toLocaleDateString("vi-VN", { timeZone: tz, day: "2-digit", month: "2-digit" });
}

/** Danh sách cuộc trò chuyện (cột trái), tự làm mới khi có tin mới. */
export function RoomList({ rooms, meId, people }: { rooms: RoomRow[]; meId: string; people: { id: string; name: string }[] }) {
  const path = usePathname();
  const router = useRouter();
  const [q, setQ] = useState("");
  const [canNotify, setCanNotify] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const inRoom = /^\/chat\/[0-9a-f-]{36}$/.test(path);

  useEffect(() => {
    setCanNotify("Notification" in window && Notification.permission === "default");
    let cancelled = false;
    let cleanup = () => {};
    const refresh = () => {
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => router.refresh(), 400);
    };
    (async () => {
      const sb = await realtimeClient();
      if (cancelled) return;
      const channel = sb
        .channel(`chat-list-${meId}`)
        .on("postgres_changes", { event: "INSERT", schema: "public", table: "chat_messages" }, refresh)
        .on("postgres_changes", { event: "UPDATE", schema: "public", table: "chat_messages" }, refresh)
        .subscribe();
      cleanup = () => { sb.removeChannel(channel); };
    })();
    window.addEventListener(CHAT_READ_EVENT, refresh);
    return () => {
      cancelled = true;
      cleanup();
      window.removeEventListener(CHAT_READ_EVENT, refresh);
      if (timer.current) clearTimeout(timer.current);
    };
  }, [meId, router]);

  const shown = useMemo(() => {
    const nq = norm(q.trim());
    return nq ? rooms.filter((r) => norm(r.title).includes(nq)) : rooms;
  }, [rooms, q]);

  return (
    <aside className={clsx("flex min-h-0 flex-col border-line bg-surface md:w-80 md:shrink-0 md:border-r", inRoom ? "hidden md:flex" : "flex flex-1 md:flex-none")}>
      <div className="flex items-center justify-between gap-2 border-b border-line px-3 py-2">
        <h1 className="font-semibold text-ink">Tin nhắn</h1>
        <Link href="/chat/new" className="inline-flex items-center gap-1 rounded-lg bg-brand px-2.5 py-1.5 text-xs font-medium text-white hover:bg-brand-dark">
          <Plus className="h-4 w-4" aria-hidden /> Cuộc trò chuyện mới
        </Link>
      </div>
      <OnlinePeople people={people} meId={meId} />
      <label className="mx-3 mt-2 flex items-center gap-2 rounded-lg border border-line bg-page px-2">
        <Search className="h-4 w-4 text-muted" aria-hidden />
        <span className="sr-only">Tìm cuộc trò chuyện</span>
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Tìm theo tên người hoặc nhóm…" className="w-full bg-transparent py-1.5 text-sm outline-none" />
      </label>
      {canNotify && (
        <button
          type="button"
          onClick={() => Notification.requestPermission().then(() => setCanNotify(false))}
          className="mx-3 mt-2 flex items-center gap-2 rounded-lg border border-brand/30 bg-brand-soft px-2 py-1.5 text-left text-xs text-brand-dark"
        >
          <BellRing className="h-4 w-4 shrink-0" aria-hidden /> Bật thông báo trên máy để biết khi có tin mới lúc đang mở trang khác
        </button>
      )}
      <ul className="mt-2 min-h-0 flex-1 overflow-y-auto">
        {shown.map((r) => {
          const active = path === `/chat/${r.room_id}`;
          return (
            <li key={r.room_id}>
              <Link href={`/chat/${r.room_id}`} className={clsx("flex gap-3 px-3 py-2.5 hover:bg-page", active && "bg-brand-soft")}>
                <span className={clsx("relative flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-sm font-semibold", r.kind === "group" ? "bg-info/10 text-info" : "bg-brand-soft text-brand-dark")}>
                  {r.kind === "group" ? <Users className="h-5 w-5" aria-hidden /> : r.title.trim().split(/\s+/).pop()?.[0]?.toUpperCase()}
                  {r.kind === "direct" && <OnlineDot id={r.other_id} className="absolute bottom-0 right-0 h-3 w-3 ring-2 ring-surface" />}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-baseline justify-between gap-2">
                    <span className={clsx("truncate text-sm", r.unread ? "font-semibold text-ink" : "font-medium text-ink")}>{r.title}</span>
                    <span className="flex shrink-0 items-center gap-1 text-[11px] text-muted">{r.pinned && <Pin className="h-3 w-3" aria-label="Đã ghim" />}{r.muted && <BellOff className="h-3 w-3" aria-label="Đã tắt thông báo" />}{shortTime(r.last_at)}</span>
                  </span>
                  <span className="flex items-center justify-between gap-2">
                    <span className={clsx("truncate text-xs", r.unread ? "font-medium text-ink" : "text-muted")}>
                      {r.last_body ? `${r.kind === "group" && r.last_sender ? r.last_sender.split(/\s+/).pop() + ": " : ""}${r.last_body}` : r.kind === "group" ? `${r.member_count} thành viên` : "Chưa có tin nhắn"}
                    </span>
                    {r.unread > 0 && (
                      <span className={clsx("flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full px-1.5 text-[11px] font-semibold text-white", r.muted ? "bg-muted" : "bg-danger")}>{r.unread > 99 ? "99+" : r.unread}</span>
                    )}
                  </span>
                </span>
              </Link>
            </li>
          );
        })}
        {shown.length === 0 && (
          <li className="px-4 py-8 text-center text-sm text-muted">
            {rooms.length ? "Không tìm thấy cuộc trò chuyện." : "Chưa có cuộc trò chuyện nào. Bấm “Cuộc trò chuyện mới” để nhắn cho đồng nghiệp hoặc tạo nhóm."}
          </li>
        )}
      </ul>
    </aside>
  );
}
