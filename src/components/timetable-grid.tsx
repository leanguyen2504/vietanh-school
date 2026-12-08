import { DAY_LABEL, SESSION_LABEL, daysOf, slotRows, type TtEntry } from "@/lib/timetable";

/**
 * Lưới thời khóa biểu một tuần: hàng = buổi/tiết, cột = thứ.
 * mode "class": ô ghi môn + giáo viên; mode "staff": ô ghi lớp + môn.
 */
export function TimetableGrid({ rows, mode }: { rows: TtEntry[]; mode: "class" | "staff" }) {
  if (!rows.length) return <p className="text-sm text-muted">Chưa có thời khóa biểu.</p>;
  const days = daysOf(rows);
  const slots = slotRows(rows);
  return (
    <div className="-mx-4 overflow-x-auto px-4">
      <table className="w-full min-w-[720px] table-fixed border-collapse text-xs">
        <thead>
          <tr className="bg-brand-soft text-brand-dark">
            <th className="w-24 border border-line p-1.5 text-left">Tiết</th>
            {days.map((d) => <th key={d} className="border border-line p-1.5 text-left">{DAY_LABEL[d]}</th>)}
          </tr>
        </thead>
        <tbody>
          {slots.map((s, i) => (
            <tr key={`${s.session}-${s.period}`} className={s.session === "chieu" && slots[i - 1]?.session === "sang" ? "border-t-4 border-t-line" : ""}>
              <th className="border border-line bg-page p-1.5 text-left font-medium">
                {SESSION_LABEL[s.session]} {s.period}<span className="block font-normal text-muted">{s.time}</span>
              </th>
              {days.map((d) => {
                const cell = rows.filter((r) => r.day === d && r.session === s.session && r.period === s.period);
                return (
                  <td key={d} className="border border-line p-1.5 align-top">
                    {cell.map((r) => (
                      <div key={r.id} className="leading-snug" title={r.note ?? undefined}>
                        {mode === "staff" && <span className="font-semibold text-brand-dark">{r.classes?.name} · </span>}
                        <span className="font-medium text-ink">{r.subject}</span>
                        {r.detail && <span className="text-muted"> ({r.detail})</span>}
                        {mode === "class" && <span className="block text-muted">{r.staff?.full_name ?? r.teacher_label ?? ""}</span>}
                        {r.note && <span className="block text-[11px] text-info">{r.note}</span>}
                      </div>
                    ))}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
