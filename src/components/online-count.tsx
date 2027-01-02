"use client";

import { useEffect, useState } from "react";
import clsx from "clsx";
import { realtimeClient } from "@/lib/supabase/realtime";
import { setOnlineIds } from "@/lib/online";

/** Giới hạn kết nối Realtime đồng thời của gói Supabase miễn phí. */
export const REALTIME_LIMIT = 200;

export type Online = { people: number; tabs: number; ready: boolean };

/**
 * Đếm người đang mở web bằng Supabase Realtime Presence.
 * Dùng chung kết nối Realtime sẵn có (tin nhắn), không tạo thêm kết nối, không ghi gì vào cơ sở dữ liệu.
 */
export function useOnlineCount(meId: string): Online {
  const [state, setState] = useState<Online>({ people: 0, tabs: 0, ready: false });

  useEffect(() => {
    let cancelled = false;
    let cleanup = () => {};
    (async () => {
      const sb = await realtimeClient();
      if (cancelled) return;
      const channel = sb.channel("online-users", { config: { presence: { key: meId } } });
      channel
        .on("presence", { event: "sync" }, () => {
          const s = channel.presenceState();
          const keys = Object.keys(s);
          setOnlineIds(keys);
          setState({ people: keys.length, tabs: keys.reduce((n, k) => n + s[k].length, 0), ready: true });
        })
        .subscribe(async (status) => {
          if (status === "SUBSCRIBED") await channel.track({ at: new Date().toISOString() });
        });
      cleanup = () => { sb.removeChannel(channel); };
    })();
    return () => {
      cancelled = true;
      cleanup();
    };
  }, [meId]);

  return state;
}

export function OnlineBadge({ online }: { online: Online }) {
  const ratio = online.tabs / REALTIME_LIMIT;
  const tone = ratio >= 0.9 ? "bg-danger" : ratio >= 0.7 ? "bg-warning" : "bg-success";
  return (
    <div
      className="flex items-center gap-2 border-t border-white/10 px-4 py-3 text-xs text-white/70"
      title={`${online.people} người đang online, ${online.tabs} tab đang mở. Gói Supabase miễn phí cho tối đa ${REALTIME_LIMIT} kết nối cùng lúc (mỗi tab là một kết nối).`}
      aria-live="polite"
    >
      <span className={clsx("h-2 w-2 shrink-0 rounded-full", online.ready ? tone : "bg-white/40")} aria-hidden />
      {online.ready ? (
        <span>
          <span className="font-semibold text-white">{online.people}</span>/{REALTIME_LIMIT} đang online
          {online.tabs > online.people && <span> · {online.tabs} tab</span>}
        </span>
      ) : (
        <span>Đang đếm người online…</span>
      )}
    </div>
  );
}
