import Link from "next/link";
import clsx from "clsx";
import { Check, Plus } from "lucide-react";
import { APPROVAL_LEVEL, APPROVAL_STATUS } from "@/lib/labels";
import { Badge, btn } from "@/components/ui";

const STATUS_TONE: Record<string, "neutral" | "brand" | "success" | "warning" | "danger" | "info"> = {
  pending: "info", approved: "success", returned: "warning", rejected: "danger", withdrawn: "neutral",
};

export function ApprovalStatus({ status, step, chain }: { status: string; step: number; chain: string[] }) {
  const label = status === "pending" ? `Chờ ${APPROVAL_LEVEL[chain[step - 1]] ?? "duyệt"}` : APPROVAL_STATUS[status] ?? status;
  return <Badge tone={STATUS_TONE[status] ?? "neutral"}>{label}</Badge>;
}

/** Thanh tiến trình các cấp duyệt: ✓ đã qua · ● đang chờ · ○ chưa tới */
export function ChainProgress({ chain, step, status, compact }: { chain: string[]; step: number; status: string; compact?: boolean }) {
  return (
    <ol className={clsx("flex flex-wrap items-center gap-1.5", compact ? "text-xs" : "text-sm")} aria-label="Các cấp duyệt">
      {chain.map((lvl, i) => {
        const n = i + 1;
        const done = status === "approved" || n < step;
        const current = n === step && status === "pending";
        const stopped = n === step && (status === "returned" || status === "rejected");
        return (
          <li key={lvl} className="flex items-center gap-1.5">
            {i > 0 && <span className="text-muted" aria-hidden>→</span>}
            <span
              className={clsx(
                "inline-flex items-center gap-1 rounded-full border px-2 py-0.5",
                done && "border-success/30 bg-success/10 text-success",
                current && "border-info/40 bg-info/10 font-medium text-info",
                stopped && "border-danger/30 bg-danger/10 text-danger",
                !done && !current && !stopped && "border-line text-muted",
              )}
            >
              {done && <Check className="h-3 w-3" aria-hidden />}
              {APPROVAL_LEVEL[lvl] ?? lvl}
              <span className="sr-only">{done ? " (đã duyệt)" : current ? " (đang chờ)" : stopped ? " (dừng ở đây)" : ""}</span>
            </span>
          </li>
        );
      })}
    </ol>
  );
}

export function ApprovalTabs({ current, inbox, showInbox, showAll }: { current: string; inbox: number; showInbox: boolean; showAll: boolean }) {
  const tabs = [
    ...(showInbox ? [{ key: "inbox", label: "Chờ tôi duyệt", count: inbox }] : []),
    { key: "mine", label: "Tôi đã gửi", count: 0 },
    ...(showAll ? [{ key: "all", label: "Tất cả văn bản", count: 0 }] : []),
  ];
  return (
    <div className="mb-4 flex flex-wrap items-center gap-2 border-b border-line">
      <nav className="-mb-px flex gap-1" aria-label="Mục trình duyệt">
        {tabs.map((t) => (
          <Link key={t.key} href={`/approvals?tab=${t.key}`} aria-current={current === t.key ? "page" : undefined}
            className={clsx("border-b-2 px-3 py-2 text-sm font-medium", current === t.key ? "border-brand text-brand-dark" : "border-transparent text-muted hover:text-ink")}>
            {t.label}
            {t.count ? <span className="ml-1.5 rounded-full bg-danger px-1.5 text-xs text-white">{t.count}</span> : null}
          </Link>
        ))}
      </nav>
      <Link href="/approvals/new" className={clsx(btn("primary"), "mb-1 ml-auto")}><Plus className="h-4 w-4" />Trình văn bản</Link>
    </div>
  );
}
