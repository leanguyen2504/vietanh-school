"use client";

import { useCallback, useEffect, useRef, useState } from "react";

/* Mô hình 3D khuôn viên ở đầu trang chủ: hiện trạng (theo bản vẽ đo ngày 02/01/2027), cải tạo đến THPT, và định hướng có đại học.
   public/khuon-vien/khuon-vien.js là bản đóng gói (esbuild) phần dựng hình của artifact "Trường Việt-Anh bản thoáng";
   phần vốn, giá và kế hoạch của artifact KHÔNG được đưa vào tệp này vì repo và trang web đều công khai. */
const SRC = "/khuon-vien/khuon-vien.js";
type Vec = [number, number, number];
type Scene = {
  buoc(n: number): void;
  ve(): void;
  huy(): void;
  cam: { position: { set(...v: Vec): void; x: number; y: number; z: number } };
  ct: {
    target: { set(...v: Vec): void; x: number; y: number; z: number };
    enableZoom: boolean; enablePan: boolean; minDistance: number; maxDistance: number; maxPolarAngle: number;
    update(): void;
  };
};

type View = { name: string; pos: Vec; target: Vec };

/** stage là bước trong mô hình: 0 hiện trạng, 2 nhà cũ đã cải tạo và có đủ phòng THPT, 13 có cả khu đại học */
const MODES: { name: string; note: string; stage: number; views: View[] }[] = [
  {
    name: "Hiện trạng", note: "Trường hiện nay", stage: 0,
    views: [
      { name: "Toàn cảnh", pos: [-32, 42, 61], target: [1, 3, -4] },
      { name: "Sân trường", pos: [20, 10, 30], target: [6, 4, -10] },
      { name: "Phía sau", pos: [-30, 30, -60], target: [5, 3, -15] },
      { name: "Trên cao", pos: [0, 95, -10], target: [0, 0, -11] },
    ],
  },
  {
    name: "Cải tạo đến THPT", note: "Phối cảnh sau cải tạo", stage: 2,
    views: [
      { name: "Toàn cảnh", pos: [-32, 42, 61], target: [1, 3, -2] },
      { name: "Sân trường", pos: [-8, 14, 42], target: [-4, 5, -6] },
      { name: "Phía sau", pos: [-30, 30, -60], target: [5, 3, -15] },
      { name: "Trên cao", pos: [0, 95, -10], target: [0, 0, -11] },
    ],
  },
  {
    name: "Có đại học", note: "Định hướng về sau, khi được cấp phép", stage: 13,
    views: [
      { name: "Toàn cảnh", pos: [-90, 105, 95], target: [12, 12, -56] },
      { name: "Khu đại học", pos: [-120, 75, -60], target: [20, 8, -75] },
      { name: "Cổng trường", pos: [-44, 62, 100], target: [3, 11, 4] },
      { name: "Trên cao", pos: [5, 250, -50], target: [5, 0, -75] },
    ],
  },
];
const START = 1;

