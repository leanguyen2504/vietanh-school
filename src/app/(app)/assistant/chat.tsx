"use client";

import Link from "next/link";
import { useEffect, useRef, useState, useTransition } from "react";
import clsx from "clsx";
import { Loader2, RotateCcw, Send, Sparkles } from "lucide-react";
import { Badge, btn } from "@/components/ui";
import type { SuggestionGroup } from "@/lib/assistant/suggestions";
import type { Answer } from "@/lib/assistant/answers";
import { askAssistant } from "./actions";

type Msg = { role: "user"; text: string } | { role: "bot"; answer: Answer } | { role: "error"; text: string };

export function AssistantChat({ firstName, groups }: { firstName: string; groups: SuggestionGroup[] }) {
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [pending, start] = useTransition();
  const endRef = useRef<HTMLDivElement>(null);

  // Dùng khối {} để không trả về gì: Chrome mới trả về Promise từ scrollIntoView, React sẽ tưởng là hàm dọn dẹp và báo lỗi
  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [msgs, pending]);

  const ask = (q: string) => {
    const question = q.trim();
    if (!question || pending) return;
    setMsgs((m) => [...m, { role: "user", text: question }]);
    setInput("");
    start(async () => {
      const res = await askAssistant(question).catch((e: unknown) => {
        console.error("assistant", e);
        const detail = e instanceof Error ? e.message : "";
        // Web vừa cập nhật phiên bản mới: trang đang mở là bản cũ, cần tải lại
        if (/Server Action|failed-to-find|not found/i.test(detail)) return { ok: false as const, error: "Web vừa được cập nhật. Bạn tải lại trang (F5) rồi hỏi lại nhé." };
        return { ok: false as const, error: `Không gửi được câu hỏi, bạn thử lại nhé.${detail ? ` (Chi tiết: ${detail.slice(0, 200)})` : ""}` };
      });
      setMsgs((m) => [...m, res.ok ? { role: "bot", answer: res.answer } : { role: "error", text: res.error }]);
    });
  };

  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_300px]">
      <section className="flex min-h-[60vh] flex-col rounded-xl border border-line bg-surface">
        <div className="flex-1 space-y-4 overflow-y-auto p-4">
          {msgs.length === 0 && (
            <div className="rounded-lg bg-brand-soft/60 p-4 text-sm text-ink">
              <p className="flex items-center gap-2 font-semibold text-brand-dark"><Sparkles className="h-4 w-4" aria-hidden /> Chào {firstName}!</p>
              <p className="mt-1">Bấm một câu hỏi gợi ý hoặc tự gõ câu hỏi ngắn, ví dụ “Hôm nay tôi có việc gì?”, “Lịch tuần sau”, “Tìm Nguyễn Văn A”.</p>
            </div>
          )}
          {msgs.map((m, i) =>
            m.role === "user" ? (
              <div key={i} className="flex justify-end">
                <div className="max-w-[90%] rounded-2xl bg-brand px-4 py-2.5 text-sm text-white">{m.text}</div>
              </div>
            ) : m.role === "error" ? (
              <div key={i} className="max-w-[90%] rounded-2xl border border-danger/30 bg-danger/10 px-4 py-2.5 text-sm text-danger">{m.text}</div>
            ) : (
              <AnswerView key={i} a={m.answer} onAsk={ask} groups={groups} />
            ),
          )}
          {pending && (
            <div className="flex items-center gap-2 text-sm text-muted">
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> Đang tra cứu…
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
          <input
            id="assistant-q"
            maxLength={300}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Nhập câu hỏi rồi bấm Enter…"
            className="input flex-1"
            autoComplete="off"
          />
          <button type="submit" className={btn("primary")} disabled={pending || !input.trim()} aria-label="Gửi câu hỏi">
            <Send className="h-4 w-4" aria-hidden />
          </button>
          {msgs.length > 0 && (
            <button type="button" onClick={() => setMsgs([])} className={btn("ghost")} disabled={pending} title="Xóa cuộc hỏi">
              <RotateCcw className="h-4 w-4" aria-hidden />
            </button>
          )}
        </form>
      </section>

      <aside className="space-y-3">
        <h2 className="text-sm font-semibold text-ink">Câu hỏi gợi ý</h2>
        {groups.map((g) => (
          <SuggestionCard key={g.title} g={g} onAsk={ask} disabled={pending} />
        ))}
        <div className="rounded-xl border border-dashed border-line p-3 text-xs text-muted">
          <p className="mb-1 font-semibold uppercase tracking-wide">Tìm người</p>
          Gõ “Tìm” và tên hoặc mã, ví dụ “Tìm Nguyễn Văn An”, “Tìm HS0123”, để xem học sinh (lớp, ngày sinh) hoặc cán bộ (chức vụ, tổ, liên hệ).
        </div>
      </aside>
    </div>
  );
}

