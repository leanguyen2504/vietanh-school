"use client";

import { useMemo, useState } from "react";
import { Search, X } from "lucide-react";

export type Person = { id: string; name: string; group: string };

const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/g, "d").replace(/Đ/g, "D").toLowerCase();

/** Chọn nhiều người: tìm theo tên, chọn nhanh cả tổ / bộ phận. Gửi lên dưới dạng nhiều ô `name`. */
export function PeoplePicker({ people, name, defaultSelected }: { people: Person[]; name: string; defaultSelected: string[] }) {
  const [selected, setSelected] = useState<Set<string>>(new Set(defaultSelected));
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(defaultSelected.length > 0);

  const groups = useMemo(() => {
    const m = new Map<string, Person[]>();
    const nq = norm(q.trim());
    people.filter((p) => !nq || norm(p.name).includes(nq) || norm(p.group).includes(nq))
      .forEach((p) => m.set(p.group, [...(m.get(p.group) ?? []), p]));
    return [...m.entries()].sort((a, b) => a[0].localeCompare(b[0], "vi"));
  }, [people, q]);

  const toggle = (id: string, on?: boolean) => setSelected((prev) => {
    const next = new Set(prev);
    if (on ?? !next.has(id)) next.add(id); else next.delete(id);
    return next;
  });
  const byId = new Map(people.map((p) => [p.id, p]));

  return (
    <div className="rounded-lg border border-line bg-white">
      {[...selected].map((id) => <input key={id} type="hidden" name={name} value={id} />)}
      <div className="flex flex-wrap items-center gap-1.5 p-2">
        {[...selected].map((id) => (
          <span key={id} className="inline-flex items-center gap-1 rounded-full bg-brand-soft px-2 py-0.5 text-xs text-brand-dark">
            {byId.get(id)?.name ?? "?"}
            <button type="button" aria-label="Bỏ chọn" onClick={() => toggle(id, false)}><X className="h-3 w-3" /></button>
          </span>
        ))}
        <button type="button" className="text-xs text-brand hover:underline" onClick={() => setOpen(!open)}>
          {open ? "Thu gọn danh sách" : selected.size ? "+ Thêm người" : "+ Chọn người tham gia"}
        </button>
        {selected.size > 0 && <button type="button" className="text-xs text-muted hover:underline" onClick={() => setSelected(new Set())}>Bỏ chọn hết</button>}
      </div>
      {open && (
        <div className="border-t border-line p-2">
          <label className="mb-2 flex items-center gap-2 rounded-md border border-line px-2">
            <Search className="h-4 w-4 text-muted" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Tìm theo tên hoặc tổ…" className="w-full py-1.5 text-sm outline-none" />
          </label>
          <div className="max-h-64 space-y-3 overflow-y-auto">
            {groups.map(([g, list]) => {
              const all = list.every((p) => selected.has(p.id));
              return (
                <div key={g}>
                  <div className="mb-1 flex items-center justify-between">
                    <p className="text-xs font-semibold uppercase tracking-wide text-muted">{g}</p>
                    <button type="button" className="text-xs text-brand hover:underline" onClick={() => list.forEach((p) => toggle(p.id, !all))}>
                      {all ? "Bỏ cả nhóm" : "Chọn cả nhóm"}
                    </button>
                  </div>
                  <div className="grid gap-1 sm:grid-cols-2 lg:grid-cols-3">
                    {list.map((p) => (
                      <label key={p.id} className="flex cursor-pointer items-center gap-2 rounded px-1.5 py-1 text-sm hover:bg-page">
                        <input type="checkbox" checked={selected.has(p.id)} onChange={() => toggle(p.id)} /> {p.name}
                      </label>
                    ))}
                  </div>
                </div>
              );
            })}
            {groups.length === 0 && <p className="text-sm text-muted">Không tìm thấy ai.</p>}
          </div>
        </div>
      )}
    </div>
  );
}
