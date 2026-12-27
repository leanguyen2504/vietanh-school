"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import clsx from "clsx";
import { createClient } from "@/lib/supabase/client";
import { SchoolMark } from "@/components/brand";
import { Alert, btn } from "@/components/ui";
import { fmtDateTime } from "@/lib/format";
import { num, pct } from "@/lib/labels";

type Q = { id: string; section_id: string | null; kind: string; prompt: string; points: number; options: { key: string; text: string }[] };
type Info = {
  error?: string; state?: "ready" | "resume" | "waiting" | "closed" | "working" | "done"; title: string; subject: string | null; candidate: string; duration_min: number | null; instructions: string | null;
  official: boolean; questions_count: number; opens_at?: string; deadline_at?: string; now?: string; sections?: { id: string; title: string; passage: string | null }[]; questions?: Q[]; responses?: Record<string, any>;
  result?: { pending?: boolean; score?: number; max?: number; pct?: number; label?: string } | null;
};
const OFFLINE = "Mất kết nối mạng. Kiểm tra mạng rồi thử lại.";

export function ExamRoom() {
  const supabase = useMemo(() => createClient(), []);
  const [code, setCode] = useState("");
  const [info, setInfo] = useState<Info | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const open = useCallback(async (start: boolean) => {
    setBusy(true); setError("");
    const { data, error } = await supabase.rpc("exam_ticket_open", { p_code: code, p_start: start });
    setBusy(false);
    if (error) return setError(OFFLINE);
    if (data.error) { setInfo(null); return setError(data.error); }
    setInfo(data);
  }, [supabase, code]);

  if (info?.state === "working") return <Working supabase={supabase} code={code} info={info} onDone={setInfo} />;
  return (
    <main className="mx-auto flex min-h-screen max-w-lg flex-col justify-center gap-6 p-4">
      <SchoolMark size="lg" />
      <section className="rounded-xl border border-line bg-surface p-6">
        {!info ? (
          <form onSubmit={(e) => { e.preventDefault(); void open(false); }} className="space-y-4">
            <h1 className="text-xl font-semibold">Phòng thi</h1>
            <label className="block"><span className="label">Mã dự thi trên phiếu của em</span>
              <input value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} required maxLength={20} autoComplete="off" spellCheck={false} className="input text-center font-mono text-2xl tracking-widest" placeholder="ABCDE-23456" /></label>
            <button className={clsx(btn("primary"), "w-full py-3 text-base")} disabled={busy}>{busy ? "Đang kiểm tra…" : "Tiếp tục"}</button>
            <details className="rounded-lg border border-info/30 bg-info/10 text-sm">
              <summary className="cursor-pointer px-3 py-3 font-medium text-info">Hướng dẫn vào phòng thi</summary>
              <ol className="list-decimal space-y-1.5 px-3 pb-3 pl-8">
                <li>Nhập đúng mã in trên phiếu dự thi rồi bấm <strong>Tiếp tục</strong>.</li>
                <li>Kiểm tra tên của mình rồi bấm <strong>Bắt đầu làm bài</strong>.</li>
                <li>Bài được lưu tự động. Làm xong thì bấm <strong>Nộp bài</strong>.</li>
                <li>Mất mạng thì giữ nguyên trang. Lỡ đóng trang thì mở lại, nhập đúng mã cũ và bấm <strong>Làm tiếp bài</strong>.</li>
              </ol>
              <p className="px-3 pb-3">Không có mã hoặc mã báo sai: hỏi giám thị.</p>
            </details>
          </form>
        ) : (
          <div className="space-y-4">
            <div><h1 className="text-xl font-semibold">{info.title}</h1><p className="mt-1 text-sm text-muted">{info.candidate}{info.subject ? ` · ${info.subject}` : ""}</p></div>
            {(info.state === "ready" || info.state === "resume") && <>
              <p className="text-sm">{info.questions_count} câu{info.duration_min ? `, ${info.duration_min} phút` : ""}. {info.official ? "Đây là bài thi chính thức." : "Đây là bài thi thử."} Bài được lưu tự động. Hết giờ, hệ thống tự nộp bài.</p>
              {info.instructions && <p className="whitespace-pre-line rounded-lg bg-page p-3 text-sm">{info.instructions}</p>}
              <p className="text-sm">Nếu tên trên không phải của em, hãy báo giám thị, không bấm bắt đầu.</p>
              <button className={clsx(btn("primary"), "w-full py-3 text-base")} disabled={busy} onClick={() => void open(true)}>{info.state === "resume" ? "Làm tiếp bài" : "Bắt đầu làm bài"}</button>
            </>}
            {info.state === "waiting" && <Alert>Kỳ thi chưa mở. Giờ mở dự kiến: {fmtDateTime(info.opens_at)}.</Alert>}
            {info.state === "closed" && <Alert tone="warning">Kỳ thi đã kết thúc.</Alert>}
            {info.state === "done" && <Done r={info.result} />}
            <button className={btn("ghost")} onClick={() => { setInfo(null); setCode(""); }}>Nhập mã khác</button>
          </div>
        )}
        {error && <div className="mt-4"><Alert tone="danger">{error}</Alert></div>}
      </section>
    </main>
  );
}