const SHOWN = 3;

function SuggestionCard({ g, onAsk, disabled }: { g: SuggestionGroup; onAsk: (q: string) => void; disabled: boolean }) {
  const [open, setOpen] = useState(false);
  const list = open ? g.questions : g.questions.slice(0, SHOWN);
  return (
    <div className="rounded-xl border border-line bg-surface p-3">
      <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted">{g.title}</p>
      <div className="flex flex-col gap-1.5">
        {list.map((q) => (
          <button
            key={q}
            type="button"
            onClick={() => onAsk(q)}
            disabled={disabled}
            className="rounded-lg border border-line bg-white px-3 py-1.5 text-left text-sm text-ink transition hover:border-brand hover:bg-brand-soft disabled:opacity-50"
          >
            {q}
          </button>
        ))}
      </div>
      {g.questions.length > SHOWN && (
        <button type="button" onClick={() => setOpen(!open)} className="link mt-2 text-xs">
          {open ? "Thu gọn" : `Xem thêm ${g.questions.length - SHOWN} câu`}
        </button>
      )}
    </div>
  );
}

function AnswerView({ a, onAsk, groups }: { a: Answer; onAsk: (q: string) => void; groups: SuggestionGroup[] }) {
  return (
    <div className="max-w-[95%] space-y-3 rounded-2xl border border-line bg-page px-4 py-3 text-sm text-ink">
      <p className="font-medium">{a.title}</p>
      {a.blocks.map((b, i) => (
        <div key={i}>
          <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted">{b.heading}</p>
          {b.items.length === 0 ? (
            <p className="text-muted">{b.empty ?? "Không có dữ liệu."}</p>
          ) : (
            <ul className="divide-y divide-line rounded-lg border border-line bg-white">
              {b.items.map((it, j) => {
                const body = (
                  <>
                    <span className="min-w-0">
                      <span className="block font-medium">{it.text}</span>
                      {it.sub && <span className="block text-xs text-muted">{it.sub}</span>}
                    </span>
                    {it.badge && <Badge tone={it.tone === "danger" ? "danger" : it.tone === "warning" ? "warning" : "neutral"}>{it.badge}</Badge>}
                  </>
                );
                const cls = "flex items-start justify-between gap-2 px-3 py-2";
                return (
                  <li key={j}>
                    {it.href ? <Link href={it.href} className={clsx(cls, "hover:bg-brand-soft/50")}>{body}</Link> : <div className={cls}>{body}</div>}
                  </li>
                );
              })}
            </ul>
          )}
          {b.more && b.items.length > 0 && <Link href={b.more.href} className="link mt-1 inline-block text-xs">{b.more.label} →</Link>}
        </div>
      ))}
      {a.note && <p className="text-xs text-muted">{a.note}</p>}
      {a.notUnderstood && (
        <div className="flex flex-wrap gap-1.5">
          {groups.flatMap((g) => g.questions.slice(0, 1)).map((q) => (
            <button key={q} type="button" onClick={() => onAsk(q)} className="rounded-full border border-line bg-white px-3 py-1 text-xs hover:border-brand hover:bg-brand-soft">
              {q}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
