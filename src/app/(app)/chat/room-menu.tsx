"use client";

import { useEffect, useState } from "react";
import clsx from "clsx";
import { Bell, BellOff, FileText, LogOut, MessageSquareX, MoreHorizontal, Pin, PinOff, Search, Trash2, UserPlus, Users, X } from "lucide-react";
import { Field } from "@/components/ui";
import { ActionButton, ActionForm, SubmitButton } from "@/components/forms";
import { createClient } from "@/lib/supabase/client";
import { fileSize, isImageType } from "@/lib/chat-files";
import { PeoplePicker, type Person } from "../events/people-picker";
import { addMembers, clearRoom, deleteGroup, removeMember, renameGroup, setAdmin, setPrefs } from "./actions";
import { OnlineDot } from "./online";
import { CHAT_JUMP_EVENT, MSG_COLS, type Msg } from "./shared";

type Member = { id: string; name: string; isAdmin: boolean };
const when = (iso: string) => new Date(iso).toLocaleString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });

/** Nút và bảng "Tùy chọn" của cuộc trò chuyện */
export function RoomMenu({ roomId, isGroup, title, members, meId, creatorId, people, muted, pinned, names, full }: {
  roomId: string; isGroup: boolean; title: string; members: Member[]; meId: string; creatorId: string | null; people: Person[];
  muted: boolean; pinned: boolean; names: Record<string, string>; full: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [adding, setAdding] = useState(false);
  const amAdmin = members.some((m) => m.id === meId && m.isAdmin);
  const isCreator = isGroup && creatorId === meId;
  const inRoom = new Set(members.map((m) => m.id));
  useEffect(() => {
    if (!open) return;
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [open]);

  return (
    <>
      {isGroup && amAdmin && (
        <button type="button" onClick={() => { setAdding(true); setOpen(true); }} className="rounded-lg p-2 text-muted hover:bg-page hover:text-ink" aria-label="Thêm thành viên" title="Thêm thành viên"><UserPlus className="h-5 w-5" /></button>
      )}
      <button type="button" onClick={() => setOpen(true)} className="rounded-lg p-2 text-muted hover:bg-page hover:text-ink" aria-label="Tùy chọn cuộc trò chuyện" title="Tùy chọn cuộc trò chuyện" aria-expanded={open}><MoreHorizontal className="h-5 w-5" /></button>
      {open && (
        <div className="fixed inset-0 z-40 flex justify-end bg-black/30" onClick={() => setOpen(false)}>
          <div role="dialog" aria-modal="true" aria-label="Tùy chọn cuộc trò chuyện" onClick={(e) => e.stopPropagation()} className="flex h-full w-full max-w-sm flex-col bg-surface shadow-lg">
            <div className="flex items-center justify-between gap-2 border-b border-line px-4 py-3">
              <h3 className="min-w-0 truncate font-semibold text-ink">{title}</h3>
              <button type="button" onClick={() => setOpen(false)} className="rounded p-1 text-muted hover:bg-page" aria-label="Đóng"><X className="h-5 w-5" /></button>
            </div>
            <div className="min-h-0 flex-1 space-y-5 overflow-y-auto p-4">
              {full && (
                <div className="flex flex-wrap gap-2">
                  <ActionButton action={setPrefs} fields={{ room_id: roomId, muted: muted ? "0" : "1" }}>{muted ? <><Bell className="h-4 w-4" /> Bật thông báo</> : <><BellOff className="h-4 w-4" /> Tắt thông báo</>}</ActionButton>
                  <ActionButton action={setPrefs} fields={{ room_id: roomId, pinned: pinned ? "0" : "1" }}>{pinned ? <><PinOff className="h-4 w-4" /> Bỏ ghim</> : <><Pin className="h-4 w-4" /> Ghim lên đầu</>}</ActionButton>
                </div>
              )}
              {full && <FindInRoom roomId={roomId} names={names} onJump={() => setOpen(false)} />}
              {isGroup && amAdmin && (
                <ActionForm action={renameGroup} className="flex flex-wrap items-end gap-2">
                  <input type="hidden" name="room_id" value={roomId} />
                  <Field label="Tên nhóm" className="min-w-0 flex-1"><input name="name" required maxLength={80} defaultValue={title} className="input" /></Field>
                  <SubmitButton variant="secondary">Đổi tên</SubmitButton>
                </ActionForm>
              )}
              {isGroup && (
                <section>
                  <div className="mb-2 flex items-center justify-between">
                    <h4 className="flex items-center gap-1.5 text-sm font-semibold text-ink"><Users className="h-4 w-4" aria-hidden /> {members.length} thành viên</h4>
                    {amAdmin && <button type="button" onClick={() => setAdding(!adding)} className="flex items-center gap-1 text-sm font-medium text-brand hover:underline"><UserPlus className="h-4 w-4" aria-hidden /> {adding ? "Đóng" : "Thêm người"}</button>}
                  </div>
                  {adding && amAdmin && (
                    <ActionForm action={addMembers} className="mb-3 space-y-2">
                      <input type="hidden" name="room_id" value={roomId} />
                      <PeoplePicker key={members.length} people={people.filter((p) => !inRoom.has(p.id))} name="members" defaultSelected={[]} />
                      <SubmitButton pendingText="Đang thêm…">Thêm vào nhóm</SubmitButton>
                    </ActionForm>
                  )}
                  <ul className="divide-y divide-line">
                    {members.map((m) => (
                      <li key={m.id} className="py-2 text-sm">
                        <p className="text-ink"><OnlineDot id={m.id} className="mr-1.5" />{m.name}{m.id === meId && " (bạn)"}
                          {(m.id === creatorId || m.isAdmin) && <span className="ml-1 text-xs text-brand-dark">· {m.id === creatorId ? "người tạo nhóm" : "quản trị nhóm"}</span>}</p>
                        {amAdmin && m.id !== meId && m.id !== creatorId && (
                          <div className="mt-1 flex flex-wrap gap-1">
                            {full && <ActionButton action={setAdmin} fields={{ room_id: roomId, profile_id: m.id, admin: m.isAdmin ? "0" : "1" }} variant="ghost">{m.isAdmin ? "Bỏ quyền quản trị" : "Cho làm quản trị"}</ActionButton>}
                            <ActionButton action={removeMember} fields={{ room_id: roomId, profile_id: m.id }} variant="ghost" confirm={`Mời ${m.name} ra khỏi nhóm?`}>Mời ra</ActionButton>
                          </div>
                        )}
                      </li>
                    ))}
                  </ul>
                </section>
              )}
              <section className="space-y-2 border-t border-line pt-4">
                {full && (
                  <div>
                    <ActionButton action={clearRoom} fields={{ room_id: roomId }} confirm={isGroup ? "Xóa toàn bộ tin nhắn của nhóm ở phía bạn? Người khác vẫn xem được. Bạn không lấy lại được." : "Xóa cuộc trò chuyện này ở phía bạn? Người kia vẫn xem được. Bạn không lấy lại được."}><MessageSquareX className="h-4 w-4" /> Xóa cuộc trò chuyện ở phía tôi</ActionButton>
                    <p className="mt-1 text-xs text-muted">Người khác vẫn giữ nguyên tin nhắn.{isGroup && " Bạn vẫn ở trong nhóm."}</p>
                  </div>
                )}
                {isGroup && (
                  <div>
                    <ActionButton action={removeMember} fields={{ room_id: roomId, profile_id: meId }} confirm={members.length === 1 ? "Bạn là người cuối cùng. Rời nhóm thì nhóm và tin nhắn sẽ bị xóa hẳn. Tiếp tục?" : "Rời khỏi nhóm này? Bạn sẽ không xem được tin nhắn của nhóm nữa."}><LogOut className="h-4 w-4" /> Rời nhóm</ActionButton>
                  </div>
                )}
                {full && isCreator && (
                  <div>
                    <ActionButton action={deleteGroup} fields={{ room_id: roomId }} variant="danger" confirm={`GIẢI TÁN nhóm “${title}”? Nhóm và toàn bộ tin nhắn sẽ bị xóa với tất cả ${members.length} thành viên, không lấy lại được.`}><Trash2 className="h-4 w-4" /> Xóa nhóm với mọi người</ActionButton>
                    <p className="mt-1 text-xs text-muted">Chỉ người tạo nhóm mới thấy nút này.</p>
                  </div>
                )}
              </section>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

/** Tìm tin nhắn, xem lại ảnh và tệp đã gửi */
function FindInRoom({ roomId, names, onJump }: { roomId: string; names: Record<string, string>; onJump: () => void }) {
  const [q, setQ] = useState("");
  const [mode, setMode] = useState<"text" | "file" | null>(null);
  const [rows, setRows] = useState<Msg[]>([]);
  const [note, setNote] = useState<string | null>(null);
  const run = async (kind: "text" | "file") => {
    const term = q.trim();
    if (kind === "text" && term.length < 2) return setNote("Hãy nhập ít nhất 2 ký tự.");
    setMode(kind);
    setNote("Đang tìm…");
    let query = createClient().from("chat_messages").select(MSG_COLS).eq("room_id", roomId).is("recalled_at", null);
    query = kind === "file" ? query.not("file_path", "is", null) : query.ilike("body", `%${term.replace(/[\\%_]/g, "\\$&")}%`);
    const { data, error } = await query.order("created_at", { ascending: false }).limit(50);
    setRows((data ?? []) as unknown as Msg[]);
    setNote(error ? "Không tìm được, vui lòng thử lại." : data?.length ? null : kind === "file" ? "Chưa có ảnh hay tệp nào." : "Không tìm thấy tin nào.");
  };
  return (
    <section>
      <form onSubmit={(e) => { e.preventDefault(); run("text"); }} className="flex gap-2">
        <label className="flex min-w-0 flex-1 items-center gap-2 rounded-lg border border-line bg-page px-2">
          <Search className="h-4 w-4 shrink-0 text-muted" aria-hidden />
          <span className="sr-only">Tìm tin nhắn</span>
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Tìm tin nhắn…" className="w-full bg-transparent py-1.5 text-sm outline-none" />
        </label>
        <button type="button" onClick={() => run("file")} className={clsx("shrink-0 rounded-lg border border-line px-2.5 text-xs font-medium hover:bg-page", mode === "file" ? "bg-brand-soft text-brand-dark" : "text-ink")}>Ảnh, tệp</button>
      </form>
      {note && <p className="mt-2 text-xs text-muted" aria-live="polite">{note}</p>}
      {rows.length > 0 && !note && (
        <ul className="mt-2 max-h-64 divide-y divide-line overflow-y-auto rounded-lg border border-line">
          {rows.map((m) => (
            <li key={m.id}>
              <button type="button" onClick={() => { window.dispatchEvent(new CustomEvent(CHAT_JUMP_EVENT, { detail: m.id })); onJump(); }} className="flex w-full items-center gap-2 px-2 py-2 text-left hover:bg-page">
                {m.file_path && (isImageType(m.file_type)
                  ? <img src={`/api/files/chat/${m.id}`} alt="" loading="lazy" className="h-10 w-10 shrink-0 rounded object-cover" />
                  : <FileText className="h-5 w-5 shrink-0 text-muted" aria-hidden />)}
                <span className="min-w-0">
                  <span className="line-clamp-2 break-words text-sm text-ink">{mode === "file" ? m.file_name : m.body}</span>
                  <span className="block text-[11px] text-muted">{[(m.sender_id && names[m.sender_id]) || "Cán bộ", when(m.created_at), fileSize(m.file_size)].filter(Boolean).join(" · ")}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
