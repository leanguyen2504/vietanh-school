import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Users } from "lucide-react";
import { requireModule } from "@/lib/auth";
import { Field } from "@/components/ui";
import { ActionButton, ActionForm, SubmitButton } from "@/components/forms";
import { loadPeople } from "../../events/data";
import { PeoplePicker } from "../../events/people-picker";
import { addMembers, removeMember, renameGroup } from "../actions";
import { Conversation } from "../conversation";
import { OnlineDot, RoomStatus } from "../online";
import { MSG_COLS, MSG_COLS_OLD, MSG_COLS_PIN, type Msg } from "../shared";

const PAGE = 50;

export default async function ChatRoomPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const ctx = await requireModule("chat");
  const latest = (cols: string) => ctx.supabase.from("chat_messages").select(cols).eq("room_id", id)
    .order("created_at", { ascending: false }).order("id", { ascending: false }).limit(PAGE + 1);
  const [{ data: room }, { data: members }, latestRes, { data: pins }, people] = await Promise.all([
    ctx.supabase.from("chat_rooms").select("id, kind, name").eq("id", id).maybeSingle(),
    ctx.supabase.from("chat_members").select("profile_id, is_admin, profiles(full_name, email)").eq("room_id", id),
    latest(MSG_COLS),
    ctx.supabase.from("chat_messages").select("*").eq("room_id", id).not("pinned_at", "is", null)
      .order("pinned_at", { ascending: false }).limit(10),
    loadPeople(ctx),
  ]);
  if (!room) notFound();
  // Chưa chạy 0033 (tệp) hoặc 0014 (ghim): vẫn hiện tin bình thường, chỉ ẩn nút tương ứng
  const canFile = !latestRes.error;
  const pinRes = canFile ? latestRes : await latest(MSG_COLS_PIN);
  const canPin = !pinRes.error;
  const msgs = canPin ? pinRes.data : (await latest(MSG_COLS_OLD)).data;

  const list = ((members ?? []) as any[]).map((m) => ({
    id: m.profile_id as string,
    name: (m.profiles?.full_name || m.profiles?.email || "Cán bộ") as string,
    isAdmin: !!m.is_admin,
  })).sort((a, b) => a.name.localeCompare(b.name, "vi"));
  const names: Record<string, string> = {};
  people.forEach((p) => (names[p.id] = p.name));
  list.forEach((m) => (names[m.id] = m.name));

  const isGroup = room.kind === "group";
  const other = list.find((m) => m.id !== ctx.userId);
  const title = isGroup ? room.name : other?.name ?? "Đồng nghiệp";
  const amAdmin = list.some((m) => m.id === ctx.userId && m.isAdmin);
  const rows = (msgs ?? []) as unknown as Msg[];
  const hasMore = rows.length > PAGE;
  const initial = rows.slice(0, PAGE).reverse();
  const memberIds = new Set(list.map((m) => m.id));

  return (
    <section className="flex min-h-0 min-w-0 flex-1 flex-col">
      <div className="flex items-center gap-2 border-b border-line px-3 py-2">
        <Link href="/chat" className="rounded p-1 text-muted hover:bg-page md:hidden" aria-label="Quay lại danh sách"><ArrowLeft className="h-5 w-5" /></Link>
        <div className="min-w-0 flex-1">
          <h2 className="truncate font-semibold text-ink">{title}</h2>
          <RoomStatus isGroup={isGroup} memberIds={list.map((m) => m.id)} otherId={other?.id} />
        </div>
        {isGroup && (
          <details className="group relative">
            <summary className="flex cursor-pointer list-none items-center gap-1 rounded-lg border border-line px-2.5 py-1.5 text-xs font-medium text-ink hover:bg-page">
              <Users className="h-4 w-4" aria-hidden /> Thành viên
            </summary>
            <div className="absolute right-0 z-10 mt-1 max-h-[70dvh] w-[min(92vw,26rem)] space-y-4 overflow-y-auto rounded-xl border border-line bg-surface p-3 shadow-lg">
              <ul className="space-y-1">
                {list.map((m) => (
                  <li key={m.id} className="flex items-center justify-between gap-2 text-sm">
                    <span><OnlineDot id={m.id} className="mr-1.5" />{m.name}{m.id === ctx.userId && " (bạn)"}{m.isAdmin && <span className="ml-1 text-xs text-brand-dark">· quản trị nhóm</span>}</span>
                    {amAdmin && m.id !== ctx.userId && (
                      <ActionButton action={removeMember} fields={{ room_id: id, profile_id: m.id }} variant="ghost" confirm={`Mời ${m.name} ra khỏi nhóm?`}>Mời ra</ActionButton>
                    )}
                  </li>
                ))}
              </ul>
              {amAdmin && (
                <>
                  <ActionForm action={renameGroup} className="flex items-end gap-2 border-t border-line pt-3">
                    <input type="hidden" name="room_id" value={id} />
                    <Field label="Đổi tên nhóm" className="flex-1">
                      <input name="name" required maxLength={80} defaultValue={room.name ?? ""} className="input" />
                    </Field>
                    <SubmitButton variant="secondary">Lưu</SubmitButton>
                  </ActionForm>
                  <ActionForm action={addMembers} className="space-y-2 border-t border-line pt-3" resetOnSuccess>
                    <input type="hidden" name="room_id" value={id} />
                    <span className="label">Thêm thành viên</span>
                    <PeoplePicker people={people.filter((p) => !memberIds.has(p.id))} name="members" defaultSelected={[]} />
                    <SubmitButton variant="secondary" pendingText="Đang thêm…">Thêm vào nhóm</SubmitButton>
                  </ActionForm>
                </>
              )}
              <div className="border-t border-line pt-3">
                <ActionButton action={removeMember} fields={{ room_id: id, profile_id: ctx.userId }} variant="danger" confirm="Rời khỏi nhóm này? Bạn sẽ không xem được tin nhắn của nhóm nữa.">Rời nhóm</ActionButton>
              </div>
            </div>
          </details>
        )}
      </div>
      <Conversation key={id} roomId={id} meId={ctx.userId} isGroup={isGroup} names={names} initial={initial} pinned={(pins ?? []) as unknown as Msg[]} canPin={canPin} canFile={canFile} hasMore={hasMore} />
    </section>
  );
}
