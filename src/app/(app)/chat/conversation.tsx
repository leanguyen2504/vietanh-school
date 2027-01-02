"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import clsx from "clsx";
import { Ban, Check, CheckCheck, ChevronDown, ChevronUp, FileText, ImageIcon, Loader2, MoreHorizontal, Paperclip, Pencil, Pin, PinOff, Reply, SendHorizontal, SmilePlus, X } from "lucide-react";
import { announceChatRead, realtimeClient } from "@/lib/supabase/realtime";
import { createClient } from "@/lib/supabase/client";
import { CHAT_ACCEPT, CHAT_MAX_FILES, chatFileError, fileSize, isImageName, isImageType } from "@/lib/chat-files";
import { uploadChatFile } from "./attachments";
import { ForwardDialog, MessageMenu, type MenuAt, type MsgAction } from "./message-menu";
import { CHAT_JUMP_EVENT, groupReactions, MAX_PINS, MSG_COLS, MSG_COLS_BASE, seenBy, type Msg } from "./shared";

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

/** Ảnh hoặc tệp trong một tin nhắn */
function Attachment({ m, mine }: { m: Msg; mine: boolean }) {
  const href = `/api/files/chat/${m.id}`;
  if (isImageType(m.file_type)) {
    return (
      <a href={href} target="_blank" rel="noopener noreferrer" className="block" title="Mở ảnh lớn">
        <img src={href} alt={m.file_name ?? "Ảnh"} loading="lazy" className="my-1 h-48 w-auto max-w-full rounded-lg bg-page object-contain" />
      </a>
    );
  }
  return (
    <a href={href} className={clsx("my-1 flex items-center gap-2 rounded-lg px-2 py-2", mine ? "bg-white/15 hover:bg-white/25" : "bg-page hover:bg-brand-soft")} title="Tải tệp về">
      <FileText className="h-5 w-5 shrink-0" aria-hidden />
      <span className="min-w-0">
        <span className="line-clamp-2 break-all font-medium">{m.file_name}</span>
        <span className={clsx("block text-[11px]", mine ? "text-white/75" : "text-muted")}>{[fileSize(m.file_size), "bấm để tải về"].filter(Boolean).join(" · ")}</span>
      </span>
    </a>
  );
}

