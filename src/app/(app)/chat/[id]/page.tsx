import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { requireModule } from "@/lib/auth";
import { loadPeople } from "../../events/data";
import { Conversation } from "../conversation";
import { RoomStatus } from "../online";
import type { RoomRow } from "../room-list";
import { RoomMenu } from "../room-menu";
import { MSG_COLS, MSG_COLS_BASE, type Msg } from "../shared";

const PAGE = 50;

export default async function ChatRoomPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const ctx = await requireModule("chat");
  const latest = (cols: string) => ctx.supabase.from("chat_messages").select(cols).eq("room_id", id)
    .order("created_at", { ascending: false }).order("id", { ascending: false }).limit(PAGE + 1);
  const [{ data: room }, { data: members }, latestRes, { data: pins }, people, { data: mineRooms }] = await Promise.all([
    ctx.supabase.from("chat_rooms").select("id, kind, name, created_by").eq("id", id).maybeSingle(),
    ctx.supabase.from("chat_members").select("profile_id, is_admin, last_read_at, profiles(full_name, email)").eq("room_id", id),
    latest(MSG_COLS),
    ctx.supabase.from("chat_messages").select("*").eq("room_id", id).not("pinned_at", "is", null)
      .order("pinned_at", { ascending: false }).limit(10),
    loadPeople(ctx),
    ctx.supabase.rpc("chat_my_rooms"),
  ]);
  if (!room) notFound();
  // Chưa chạy 0036: vẫn hiện tin bình thường, chỉ ẩn các chức năng mới
  const full = !latestRes.error;
  const msgs = full ? latestRes.data : (await latest(MSG_COLS_BASE)).data;
  const mine = ((mineRooms ?? []) as RoomRow[]).find((r) => r.room_id === id);
  const reads = Object.fromEntries(((members ?? []) as any[]).map((m) => [m.profile_id as string, m.last_read_at as string]));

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
  const rows = (msgs ?? []) as unknown as Msg[];
  const hasMore = rows.length > PAGE;
  const initial = rows.slice(0, PAGE).reverse();

  return (
    <section className="flex min-h-0 min-w-0 flex-1 flex-col">
      <div className="flex items-center gap-2 border-b border-line px-3 py-2">
        <Link href="/chat" className="rounded p-1 text-muted hover:bg-page md:hidden" aria-label="Quay lại danh sách"><ArrowLeft className="h-5 w-5" /></Link>
        <div className="min-w-0 flex-1">
          <h2 className="truncate font-semibold text-ink">{title}</h2>
          <RoomStatus isGroup={isGroup} memberIds={list.map((m) => m.id)} otherId={other?.id} />
        </div>
        <RoomMenu roomId={id} isGroup={isGroup} title={title} members={list} meId={ctx.userId} creatorId={room.created_by} people={people} muted={!!mine?.muted} pinned={!!mine?.pinned} names={names} full={full} />
      </div>
      <Conversation key={id} roomId={id} meId={ctx.userId} isGroup={isGroup} names={names} initial={initial} pinned={(pins ?? []) as unknown as Msg[]} reads={reads} full={full} hasMore={hasMore} />
    </section>
  );
}
