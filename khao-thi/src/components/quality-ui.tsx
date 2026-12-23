import { Badge } from "@/components/ui";
import { STATUS, type StatusKey } from "@/lib/quality";
import { pct } from "@/lib/labels";

export const StatusBadge = ({ s }: { s: StatusKey }) => <Badge tone={STATUS[s].tone}><span aria-hidden>{STATUS[s].mark}</span> {STATUS[s].label}</Badge>;

/** Thanh % có vạch KPI. Chữ luôn đi kèm nên màu không phải là dấu hiệu duy nhất. */
export function Meter({ value, target, label }: { value: number | null; target?: number | null; label: string }) {
  const v = Math.max(0, Math.min(100, value ?? 0));
  const ok = target == null || v >= target;
  const text = `${label}: ${pct(value)}${target != null ? `, KPI ${pct(target)}` : ""}`;
  return (
    <div className="relative h-2.5 w-full min-w-24 rounded-full bg-brand-soft" role="img" aria-label={text} title={text}>
      <div className="h-full rounded-full" style={{ width: `${v}%`, background: value == null ? "transparent" : ok ? "var(--success)" : "var(--brand-orange)" }} />
      {target != null && <span className="absolute -top-1 h-[18px] w-0.5 bg-ink" style={{ left: `calc(${target}% - 1px)` }} aria-hidden />}
    </div>
  );
}
