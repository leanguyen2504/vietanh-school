import clsx from "clsx";
import { fmtDateTime } from "@/lib/format";

export type Msg = { id: string; from_student: boolean; body: string; created_at: string };

/** Hội thoại học sinh và giáo viên. `mine`: bên đang xem, tin của bên đó nằm bên phải. */
export function Thread({ messages, mine }: { messages: Msg[]; mine: "student" | "staff" }) {
  if (!messages.length) return <p className="text-sm text-muted">Chưa có tin nhắn nào.</p>;
  return (
    <ol className="space-y-3">
      {messages.map((m) => {
        const own = m.from_student === (mine === "student");
        return (
          <li key={m.id} className={clsx("max-w-[85%] text-sm", own && "ml-auto")}>
            <p className={clsx("whitespace-pre-wrap break-words rounded-xl px-3 py-2", own ? "bg-brand-soft" : "bg-page")}>{m.body}</p>
            <p className={clsx("mt-0.5 text-xs text-muted", own && "text-right")}>{m.from_student ? "Học sinh" : "Giáo viên"}, {fmtDateTime(m.created_at)}</p>
          </li>
        );
      })}
    </ol>
  );
}
