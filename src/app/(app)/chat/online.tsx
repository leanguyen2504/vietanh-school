"use client";

import { useActionState } from "react";
import clsx from "clsx";
import { useOnlineIds } from "@/lib/online";
import { openDirect } from "./actions";

/** Chấm xanh: người này đang mở web */
export function OnlineDot({ id, className }: { id?: string | null; className?: string }) {
  const online = useOnlineIds();
  if (!id || !online.has(id)) return null;
  return <span role="img" aria-label="Đang online" title="Đang online" className={clsx("inline-block h-2.5 w-2.5 shrink-0 rounded-full bg-success", className)} />;
}

/** Dòng dưới tên cuộc trò chuyện: trạng thái của đồng nghiệp, hoặc số người đang online trong nhóm */
export function RoomStatus({ isGroup, memberIds, otherId }: { isGroup: boolean; memberIds: string[]; otherId?: string }) {
  const online = useOnlineIds();
  if (!isGroup) {
    const on = !!otherId && online.has(otherId);
    return <p className="flex items-center gap-1.5 text-xs text-muted">{on && <span className="h-2 w-2 rounded-full bg-success" aria-hidden />}{on ? "Đang online" : "Không online"}</p>;
  }
  const n = memberIds.filter((x) => online.has(x)).length;
  return (
    <p className="flex items-center gap-1.5 text-xs text-muted">
      {memberIds.length} thành viên
      {n > 0 && <><span className="h-2 w-2 rounded-full bg-success" aria-hidden />{n} đang online</>}
    </p>
  );
}

/** Đồng nghiệp đang online; bấm vào tên để nhắn riêng */
export function OnlinePeople({ people, meId }: { people: { id: string; name: string }[]; meId: string }) {
  const online = useOnlineIds();
  const [state, action, pending] = useActionState(openDirect, {});
  const list = people.filter((p) => p.id !== meId && online.has(p.id));
  return (
    <div className="border-b border-line px-3 py-2">
      <p className="flex items-center gap-1.5 text-xs font-medium text-muted">
        <span className={clsx("h-2 w-2 rounded-full", list.length ? "bg-success" : "bg-line")} aria-hidden />
        {list.length ? `${list.length} đồng nghiệp đang online` : "Chưa có đồng nghiệp nào online"}
      </p>
      {list.length > 0 && (
        <form action={action} className="mt-1.5 flex max-h-20 flex-wrap gap-1.5 overflow-y-auto">
          {list.map((p) => (
            <button key={p.id} type="submit" name="profile_id" value={p.id} disabled={pending} className="rounded-full border border-line bg-page px-2 py-0.5 text-xs text-ink hover:bg-brand-soft disabled:opacity-60" title={`Nhắn riêng cho ${p.name}`}>
              {p.name}
            </button>
          ))}
        </form>
      )}
      {state.error && <p role="alert" className="mt-1 text-xs text-danger">{state.error}</p>}
    </div>
  );
}
