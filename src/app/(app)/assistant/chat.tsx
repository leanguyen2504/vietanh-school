"use client";

import Link from "next/link";
import { Fragment, useEffect, useRef, useState, useTransition } from "react";
import clsx from "clsx";
import { Loader2, RotateCcw, Send, Sparkles } from "lucide-react";
import { btn } from "@/components/ui";
import type { SuggestionGroup } from "@/lib/assistant/suggestions";
import { askAssistant } from "./actions";

type Msg = { role: "user" | "assistant"; text: string; error?: boolean };

export function AssistantChat({ firstName, groups, initialUsed, limit }: { firstName: string; groups: SuggestionGroup[]; initialUsed: number; limit: number }) {
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [used, setUsed] = useState(initialUsed);
  const [pending, start] = useTransition();
  const endRef = useRef<HTMLDivElement>(null);
  const left = Math.max(0, limit - used);

  useEffect(() => endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" }), [msgs, pending]);

  const ask = (q: string) => {
    const question = q.trim();
    if (!question || pending) return;
    const history = msgs.filter((m) => !m.error).map(({ role, text }) => ({ role, text }));
    setMsgs((m) => [...m, { role: "user", text: question }]);
    setInput("");
    start(async () => {
      const res = await askAssistant({ question, history }).catch(() => ({ ok: false as const, error: "Mất kết nối, bạn thử lại nhé." }));
      if ("used" in res && typeof res.used === "number") setUsed(res.used);
      setMsgs((m) => [...m, res.ok ? { role: "assistant", text: res.answer } : { role: "assistant", text: res.error, error: true }]);
    });
  };

  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_300px]">
      <section className="flex min-h-[60vh] flex-col rounded-xl border border-line bg-surface">
        <div className="flex-1 space-y-4 overflow-y-auto p-4">
          {msgs.length === 0 && (
            <div className="rounded-lg bg-brand-soft/60 p-4 text-sm text-ink">
              <p className="flex items-center gap-2 font-semibold text-brand-dark"><Sparkles className="h-4 w-4" aria-hidden /> Chào {firstName}!</p>
              <p className="mt-1">Bạn có thể bấm một câu hỏi gợi ý hoặc tự gõ câu hỏi, ví dụ “Hôm nay tôi có việc gì?”. Trợ lý sẽ tự tổng hợp từ dữ liệu trên web mà bạn được phép xem.</p>
            </div>
          )}
          {msgs.map((m, i) => (
            <div key={i} className={clsx("flex", m.role === "user" ? "justify-end" : "justify-start")}>
              <div
                className={clsx(
                  "max-w-[90%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed",
                  m.role === "user" ? "bg-brand text-white" : m.error ? "border border-danger/30 bg-danger/10 text-danger" : "border border-line bg-page text-ink",
                )}
              >
                {m.role === "user" ? m.text : <Markdown text={m.text} />}
              </div>
            </div>
          ))}
          {pending && (
            <div className="flex items-center gap-2 text-sm text-muted">
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> Đang tra cứu dữ liệu…
            </div>
          )}
          <div ref={endRef} />
        </div>
        <form
          className="flex items-end gap-2 border-t border-line p-3"
          onSubmit={(e) => {
            e.preventDefault();
            ask(input);
          }}
        >
          <label htmlFor="assistant-q" className="sr-only">Câu hỏi</label>
          <textarea
            id="assistant-q"
            rows={2}
            maxLength={500}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                ask(input);
              }
            }}
            placeholder={left ? "Nhập câu hỏi… (Enter để gửi)" : "Bạn đã hết lượt hỏi hôm nay"}
            disabled={!left}
            className="input flex-1 resize-none"
          />
          <button type="submit" className={btn("primary")} disabled={pending || !input.trim() || !left} aria-label="Gửi câu hỏi">
            <Send className="h-4 w-4" aria-hidden />
          </button>
        </form>
        <div className="flex items-center justify-between border-t border-line px-4 py-2 text-xs text-muted">
          <span>Còn {left}/{limit} câu hỏi hôm nay</span>
          {msgs.length > 0 && (
            <button type="button" onClick={() => setMsgs([])} className="flex items-center gap-1 hover:text-ink" disabled={pending}>
              <RotateCcw className="h-3 w-3" aria-hidden /> Cuộc hỏi mới
            </button>
          )}
        </div>
      </section>

      <aside className="space-y-3">
        <h2 className="text-sm font-semibold text-ink">Câu hỏi gợi ý</h2>
        {groups.map((g) => (
          <div key={g.title} className="rounded-xl border border-line bg-surface p-3">
            <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted">{g.title}</p>
            <div className="flex flex-col gap-1.5">
              {g.questions.map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => ask(q)}
                  disabled={pending || !left}
                  className="rounded-lg border border-line bg-white px-3 py-1.5 text-left text-sm text-ink transition hover:border-brand hover:bg-brand-soft disabled:opacity-50"
                >
                  {q}
                </button>
              ))}
            </div>
          </div>
        ))}
        <p className="text-xs text-muted">Câu trả lời do AI tổng hợp nên có thể chưa đầy đủ. Hãy bấm vào liên kết để xem chi tiết trên trang gốc.</p>
      </aside>
    </div>
  );
}

