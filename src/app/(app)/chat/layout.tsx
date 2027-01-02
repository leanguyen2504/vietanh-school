import { requireModule } from "@/lib/auth";
import { Alert } from "@/components/ui";
import { loadPeople } from "../events/data";
import { RoomList, type RoomRow } from "./room-list";

export default async function ChatLayout({ children }: { children: React.ReactNode }) {
  const ctx = await requireModule("chat");
  const [{ data, error }, people] = await Promise.all([ctx.supabase.rpc("chat_my_rooms"), loadPeople(ctx)]);
  if (error) {
    return (
      <Alert tone="warning">
        Mục Tin nhắn chưa sẵn sàng: quản trị viên cần chạy file <code>supabase/migrations/0011_chat.sql</code> trong Supabase → SQL Editor.
      </Alert>
    );
  }
  return (
    <div className="-mx-4 -my-4 flex h-[calc(100dvh-6.5rem)] overflow-hidden border-line bg-surface sm:mx-0 sm:my-0 sm:h-[calc(100dvh-7.5rem)] sm:rounded-xl sm:border lg:h-[calc(100dvh-6.5rem)]">
      <RoomList rooms={(data ?? []) as RoomRow[]} meId={ctx.userId} people={people.map(({ id, name }) => ({ id, name }))} />
      {children}
    </div>
  );
}
