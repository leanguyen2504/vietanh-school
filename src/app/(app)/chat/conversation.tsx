"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import clsx from "clsx";
import { ChevronDown, ChevronUp, Loader2, Pin, PinOff, SendHorizontal } from "lucide-react";
import { announceChatRead, realtimeClient } from "@/lib/supabase/realtime";
import { createClient } from "@/lib/supabase/client";
import { MAX_PINS, MSG_COLS, MSG_COLS_OLD, type Msg } from "./shared";

const byPinned = (a: Msg, b: Msg) => (b.pinned_at ?? "").localeCompare(a.pinned_at ?? "");

const MAX = 2000;
const PAGE = 50;
const TZ = "Asia/Ho_Chi_Minh";
const dayKey = (iso: string) => new Date(iso).toLocaleDateString("en-CA", { timeZone: TZ });
const dayLabel = (iso: string) => {
  const k = dayKey(iso);
  if (k === dayKey(new Date().toISOString())) return "Hôm nay";
  if (k === dayKey(new Date(Date.now() - 864e5).toISOString())) return "Hôm qua";
  return new Date(iso).toLocaleDateString("vi-VN", { timeZone: TZ, weekday: "long", day: "2-digit", month: "2-digit", year: "numeric" });
};
const hhmm = (iso: string) => new Date(iso).toLocaleTimeString("vi-VN", { timeZone: TZ, hour: "2-digit", minute: "2-digit" });