function Done({ r }: { r: Info["result"] }) {
  return (
    <div className="space-y-3"><Alert tone="success">Em đã nộp bài.</Alert>
      {r?.pending && <p className="text-sm">Bài có câu tự luận, thầy cô sẽ chấm và báo kết quả.</p>}
      {r && !r.pending && <p><span className="text-4xl font-semibold">{pct(r.pct)}</span><span className="ml-3 text-muted">{num(r.score, 2)}/{num(r.max, 2)} điểm{r.label ? ` · ${r.label}` : ""}</span></p>}
    </div>
  );
}

const answered = (v: any) => v != null && v !== "" && !(Array.isArray(v) && !v.length);

function Working({ supabase, code, info, onDone }: { supabase: ReturnType<typeof createClient>; code: string; info: Info; onDone: (i: Info) => void }) {
  const qs = useMemo(() => info.questions ?? [], [info.questions]);
  const [ans, setAns] = useState<Record<string, any>>(info.responses ?? {});
  const [dirty, setDirty] = useState(0);
  const [fail, setFail] = useState("");
  const [busy, setBusy] = useState(false);
  const pending = useRef(new Map<string, any>());
  const flushing = useRef<Promise<boolean> | null>(null);
  const done = useRef(false);
  const [end] = useState(() => Date.now() + (new Date(info.deadline_at!).getTime() - new Date(info.now!).getTime()));
  const [left, setLeft] = useState(() => end - Date.now());

  /** Gửi các câu chưa lưu, lần lượt từng câu. Lỗi mạng thì giữ lại để thử tiếp. */
  const flush = useCallback((): Promise<boolean> => {
    if (flushing.current) return flushing.current;
    const run = (async () => {
      while (pending.current.size) {
        const [q, v] = pending.current.entries().next().value as [string, any];
        const { data, error } = await supabase.rpc("exam_ticket_save", { p_code: code, p_question: q, p_response: v });
        if (error) { setFail("Chưa lưu được vì mất mạng. Hệ thống sẽ tự thử lại, em đừng tắt trang."); return false; }
        if (data.error) { setFail(data.error); return false; }
        if (pending.current.get(q) === v) pending.current.delete(q);
        setDirty(pending.current.size); setFail("");
      }
      return true;
    })().finally(() => { flushing.current = null; });
    flushing.current = run;
    return run;
  }, [supabase, code]);

  const submit = useCallback(async (auto: boolean) => {
    if (done.current) return;
    if (!auto) {
      const miss = qs.filter((q) => !answered(ans[q.id])).length;
      if (!window.confirm(miss ? `Em còn ${miss} câu chưa làm. Vẫn nộp bài?` : "Nộp bài? Sau khi nộp em không sửa được nữa.")) return;
    }
    done.current = true; setBusy(true);
    const saved = await flush();
    if (!saved && !auto) { done.current = false; setBusy(false); return; }
    const { data, error } = await supabase.rpc("exam_ticket_submit", { p_code: code });
    if (error || data?.error) { done.current = false; setBusy(false); setFail(data?.error ?? "Chưa nộp được vì mất mạng. Hãy bấm Nộp bài lần nữa."); return; }
    onDone(data);
  }, [ans, qs, flush, supabase, code, onDone]);

  const submitRef = useRef(submit);
  useEffect(() => { submitRef.current = submit; }, [submit]);
  useEffect(() => {
    let n = 0;
    const t = setInterval(() => {
      const l = end - Date.now(); setLeft(l);
      if (++n % 3 === 0 && pending.current.size && !done.current) void flush();
      // Thử nộp ngay khi hết giờ, lỗi mạng thì 5 giây thử lại
      if (l <= 0 && !done.current && (l > -1500 || n % 5 === 0)) void submitRef.current(true);
    }, 1000);
    const warn = (e: BeforeUnloadEvent) => { if (pending.current.size) e.preventDefault(); };
    window.addEventListener("beforeunload", warn);
    return () => { clearInterval(t); window.removeEventListener("beforeunload", warn); };
  }, [end, flush]);

  const set = (id: string, v: any) => { setAns((a) => ({ ...a, [id]: v })); pending.current.set(id, v); setDirty(pending.current.size); };
  const s = Math.max(0, Math.floor(left / 1000));
  const clock = `${s >= 3600 ? `${Math.floor(s / 3600)}:` : ""}${String(Math.floor((s % 3600) / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
  const n = qs.filter((q) => answered(ans[q.id])).length;
  const out = s === 0;
  return (
    <>
      <header className="sticky top-0 z-10 border-b border-line bg-surface">
        <div className="mx-auto flex max-w-3xl flex-wrap items-center gap-x-4 gap-y-1 px-4 py-3">
          <div className="min-w-0 flex-1"><p className="truncate font-semibold">{info.title}</p><p className="text-xs text-muted">{info.candidate} · đã làm {n}/{qs.length} · {fail ? "chưa lưu" : dirty ? "đang lưu…" : "đã lưu"}</p></div>
          <p className={clsx("text-xl font-semibold tabular-nums", s < 300 && "text-danger")} role="timer" aria-label="Thời gian còn lại">{clock}</p>
          <button className={btn("primary")} disabled={busy} onClick={() => void submit(false)}>{busy ? "Đang nộp…" : "Nộp bài"}</button>
        </div>
        {fail && <div className="mx-auto max-w-3xl px-4 pb-3"><Alert tone="danger">{fail}</Alert></div>}
      </header>
      <main className="mx-auto max-w-3xl space-y-4 p-4 pb-24">
        {qs.map((q, i) => {
          const sec = q.section_id && q.section_id !== qs[i - 1]?.section_id ? info.sections?.find((x) => x.id === q.section_id) : null;
          const multi = q.kind === "multi";
          const choices = q.kind === "true_false" ? [{ v: true, k: "", t: "Đúng" }, { v: false, k: "", t: "Sai" }] : q.options.map((o) => ({ v: o.key as any, k: o.key, t: o.text }));
          return (
            <div key={q.id} className="space-y-4">
              {sec && <div className="pt-3"><h2 className="font-semibold">{sec.title}</h2>{sec.passage && <p className="mt-2 whitespace-pre-line rounded-xl border border-line bg-surface p-4 leading-relaxed">{sec.passage}</p>}</div>}
              <fieldset disabled={busy || out} className="rounded-xl border border-line bg-surface p-4">
                <legend className="sr-only">Câu {i + 1}</legend>
                <p className="whitespace-pre-line leading-relaxed"><strong>Câu {i + 1}.</strong> {q.prompt} <span className="whitespace-nowrap text-xs text-muted">({num(q.points, 2)} điểm)</span></p>
                {multi && <p className="mt-1 text-sm text-muted">Có thể chọn nhiều đáp án.</p>}
                {["single", "multi", "true_false"].includes(q.kind) ? (
                  <div className="mt-3 grid gap-2">{choices.map((c) => {
                    const cur = ans[q.id]; const on = multi ? (cur ?? []).includes(c.v) : cur === c.v;
                    return (
                      <label key={String(c.v)} className={clsx("flex min-h-11 cursor-pointer items-center gap-3 rounded-lg border px-3 py-2 focus-within:ring-2 focus-within:ring-brand/40", on ? "border-brand bg-brand-soft" : "border-line hover:bg-page")}>
                        <input type={multi ? "checkbox" : "radio"} name={q.id} checked={on} className="h-4 w-4 accent-[var(--brand-orange)]"
                          onChange={() => set(q.id, multi ? (on ? cur.filter((x: string) => x !== c.v) : [...(cur ?? []), c.v].sort()) : c.v)} />
                        <span>{c.k && <strong>{c.k}. </strong>}{c.t}</span>
                      </label>);
                  })}</div>
                ) : q.kind === "short" ? <input aria-label={`Trả lời câu ${i + 1}`} className="input mt-3" maxLength={500} autoComplete="off" value={ans[q.id] ?? ""} onChange={(e) => set(q.id, e.target.value)} />
                  : <textarea aria-label={`Bài làm câu ${i + 1}`} className="input mt-3" rows={8} maxLength={9000} value={ans[q.id] ?? ""} onChange={(e) => set(q.id, e.target.value)} />}
              </fieldset>
            </div>
          );
        })}
      </main>
    </>
  );
}