/** Hiển thị Markdown đơn giản: đoạn, gạch đầu dòng, **đậm**, [liên kết](/duong-dan) chỉ trong web */
function Markdown({ text }: { text: string }) {
  const blocks: { list: boolean; lines: string[] }[] = [];
  for (const raw of text.split("\n")) {
    const line = raw.trimEnd();
    const isItem = /^\s*([-*•]|\d+\.)\s+/.test(line);
    if (!line.trim()) {
      blocks.push({ list: false, lines: [] });
      continue;
    }
    const last = blocks[blocks.length - 1];
    if (last && last.list === isItem && last.lines.length) last.lines.push(line);
    else blocks.push({ list: isItem, lines: [line] });
  }
  return (
    <div className="space-y-2">
      {blocks.filter((b) => b.lines.length).map((b, i) =>
        b.list ? (
          <ul key={i} className="list-disc space-y-1 pl-5">
            {b.lines.map((l, j) => (
              <li key={j} style={{ marginLeft: Math.min(3, Math.floor((l.match(/^\s*/)?.[0].length ?? 0) / 2)) * 12 }}>
                <Inline text={l.replace(/^\s*([-*•]|\d+\.)\s+/, "")} />
              </li>
            ))}
          </ul>
        ) : (
          <p key={i}>
            {b.lines.map((l, j) => (
              <Fragment key={j}>
                {j > 0 && <br />}
                <Inline text={l.replace(/^#{1,6}\s+/, "")} bold={/^#{1,6}\s+/.test(l)} />
              </Fragment>
            ))}
          </p>
        ),
      )}
    </div>
  );
}

function Inline({ text, bold }: { text: string; bold?: boolean }) {
  const parts = text.split(/(\*\*[^*]+\*\*|\[[^\]]+\]\([^)\s]+\))/g);
  const out = parts.map((p, i) => {
    const b = p.match(/^\*\*([^*]+)\*\*$/);
    if (b) return <strong key={i}>{b[1]}</strong>;
    const a = p.match(/^\[([^\]]+)\]\(([^)\s]+)\)$/);
    if (a) {
      // Chỉ cho phép liên kết nội bộ (bắt đầu bằng "/"), không mở trang ngoài
      return a[2].startsWith("/") && !a[2].startsWith("//") ? (
        <Link key={i} href={a[2]} className="link">{a[1]}</Link>
      ) : (
        <span key={i}>{a[1]}</span>
      );
    }
    return <Fragment key={i}>{p}</Fragment>;
  });
  return bold ? <strong>{out}</strong> : <>{out}</>;
}