/** Khung trò chuyện: hiện tin, nhận tin mới tức thì, gửi tin chữ. */
export function Conversation({ roomId, meId, isGroup, names, initial, pinned, canPin, hasMore: more0 }: {
  roomId: string; meId: string; isGroup: boolean; names: Record<string, string>; initial: Msg[]; pinned: Msg[]; canPin: boolean; hasMore: boolean;
}) {
  const cols = canPin ? MSG_COLS : MSG_COLS_OLD;
  const [msgs, setMsgs] = useState<Msg[]>(initial);
  const [pins, setPins] = useState<Msg[]>([...pinned].sort(byPinned));
  const [pinsOpen, setPinsOpen] = useState(false);
  const [pinBusy, setPinBusy] = useState<number | null>(null);
  const [flash, setFlash] = useState<number | null>(null);
  const [hasMore, setHasMore] = useState(more0);
  const [loadingOld, setLoadingOld] = useState(false);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const stick = useRef(true);
  const keepOffset = useRef<number | null>(null);
  const readTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const markRead = useCallback(() => {
    if (readTimer.current) clearTimeout(readTimer.current);
    readTimer.current = setTimeout(async () => {
      await createClient().rpc("chat_mark_read", { p_room: roomId });
      announceChatRead();
    }, 300);
  }, [roomId]);

  const add = useCallback((m: Msg) => setMsgs((prev) => (prev.some((x) => x.id === m.id) ? prev : [...prev, m])), []);

  // Tin được ghim / bỏ ghim: cập nhật trong khung chat và thanh tin ghim
  const applyPin = useCallback((m: Pick<Msg, "id" | "pinned_at" | "pinned_by"> & Partial<Msg>) => {
    setMsgs((prev) => prev.map((x) => (x.id === m.id ? { ...x, pinned_at: m.pinned_at, pinned_by: m.pinned_by } : x)));
    setPins((prev) => {
      const rest = prev.filter((x) => x.id !== m.id);
      if (!m.pinned_at) return rest;
      const full = (m.body ? m : prev.find((x) => x.id === m.id)) as Msg | undefined;
      return full ? [{ ...full, pinned_at: m.pinned_at, pinned_by: m.pinned_by }, ...rest].sort(byPinned) : rest;
    });
  }, []);

  // Đánh dấu đã đọc khi mở phòng và khi quay lại tab
  useEffect(() => {
    markRead();
    const onVis = () => { if (!document.hidden) markRead(); };
    document.addEventListener("visibilitychange", onVis);
    return () => { document.removeEventListener("visibilitychange", onVis); if (readTimer.current) clearTimeout(readTimer.current); };
  }, [markRead]);

  // Nhận tin mới tức thì
  useEffect(() => {
    let cancelled = false;
    let cleanup = () => {};
    (async () => {
      const sb = await realtimeClient();
      if (cancelled) return;
      const channel = sb
        .channel(`chat-room-${roomId}`)
        .on("postgres_changes", { event: "INSERT", schema: "public", table: "chat_messages", filter: `room_id=eq.${roomId}` }, (payload) => {
          const m = payload.new as Msg;
          add(m);
          if (m.sender_id !== meId && !document.hidden) markRead();
        })
        .on("postgres_changes", { event: "UPDATE", schema: "public", table: "chat_messages", filter: `room_id=eq.${roomId}` }, (payload) => {
          applyPin(payload.new as Msg);
        })
        .subscribe();
      cleanup = () => { sb.removeChannel(channel); };
    })();
    return () => { cancelled = true; cleanup(); };
  }, [roomId, meId, add, markRead, applyPin]);

  // Cuộn: giữ ở cuối khi có tin mới; giữ nguyên vị trí khi tải tin cũ
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    if (keepOffset.current !== null) {
      el.scrollTop = el.scrollHeight - keepOffset.current;
      keepOffset.current = null;
    } else if (stick.current) {
      el.scrollTop = el.scrollHeight;
    }
  }, [msgs]);

  const loadOlder = async () => {
    if (!msgs.length) return;
    setLoadingOld(true);
    const { data, error: e } = await createClient().from("chat_messages").select(cols)
      .eq("room_id", roomId).lt("created_at", msgs[0].created_at)
      .order("created_at", { ascending: false }).order("id", { ascending: false }).limit(PAGE + 1);
    setLoadingOld(false);
    if (e) return setError("Không tải được tin cũ hơn.");
    const rows = (data ?? []) as unknown as Msg[];
    setHasMore(rows.length > PAGE);
    if (box.current) keepOffset.current = box.current.scrollHeight - box.current.scrollTop;
    setMsgs((prev) => {
      const seen = new Set(prev.map((x) => x.id));
      return [...rows.slice(0, PAGE).reverse().filter((x) => !seen.has(x.id)), ...prev];
    });
  };

  const send = async () => {
    const body = text.trim();
    if (!body || sending) return;
    if (body.length > MAX) return setError(`Tin nhắn tối đa ${MAX} ký tự.`);
    setSending(true);
    setError(null);
    const { data, error: e } = await createClient().from("chat_messages")
      .insert({ room_id: roomId, sender_id: meId, body }).select(cols).single();
    setSending(false);
    if (e) return setError(/row-level security|42501/i.test(e.message + (e.code ?? "")) ? "Bạn không còn ở trong cuộc trò chuyện này." : "Chưa gửi được, vui lòng thử lại.");
    setText("");
    stick.current = true;
    add(data as unknown as Msg);
    announceChatRead();
  };

  const togglePin = async (m: Msg) => {
    const pin = !m.pinned_at;
    if (pin && pins.length >= MAX_PINS) return setError(`Mỗi cuộc trò chuyện chỉ ghim tối đa ${MAX_PINS} tin. Hãy bỏ ghim bớt tin cũ.`);
    setPinBusy(m.id);
    setError(null);
    const { error: e } = await createClient().rpc("chat_pin_message", { p_message: m.id, p_pin: pin });
    setPinBusy(null);
    if (e) return setError(e.message.includes("tối đa") ? e.message : "Chưa ghim được, vui lòng thử lại.");
    applyPin({ ...m, pinned_at: pin ? new Date().toISOString() : null, pinned_by: pin ? meId : null });
  };

  const jumpTo = (id: number) => {
    const el = document.getElementById(`chat-msg-${id}`);
    if (!el) return setError("Tin này đã cũ. Bấm “Xem tin cũ hơn” ở đầu khung chat để tìm lại.");
    stick.current = false;
    el.scrollIntoView({ behavior: "smooth", block: "center" });
    setFlash(id);
    setTimeout(() => setFlash(null), 1600);
    setPinsOpen(false);
  };

  const who = (id: string | null | undefined) => (id === meId ? "bạn" : (id && names[id]) || "cán bộ");

  return (
    <>
      {pins.length > 0 && (
        <div className="border-b border-line bg-brand-soft/40 px-3 py-1.5">
          <div className="flex items-center gap-2">
            <Pin className="h-4 w-4 shrink-0 text-brand-dark" aria-hidden />
            <button type="button" onClick={() => jumpTo(pins[0].id)} className="min-w-0 flex-1 text-left">
              <span className="block truncate text-sm text-ink">{pins[0].body}</span>
              <span className="block text-[11px] text-muted">Ghim bởi {who(pins[0].pinned_by)}</span>
            </button>
            <button type="button" onClick={() => setPinsOpen(!pinsOpen)} className="flex shrink-0 items-center gap-0.5 rounded-md px-1.5 py-1 text-xs font-medium text-brand-dark hover:bg-brand-soft">
              {pinsOpen ? "Thu gọn" : `${pins.length} tin đã ghim`} {pinsOpen ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
            </button>
          </div>
          {pinsOpen && (
            <ul className="mt-1 max-h-64 divide-y divide-line overflow-y-auto rounded-lg border border-line bg-white">
              {pins.map((p) => (
                <li key={p.id} className="flex items-start gap-2 px-2 py-1.5">
                  <button type="button" onClick={() => jumpTo(p.id)} className="min-w-0 flex-1 text-left">
                    <span className="line-clamp-2 whitespace-pre-wrap text-sm text-ink">{p.body}</span>
                    <span className="block text-[11px] text-muted">
                      {(p.sender_id && names[p.sender_id]) || "Cán bộ"} · {dayLabel(p.created_at)} {hhmm(p.created_at)} · ghim bởi {who(p.pinned_by)}
                    </span>
                  </button>
                  <button type="button" onClick={() => togglePin(p)} disabled={pinBusy === p.id} className="shrink-0 rounded p-1 text-muted hover:bg-page hover:text-ink" aria-label="Bỏ ghim" title="Bỏ ghim">
                    <PinOff className="h-4 w-4" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
      <div
        ref={box}
        onScroll={(e) => { const el = e.currentTarget; stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80; }}
        className="min-h-0 flex-1 overflow-y-auto bg-page/60 px-3 py-3"
      >
        {hasMore && (
          <div className="mb-3 text-center">
            <button type="button" onClick={loadOlder} disabled={loadingOld} className="rounded-full border border-line bg-white px-3 py-1 text-xs text-muted hover:text-ink">
              {loadingOld ? "Đang tải…" : "Xem tin cũ hơn"}
            </button>
          </div>
        )}
        {msgs.length === 0 && <p className="py-10 text-center text-sm text-muted">Chưa có tin nhắn. Hãy gửi lời chào!</p>}
        {msgs.map((m, i) => {
          const prev = msgs[i - 1];
          const mine = m.sender_id === meId;
          const newDay = !prev || dayKey(prev.created_at) !== dayKey(m.created_at);
          const sameRun = !newDay && prev && prev.sender_id === m.sender_id && new Date(m.created_at).getTime() - new Date(prev.created_at).getTime() < 5 * 60e3;
          return (
            <div key={m.id} id={`chat-msg-${m.id}`}>
              {newDay && <p className="my-3 text-center text-[11px] font-medium text-muted">{dayLabel(m.created_at)}</p>}
              <div className={clsx("group flex items-center gap-1", mine ? "flex-row-reverse" : "flex-row", sameRun ? "mt-0.5" : "mt-2")}>
                <div className={clsx("max-w-[80%] sm:max-w-[70%]", mine && "flex flex-col items-end")}>
                  {isGroup && !mine && !sameRun && (
                    <p className="mb-0.5 ml-2 text-[11px] text-muted">{(m.sender_id && names[m.sender_id]) || "Cán bộ"}</p>
                  )}
                  <div
                    title={hhmm(m.created_at)}
                    className={clsx(
                      "whitespace-pre-wrap break-words rounded-2xl px-3 py-1.5 text-sm transition",
                      mine ? "bg-brand text-white" : "border border-line bg-white text-ink",
                      flash === m.id && "ring-4 ring-warning/60",
                    )}
                  >
                    {m.pinned_at && <Pin className={clsx("mr-1 inline h-3 w-3 align-[-1px]", mine ? "text-white/80" : "text-brand-dark")} aria-label="Đã ghim" />}
                    {m.body}
                    <span className={clsx("ml-2 align-bottom text-[10px]", mine ? "text-white/75" : "text-muted")}>{hhmm(m.created_at)}</span>
                  </div>
                </div>
                {canPin && (
                  <button
                    type="button"
                    onClick={() => togglePin(m)}
                    disabled={pinBusy === m.id}
                    className="shrink-0 rounded-full p-1.5 text-muted opacity-40 transition hover:bg-white hover:text-brand-dark hover:opacity-100 focus:opacity-100 sm:opacity-0 sm:group-hover:opacity-100"
                    aria-label={m.pinned_at ? "Bỏ ghim tin này" : "Ghim tin này"}
                    title={m.pinned_at ? "Bỏ ghim" : "Ghim tin nhắn"}
                  >
                    {pinBusy === m.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : m.pinned_at ? <PinOff className="h-3.5 w-3.5" /> : <Pin className="h-3.5 w-3.5" />}
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
      <form
        className="border-t border-line bg-surface p-2"
        onSubmit={(e) => { e.preventDefault(); send(); }}
        onDrop={(e) => e.preventDefault()}
      >
        {error && <p role="alert" className="mb-1 px-1 text-xs text-danger">{error}</p>}
        <div className="flex items-end gap-2">
          <label className="sr-only" htmlFor="chat-input">Nội dung tin nhắn</label>
          <textarea
            id="chat-input"
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); send(); }
            }}
            rows={1}
            maxLength={MAX}
            placeholder="Nhập tin nhắn… (Enter để gửi, Shift + Enter để xuống dòng)"
            className="input max-h-40 min-h-[2.5rem] resize-none [field-sizing:content]"
          />
          <button type="submit" disabled={sending || !text.trim()} className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand text-white hover:bg-brand-dark disabled:opacity-50" aria-label="Gửi">
            {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <SendHorizontal className="h-4 w-4" />}
          </button>
        </div>
        {text.length > MAX - 200 && <p className="mt-1 px-1 text-right text-[11px] text-muted">{text.length}/{MAX}</p>}
      </form>
    </>
  );
}