/** Khung trò chuyện: hiện tin, nhận tin mới tức thì, gửi chữ, ảnh và tệp, thao tác trên từng tin. */
export function Conversation({ roomId, meId, isGroup, names, initial, pinned, reads: reads0, full, hasMore: more0 }: {
  roomId: string; meId: string; isGroup: boolean; names: Record<string, string>; initial: Msg[]; pinned: Msg[]; reads: Record<string, string>; full: boolean; hasMore: boolean;
}) {
  const cols = full ? MSG_COLS : MSG_COLS_BASE;
  const [msgs, setMsgs] = useState<Msg[]>(initial);
  const [pins, setPins] = useState<Msg[]>([...pinned].sort(byPinned));
  const [pinsOpen, setPinsOpen] = useState(false);
  const [pinBusy, setPinBusy] = useState<number | null>(null);
  const [menu, setMenu] = useState<MenuAt | null>(null);
  const [forward, setForward] = useState<Msg | null>(null);
  const [replyTo, setReplyTo] = useState<Msg | null>(null);
  const [editing, setEditing] = useState<Msg | null>(null);
  const [quotes, setQuotes] = useState<Record<number, Msg | null>>({});
  const [reads, setReads] = useState(reads0);
  const pendingJump = useRef<number | null>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  const [flash, setFlash] = useState<number | null>(null);
  const [hasMore, setHasMore] = useState(more0);
  const [loadingOld, setLoadingOld] = useState(false);
  const [text, setText] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [dragging, setDragging] = useState(false);
  const picker = useRef<HTMLInputElement>(null);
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

  // Tin thay đổi (ghim, sửa, thu hồi, cảm xúc): cập nhật trong khung chat, phần trích và thanh tin ghim
  const apply = useCallback((m: Partial<Msg> & { id: number }) => {
    // Realtime có thể bỏ trống cột không đổi: chỉ lấy cột có giá trị
    const patch = Object.fromEntries(Object.entries(m).filter(([, v]) => v !== undefined)) as Partial<Msg>;
    setMsgs((prev) => prev.map((x) => (x.id === m.id ? { ...x, ...patch } : x)));
    setQuotes((prev) => (prev[m.id] ? { ...prev, [m.id]: { ...prev[m.id]!, ...patch } } : prev));
    if (!("pinned_at" in patch)) return;
    setPins((prev) => {
      const old = prev.find((x) => x.id === m.id);
      const rest = prev.filter((x) => x.id !== m.id);
      if (!patch.pinned_at) return rest;
      const whole = { ...old, ...patch } as Msg;
      return whole.body ? [whole, ...rest].sort(byPinned) : prev;
    });
  }, []);

  const drop = useCallback((id: number) => {
    setMsgs((prev) => prev.filter((x) => x.id !== id));
    setPins((prev) => prev.filter((x) => x.id !== id));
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
          apply(payload.new as Msg);
        })
        .on("postgres_changes", { event: "UPDATE", schema: "public", table: "chat_members", filter: `room_id=eq.${roomId}` }, (payload) => {
          const r = payload.new as { profile_id?: string; last_read_at?: string };
          if (r.profile_id && r.last_read_at) setReads((prev) => ({ ...prev, [r.profile_id!]: r.last_read_at! }));
        })
        .subscribe();
      cleanup = () => { sb.removeChannel(channel); };
    })();
    return () => { cancelled = true; cleanup(); };
  }, [roomId, meId, add, markRead, apply]);

  // Tin được trả lời nhưng chưa tải: lấy thêm để hiện phần trích
  useEffect(() => {
    const have = new Set(msgs.map((m) => m.id));
    const need = [...new Set(msgs.map((m) => m.reply_to).filter((x): x is number => !!x && !have.has(x) && !(x in quotes)))];
    if (!need.length) return;
    let cancelled = false;
    createClient().from("chat_messages").select(cols).in("id", need).then(({ data }) => {
      if (cancelled) return;
      const got = new Map(((data ?? []) as unknown as Msg[]).map((m) => [m.id, m]));
      setQuotes((prev) => ({ ...prev, ...Object.fromEntries(need.map((id) => [id, got.get(id) ?? null])) }));
    });
    return () => { cancelled = true; };
  }, [msgs, quotes, cols]);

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
    if (pendingJump.current !== null) {
      const id = pendingJump.current;
      pendingJump.current = null;
      showMsg(id);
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

  const cancelCompose = () => {
    if (editing) setText("");
    setEditing(null);
    setReplyTo(null);
  };

  const saveEdit = async (m: Msg, body: string) => {
    if (!body) return;
    setSending(true);
    setError(null);
    const { error: e } = await createClient().rpc("chat_edit_message", { p_message: m.id, p_body: body });
    setSending(false);
    if (e) return setError(e.code === "P0001" ? e.message : "Chưa sửa được, vui lòng thử lại.");
    if (body !== m.body) apply({ id: m.id, body, edited_at: new Date().toISOString() });
    setEditing(null);
    setText("");
  };

  const send = async () => {
    const body = text.trim();
    if (editing && !sending) return saveEdit(editing, body);
    if ((!body && !files.length) || sending) return;
    if (body.length > MAX) return setError(`Tin nhắn tối đa ${MAX} ký tự.`);
    setSending(true);
    setError(null);
    try {
      // Mỗi tệp là một tin; lời nhắn đi kèm tệp đầu tiên. Gửi xong tệp nào thì bỏ tệp đó khỏi hàng chờ.
      const queue: (File | null)[] = files.length ? files : [null];
      let caption = body;
      let reply = replyTo?.id ?? null;
      for (const f of queue) {
        const att = f ? await uploadChatFile(roomId, meId, f) : null;
        const { data, error: e } = await createClient().from("chat_messages")
          .insert({ room_id: roomId, sender_id: meId, body: caption || att!.file_name, ...att, ...(reply ? { reply_to: reply } : {}) }).select(cols).single();
        if (e) throw new Error(/row-level security|42501/i.test(e.message + (e.code ?? "")) ? "Bạn không còn ở trong cuộc trò chuyện này." : e.code === "P0001" ? e.message : "Chưa gửi được, vui lòng thử lại.");
        caption = "";
        reply = null;
        setReplyTo(null);
        setText("");
        setFiles((prev) => prev.filter((x) => x !== f));
        stick.current = true;
        add(data as unknown as Msg);
        announceChatRead();
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Chưa gửi được, vui lòng thử lại.");
    } finally {
      setSending(false);
    }
  };

  const pick = (list: FileList | File[] | null) => {
    const all = Array.from(list ?? []);
    if (!all.length || sending || editing) return;
    const bad = all.map(chatFileError).find(Boolean) ?? null;
    const good = all.filter((f) => !chatFileError(f));
    const room = CHAT_MAX_FILES - files.length;
    setError(bad ?? (good.length > room ? `Mỗi lần gửi tối đa ${CHAT_MAX_FILES} tệp.` : null));
    setFiles([...files, ...good.slice(0, Math.max(0, room))]);
  };

  const togglePin = async (m: Msg) => {
    const pin = !m.pinned_at;
    if (pin && pins.length >= MAX_PINS) return setError(`Mỗi cuộc trò chuyện chỉ ghim tối đa ${MAX_PINS} tin. Hãy bỏ ghim bớt tin cũ.`);
    setPinBusy(m.id);
    setError(null);
    const { error: e } = await createClient().rpc("chat_pin_message", { p_message: m.id, p_pin: pin });
    setPinBusy(null);
    if (e) return setError(e.message.includes("tối đa") ? e.message : "Chưa ghim được, vui lòng thử lại.");
    apply({ ...m, pinned_at: pin ? new Date().toISOString() : null, pinned_by: pin ? meId : null });
  };

  const showMsg = (id: number) => {
    stick.current = false;
    document.getElementById(`chat-msg-${id}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
    setFlash(id);
    setTimeout(() => setFlash(null), 1600);
  };

  // Cuộn đến một tin; tin cũ chưa tải thì tải các tin từ đó đến nay trước
  const jumpTo = async (id: number) => {
    setPinsOpen(false);
    setError(null);
    if (msgs.some((m) => m.id === id)) return showMsg(id);
    const { data } = await createClient().from("chat_messages").select(cols).eq("room_id", roomId)
      .gte("id", id).lt("id", msgs[0]?.id ?? Number.MAX_SAFE_INTEGER).order("id").limit(500);
    const rows = (data ?? []) as unknown as Msg[];
    if (rows[0]?.id !== id) return setError("Tin này không còn nữa hoặc đã bị xóa ở phía bạn.");
    if (rows.length === 500) return setError("Tin này quá cũ để cuộn tới. Hãy dùng ô tìm tin nhắn trong Tùy chọn.");
    pendingJump.current = id;
    stick.current = false;
    setHasMore(true);
    setMsgs((prev) => {
      const seen = new Set(prev.map((x) => x.id));
      return [...rows.filter((x) => !seen.has(x.id)), ...prev];
    });
  };
  const jumpRef = useRef(jumpTo);
  jumpRef.current = jumpTo;
  useEffect(() => {
    const on = (e: Event) => { jumpRef.current((e as CustomEvent<number>).detail); };
    window.addEventListener(CHAT_JUMP_EVENT, on);
    return () => window.removeEventListener(CHAT_JUMP_EVENT, on);
  }, []);

  const closeMenu = useCallback(() => setMenu(null), []);
  const openMenu = (m: Msg, btn: HTMLElement) => {
    const r = btn.getBoundingClientRect();
    const up = r.bottom > window.innerHeight - 340;
    setMenu({ m, x: Math.max(8, Math.min(r.left - 100, window.innerWidth - 232)), y: up ? Math.min(window.innerHeight - r.top + 4, window.innerHeight - 340) : r.bottom + 4, up });
  };

  const react = async (m: Msg, emoji: string | null) => {
    setMenu(null);
    const old = m.reactions ?? {};
    const next = { ...old };
    if (emoji) next[meId] = emoji; else delete next[meId];
    apply({ id: m.id, reactions: next });
    const { error: e } = await createClient().rpc("chat_react", { p_message: m.id, p_emoji: emoji });
    if (e) { apply({ id: m.id, reactions: old }); setError("Chưa thả được cảm xúc, vui lòng thử lại."); }
  };

  const act = async (a: MsgAction, m: Msg) => {
    setMenu(null);
    setError(null);
    if (a === "reply") { if (editing) setText(""); setEditing(null); setReplyTo(m); input.current?.focus(); return; }
    if (a === "edit") { setReplyTo(null); setFiles([]); setEditing(m); setText(m.body); input.current?.focus(); return; }
    if (a === "forward") return setForward(m);
    if (a === "pin") return togglePin(m);
    if (a === "copy") return navigator.clipboard.writeText(m.body).catch(() => setError("Trình duyệt không cho sao chép."));
    const sb = createClient();
    if (a === "hide") {
      if (!window.confirm("Xóa tin này ở phía bạn? Người khác vẫn xem được.")) return;
      const { error: e } = await sb.rpc("chat_hide_message", { p_message: m.id });
      if (e) return setError("Chưa xóa được, vui lòng thử lại.");
      drop(m.id);
      announceChatRead();
      return;
    }
    if (!window.confirm("Thu hồi tin này với mọi người? Nội dung và tệp sẽ bị xóa hẳn.")) return;
    const { data: path, error: e } = await sb.rpc("chat_recall_message", { p_message: m.id });
    if (e) return setError(e.code === "P0001" ? e.message : "Chưa thu hồi được, vui lòng thử lại.");
    apply({ id: m.id, body: "Tin nhắn đã được thu hồi", recalled_at: new Date().toISOString(), edited_at: null, file_path: null, file_name: null, file_size: null, file_type: null, pinned_at: null, pinned_by: null, reply_to: null, reactions: {} });
    if (replyTo?.id === m.id) setReplyTo(null);
    if (editing?.id === m.id) cancelCompose();
    announceChatRead();
    // Dọn tệp khỏi kho; lỗi ở bước này không ảnh hưởng vì không ai khác mở được tệp nữa
    if (path) await sb.storage.from("chat-files").remove([path as string]);
  };

  const who = (id: string | null | undefined) => (id === meId ? "bạn" : (id && names[id]) || "cán bộ");

  const byId = new Map(msgs.map((m) => [m.id, m]));
  const lastMine = [...msgs].reverse().find((m) => m.sender_id === meId && !m.recalled_at);
  const nameOf = (id: string | null | undefined) => (id === meId ? "Bạn" : (id && names[id]) || "Cán bộ");

  return (
    <>
      {menu && <MessageMenu at={menu} meId={meId} onReact={react} onAction={act} onClose={closeMenu} />}
      {forward && <ForwardDialog m={forward} meId={meId} onClose={() => setForward(null)} />}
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
        onScroll={(e) => { if (menu) setMenu(null); const el = e.currentTarget; stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80; }}
        className="min-h-0 flex-1 overflow-y-auto bg-page/60 px-3 py-3"
      >
        {hasMore && (
          <div className="mb-3 text-center">
            <button type="button" onClick={loadOlder} disabled={loadingOld} className="rounded-md border border-line bg-white px-3 py-1 text-xs text-muted hover:text-ink">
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
                  {m.reply_to && (() => {
                    const q = byId.get(m.reply_to) ?? quotes[m.reply_to];
                    return (
                      <button type="button" disabled={!q} onClick={() => q && jumpTo(q.id)} className="mb-0.5 block max-w-full rounded-lg border-l-2 border-brand/50 bg-brand-soft/60 px-2 py-1 text-left text-xs">
                        <span className="block font-medium text-brand-dark">{q ? nameOf(q.sender_id) : "Trả lời"}</span>
                        <span className="line-clamp-2 break-words text-muted">{q ? q.body : q === null ? "Tin không còn nữa" : "…"}</span>
                      </button>
                    );
                  })()}
                  <div
                    title={hhmm(m.created_at)}
                    className={clsx(
                      "whitespace-pre-wrap break-words rounded-2xl px-3 py-1.5 text-sm transition",
                      m.recalled_at ? "border border-line bg-transparent italic text-muted" : mine ? "bg-brand text-white" : "border border-line bg-white text-ink",
                      flash === m.id && "ring-4 ring-warning/60",
                    )}
                  >
                    {m.pinned_at && <Pin className={clsx("mr-1 inline h-3 w-3 align-[-1px]", mine ? "text-white/80" : "text-brand-dark")} aria-label="Đã ghim" />}
                    {m.file_path && <Attachment m={m} mine={mine} />}
                    {m.recalled_at
                      ? <><Ban className="mr-1 inline h-3.5 w-3.5 align-[-2px]" aria-hidden />{mine ? "Bạn đã thu hồi một tin nhắn" : "Tin nhắn đã được thu hồi"}</>
                      : (!m.file_path || m.body !== m.file_name) && m.body}
                    <span className={clsx("ml-2 align-bottom text-[10px]", mine && !m.recalled_at ? "text-white/75" : "text-muted")}>{m.edited_at && "đã sửa · "}{hhmm(m.created_at)}</span>
                  </div>
                  {groupReactions(m.reactions).length > 0 && (
                    <div className={clsx("-mt-1 flex flex-wrap gap-1 px-2", mine && "justify-end")}>
                      {groupReactions(m.reactions).map(([e, n]) => (
                        <button key={e} type="button" onClick={() => react(m, m.reactions?.[meId] === e ? null : e)} title={Object.entries(m.reactions ?? {}).filter(([, v]) => v === e).map(([id]) => nameOf(id)).join(", ")}
                          className={clsx("relative rounded-full border bg-white px-1.5 py-0.5 text-xs leading-none shadow-sm", m.reactions?.[meId] === e ? "border-brand" : "border-line")}>{e}{n > 1 && ` ${n}`}</button>
                      ))}
                    </div>
                  )}
                  {full && m.id === lastMine?.id && (() => {
                    const seen = seenBy(m, reads, meId);
                    const who3 = seen.slice(0, 3).map((id) => nameOf(id).trim().split(/\s+/).pop()).join(", ");
                    return (
                      <p className="mt-0.5 flex items-center gap-1 px-1 text-[11px] text-muted" title={seen.map(nameOf).join(", ")}>
                        {seen.length ? <CheckCheck className="h-3.5 w-3.5 text-success" aria-hidden /> : <Check className="h-3.5 w-3.5" aria-hidden />}
                        {!seen.length ? "Đã gửi" : isGroup ? `Đã xem: ${who3}${seen.length > 3 ? ` và ${seen.length - 3} người khác` : ""}` : "Đã xem"}
                      </p>
                    );
                  })()}
                </div>
                {full && (
                  <div className={clsx("flex shrink-0 items-center opacity-60 transition focus-within:opacity-100 sm:opacity-0 sm:group-hover:opacity-100", mine && "flex-row-reverse", menu?.m.id === m.id && "sm:opacity-100")}>
                    {pinBusy === m.id && <Loader2 className="h-3.5 w-3.5 animate-spin text-muted" />}
                    {!m.recalled_at && <button type="button" onClick={(e) => openMenu(m, e.currentTarget)} className="hidden rounded-full p-1.5 text-muted hover:bg-white hover:text-brand-dark sm:block" aria-label="Thả cảm xúc" title="Thả cảm xúc"><SmilePlus className="h-4 w-4" /></button>}
                    {!m.recalled_at && <button type="button" onClick={() => act("reply", m)} className="hidden rounded-full p-1.5 text-muted hover:bg-white hover:text-brand-dark sm:block" aria-label="Trả lời" title="Trả lời"><Reply className="h-4 w-4" /></button>}
                    <button type="button" onClick={(e) => openMenu(m, e.currentTarget)} className="rounded-full p-1.5 text-muted hover:bg-white hover:text-brand-dark" aria-label="Thao tác khác" aria-haspopup="menu" title="Sửa, ghim, chuyển tiếp, xóa, thu hồi"><MoreHorizontal className="h-4 w-4" /></button>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
      <form
        className={clsx("border-t border-line bg-surface p-2", dragging && "ring-2 ring-inset ring-brand")}
        onSubmit={(e) => { e.preventDefault(); send(); }}
        onDragOver={(e) => { e.preventDefault(); if (!editing) setDragging(true); }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => { e.preventDefault(); setDragging(false); pick(e.dataTransfer.files); }}
      >
        {error && <p role="alert" className="mb-1 px-1 text-xs text-danger">{error}</p>}
        {(replyTo || editing) && (
          <div className="mb-2 flex items-center gap-2 rounded-lg border-l-2 border-brand bg-brand-soft/60 px-2 py-1.5">
            {editing ? <Pencil className="h-4 w-4 shrink-0 text-brand-dark" aria-hidden /> : <Reply className="h-4 w-4 shrink-0 text-brand-dark" aria-hidden />}
            <p className="min-w-0 flex-1 text-xs">
              <span className="block font-medium text-brand-dark">{editing ? "Đang sửa tin nhắn" : `Trả lời ${nameOf(replyTo!.sender_id)}`}</span>
              <span className="block truncate text-muted">{(editing ?? replyTo)!.body}</span>
            </p>
            <button type="button" onClick={cancelCompose} className="shrink-0 rounded p-1 text-muted hover:text-ink" aria-label="Hủy"><X className="h-4 w-4" /></button>
          </div>
        )}
        {files.length > 0 && (
          <ul className="mb-2 flex max-h-28 flex-wrap gap-1.5 overflow-y-auto">
            {files.map((f, i) => (
              <li key={`${i}-${f.name}-${f.size}`} className="flex max-w-full items-center gap-1.5 rounded-lg border border-line bg-page px-2 py-1 text-xs text-ink">
                {isImageName(f.name) ? <ImageIcon className="h-4 w-4 shrink-0 text-muted" aria-hidden /> : <FileText className="h-4 w-4 shrink-0 text-muted" aria-hidden />}
                <span className="max-w-[12rem] truncate">{f.name}</span>
                <span className="shrink-0 text-muted">{fileSize(f.size)}</span>
                <button type="button" disabled={sending} onClick={() => setFiles(files.filter((x) => x !== f))} className="shrink-0 rounded p-0.5 text-muted hover:text-ink" aria-label={`Bỏ ${f.name}`}><X className="h-3.5 w-3.5" /></button>
              </li>
            ))}
          </ul>
        )}
        <div className="flex items-end gap-2">
          {!editing && (
            <>
              <input ref={picker} type="file" multiple accept={CHAT_ACCEPT} className="hidden" onChange={(e) => { pick(e.target.files); e.target.value = ""; }} />
              <button type="button" disabled={sending} onClick={() => picker.current?.click()} className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-muted hover:bg-page hover:text-ink disabled:opacity-50" aria-label="Gửi ảnh hoặc tệp" title="Gửi ảnh hoặc tệp (tối đa 10 MB, không gửi video)">
                <Paperclip className="h-5 w-5" />
              </button>
            </>
          )}
          <label className="sr-only" htmlFor="chat-input">Nội dung tin nhắn</label>
          <textarea
            id="chat-input"
            ref={input}
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Escape" && (replyTo || editing)) cancelCompose();
              if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); send(); }
            }}
            onPaste={(e) => { if (e.clipboardData.files.length) { e.preventDefault(); pick(e.clipboardData.files); } }}
            rows={1}
            maxLength={MAX}
            placeholder="Nhập tin nhắn… (Enter để gửi, Shift + Enter để xuống dòng)"
            className="input max-h-40 min-h-[2.5rem] resize-none [field-sizing:content]"
          />
          <button type="submit" disabled={sending || (!text.trim() && !files.length)} className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand text-white hover:bg-brand-dark disabled:opacity-50" aria-label={editing ? "Lưu" : "Gửi"}>
            {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : editing ? <Check className="h-4 w-4" /> : <SendHorizontal className="h-4 w-4" />}
          </button>
        </div>
        {text.length > MAX - 200 && <p className="mt-1 px-1 text-right text-[11px] text-muted">{text.length}/{MAX}</p>}
      </form>
    </>
  );
}
