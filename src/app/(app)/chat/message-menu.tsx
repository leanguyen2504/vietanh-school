"use client";

import { useEffect, useRef, useState } from "react";
import clsx from "clsx";
import { Copy, EyeOff, Forward, Loader2, Pencil, Pin, PinOff, Reply, Undo2, Users, X } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { uploadChatFile } from "./attachments";
import type { RoomRow } from "./room-list";
import { canEdit, REACTIONS, type Msg } from "./shared";

export type MenuAt = { m: Msg; x: number; y: number; up: boolean };
export type MsgAction = "reply" | "copy" | "forward" | "edit" | "pin" | "hide" | "recall";

/** Menu của một tin nhắn: cảm xúc và các thao tác */
export function MessageMenu({ at, meId, onReact, onAction, onClose }: {
  at: MenuAt; meId: string; onReact: (m: Msg, emoji: string | null) => void; onAction: (a: MsgAction, m: Msg) => void; onClose: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const { m } = at;
  const mine = m.sender_id === meId;
  const live = !m.recalled_at;
  useEffect(() => {
    ref.current?.querySelector<HTMLButtonElement>("button")?.focus();
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", key);
    window.addEventListener("resize", onClose);
    return () => { window.removeEventListener("keydown", key); window.removeEventListener("resize", onClose); };
  }, [onClose]);
  const items: [MsgAction, string, typeof Copy, boolean, boolean?][] = [
    ["reply", "Trả lời", Reply, live],
    ["copy", "Sao chép", Copy, live && (!m.file_path || m.body !== m.file_name)],
    ["forward", "Chuyển tiếp", Forward, live],
    ["edit", "Sửa tin", Pencil, canEdit(m, meId)],
    ["pin", m.pinned_at ? "Bỏ ghim" : "Ghim tin", m.pinned_at ? PinOff : Pin, live],
    ["hide", "Xóa ở phía tôi", EyeOff, true],
    ["recall", "Thu hồi với mọi người", Undo2, mine && live, true],
  ];
  return (
    <>
      <div className="fixed inset-0 z-40" onClick={onClose} aria-hidden />
      <div
        ref={ref} role="menu" aria-label="Thao tác với tin nhắn"
        className="fixed z-50 w-56 overflow-hidden rounded-xl border border-line bg-surface shadow-lg"
        style={{ left: at.x, ...(at.up ? { bottom: at.y } : { top: at.y }) }}
      >
        {live && (
          <div className="flex justify-between border-b border-line px-2 py-1.5">
            {REACTIONS.map((e) => {
              const on = m.reactions?.[meId] === e;
              return (
                <button key={e} type="button" onClick={() => onReact(m, on ? null : e)} aria-label={on ? `Bỏ ${e}` : `Thả ${e}`} aria-pressed={on} className={clsx("rounded-full p-1 text-lg leading-none hover:bg-page", on && "bg-brand-soft")}>{e}</button>
              );
            })}
          </div>
        )}
        {items.filter((i) => i[3]).map(([a, label, Icon, , danger]) => (
          <button key={a} type="button" role="menuitem" onClick={() => onAction(a, m)} className={clsx("flex w-full items-center gap-2.5 px-3 py-2 text-left text-sm hover:bg-page", danger ? "text-danger" : "text-ink")}>
            <Icon className="h-4 w-4 shrink-0" aria-hidden /> {label}
          </button>
        ))}
      </div>
    </>
  );
}

/** Chuyển tiếp một tin (chữ hoặc tệp) sang cuộc trò chuyện khác */
export function ForwardDialog({ m, meId, onClose }: { m: Msg; meId: string; onClose: () => void }) {
  const [rooms, setRooms] = useState<RoomRow[] | null>(null);
  const [sent, setSent] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    createClient().rpc("chat_my_rooms").then(({ data, error: e }) => (e ? setError("Không tải được danh sách.") : setRooms((data ?? []) as RoomRow[])));
  }, []);
  const to = async (room: string) => {
    setBusy(room);
    setError(null);
    try {
      let att = null;
      if (m.file_path) {
        const res = await fetch(`/api/files/chat/${m.id}?tai`);
        if (!res.ok) throw new Error("Không lấy được tệp để chuyển tiếp.");
        att = await uploadChatFile(room, meId, new File([await res.blob()], m.file_name ?? "tep", { type: m.file_type ?? "" }));
      }
      const body = m.file_path && m.body === m.file_name ? att!.file_name : m.body;
      const { error: e } = await createClient().from("chat_messages").insert({ room_id: room, sender_id: meId, body, ...att });
      if (e) throw new Error("Chưa chuyển tiếp được, vui lòng thử lại.");
      setSent((p) => new Set(p).add(room));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Chưa chuyển tiếp được.");
    } finally {
      setBusy(null);
    }
  };
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-label="Chuyển tiếp tin nhắn" onClick={(e) => e.stopPropagation()} className="flex max-h-[70dvh] w-full max-w-sm flex-col rounded-xl bg-surface shadow-lg">
        <div className="flex items-center justify-between border-b border-line px-4 py-2.5">
          <h3 className="font-semibold text-ink">Chuyển tiếp đến</h3>
          <button type="button" onClick={onClose} className="rounded p-1 text-muted hover:bg-page" aria-label="Đóng"><X className="h-5 w-5" /></button>
        </div>
        <p className="line-clamp-2 border-b border-line bg-page px-4 py-2 text-xs text-muted">{m.body}</p>
        {error && <p role="alert" className="px-4 pt-2 text-xs text-danger">{error}</p>}
        <ul className="min-h-0 flex-1 overflow-y-auto p-2">
          {!rooms && !error && <li className="p-4 text-center text-sm text-muted">Đang tải…</li>}
          {rooms?.map((r) => (
            <li key={r.room_id} className="flex items-center justify-between gap-2 rounded-lg px-2 py-1.5 hover:bg-page">
              <span className="flex min-w-0 items-center gap-2 text-sm text-ink">{r.kind === "group" && <Users className="h-4 w-4 shrink-0 text-muted" aria-hidden />}<span className="truncate">{r.title}</span></span>
              <button type="button" disabled={!!busy || sent.has(r.room_id)} onClick={() => to(r.room_id)} className="shrink-0 rounded-lg border border-line bg-white px-2.5 py-1 text-xs font-medium text-ink hover:bg-page disabled:opacity-60">
                {busy === r.room_id ? <Loader2 className="h-4 w-4 animate-spin" /> : sent.has(r.room_id) ? "Đã gửi" : "Gửi"}
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