export function Campus3D() {
  const box = useRef<HTMLDivElement>(null);
  const scene = useRef<Scene | null>(null);
  const [state, setState] = useState<"still" | "loading" | "live" | "failed">("still");
  const [view, setView] = useState(0);
  const [mode, setMode] = useState(START);

  const show = useCallback((m: number, i: number) => {
    const s = scene.current;
    if (!s || !box.current) return;
    const { pos, target } = MODES[m].views[i];
    // Khung hẹp thì lùi máy quay ra xa để vẫn thấy trọn khu trường
    const k = Math.max(1, 1.15 / (box.current.clientWidth / box.current.clientHeight));
    s.ct.target.set(...target);
    s.cam.position.set(...(pos.map((p, j) => target[j] + (p - target[j]) * k) as Vec));
    s.ct.update();
    s.ve();
    setMode(m);
    setView(i);
  }, []);

  const started = useRef(false);
  const load = useCallback(async () => {
    if (started.current) return;
    started.current = true;
    setState("loading");
    try {
      const mod = (await import(/* webpackIgnore: true */ SRC)) as { dung(c: HTMLCanvasElement, painted: () => void): Scene };
      if (!box.current) return;
      const canvas = document.createElement("canvas");
      canvas.className = "block h-full w-full cursor-grab active:cursor-grabbing";
      canvas.setAttribute("role", "img");
      canvas.setAttribute("aria-label", "Mô hình 3D khuôn viên trường, kéo để xoay");
      box.current.append(canvas);
      const s = mod.dung(canvas, () => {});
      scene.current = s;
      s.buoc(MODES[START].stage);
      // Lăn chuột và vuốt dọc vẫn cuộn trang; phóng to thu nhỏ bằng nút
      Object.assign(s.ct, { enableZoom: false, enablePan: false, minDistance: 30, maxDistance: 480, maxPolarAngle: 1.5 });
      canvas.style.touchAction = "pan-y";
      // Chờ khung hình đầu vẽ xong rồi mới ẩn ảnh tĩnh để không bị nháy
      requestAnimationFrame(() => requestAnimationFrame(() => { show(START, 0); setState("live"); }));
    } catch {
      box.current?.replaceChildren();
      scene.current = null;
      setState("failed");
    }
  }, [show]);

  // Máy tính: tự tải khi trang đã rảnh. Điện thoại hoặc chế độ tiết kiệm dữ liệu: chỉ tải khi bấm nút
  useEffect(() => {
    const saving = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
    if (saving || !matchMedia("(min-width: 1024px) and (pointer: fine)").matches) return;
    let t = 0;
    const later = () => { t = window.setTimeout(load, 800); };
    if (document.readyState === "complete") later();
    else window.addEventListener("load", later, { once: true });
    return () => { clearTimeout(t); window.removeEventListener("load", later); };
  }, [load]);

  useEffect(() => () => { scene.current?.huy(); scene.current = null; }, []);

  const change = (m: number) => {
    if (m === mode || !scene.current) return;
    scene.current.buoc(MODES[m].stage);
    show(m, 0);
  };

  const zoom = (k: number) => {
    const s = scene.current;
    if (!s) return;
    const { position: p } = s.cam, { target: t } = s.ct;
    p.set(t.x + (p.x - t.x) * k, t.y + (p.y - t.y) * k, t.z + (p.z - t.z) * k);
    s.ct.update();
    s.ve();
  };

  const chip = "min-h-11 rounded-md px-2.5 text-sm sm:px-3 font-medium lg:min-h-9";
  return (
    <div className="relative aspect-[4/5] overflow-hidden bg-[#d9d5cb] text-ink sm:aspect-[3/2] lg:aspect-auto">
      <div ref={box} className="absolute inset-0" />
      {state !== "live" && (
        <img
          src="/khuon-vien/cai-tao-1800.webp" srcSet="/khuon-vien/cai-tao-900.webp 900w, /khuon-vien/cai-tao-1800.webp 1800w"
          sizes="(min-width: 1024px) 70vw, 250vw" alt="Phối cảnh trường sau khi cải tạo, có bậc THPT" fetchPriority="high"
          className="pointer-events-none absolute inset-0 h-full w-full object-cover"
        />
      )}
      {state !== "live" && <p className="pointer-events-none absolute left-3 top-3 rounded-md bg-white/95 px-3 py-1.5 text-sm font-semibold text-navy">{MODES[START].note}</p>}
      {(state === "still" || state === "loading") && (
        <button type="button" onClick={load} disabled={state === "loading"} className={`${chip} absolute bottom-3 left-3 bg-white text-brand-dark shadow-sm`}>
          {state === "loading" ? "Đang mở mô hình 3D…" : "Xem mô hình 3D"}
        </button>
      )}
      {state === "live" && (
        <>
          <div role="group" aria-label="Chọn mô hình" className="absolute left-3 top-3 flex max-w-[calc(100%-1.5rem)] overflow-x-auto rounded-lg bg-white/95 p-1 [scrollbar-width:none]">
            {MODES.map((m, i) => (
              <button key={m.name} type="button" aria-pressed={mode === i} onClick={() => change(i)} className={`${chip} shrink-0 ${mode === i ? "bg-navy text-white" : "text-navy hover:bg-brand-soft"}`}>{m.name}</button>
            ))}
          </div>
          <p aria-live="polite" className="pointer-events-none absolute left-3 top-[4.5rem] max-w-[calc(100%-8.5rem)] rounded-md bg-white/95 px-2.5 py-1 text-sm text-navy sm:max-w-none lg:top-16">{MODES[mode].note}</p>
          <div role="group" aria-label="Góc nhìn" className="absolute bottom-3 left-3 flex max-w-[calc(100%-1.5rem)] overflow-x-auto rounded-lg bg-white/95 p-1 [scrollbar-width:none]">
            {MODES[mode].views.map((v, i) => (
              <button key={v.name} type="button" aria-pressed={view === i} onClick={() => show(mode, i)} className={`${chip} shrink-0 ${view === i ? "bg-brand text-white" : "hover:bg-brand-soft"}`}>{v.name}</button>
            ))}
          </div>
          <div className="absolute right-3 top-[4.5rem] flex rounded-lg bg-white/95 p-1 sm:bottom-3 sm:top-auto">
            <button type="button" aria-label="Thu nhỏ" onClick={() => zoom(1.2)} className="min-h-11 w-11 rounded-md text-xl font-semibold leading-none hover:bg-brand-soft lg:min-h-9 lg:w-9">−</button>
            <button type="button" aria-label="Phóng to" onClick={() => zoom(1 / 1.2)} className="min-h-11 w-11 rounded-md text-xl font-semibold leading-none hover:bg-brand-soft lg:min-h-9 lg:w-9">+</button>
          </div>
        </>
      )}
    </div>
  );
}
