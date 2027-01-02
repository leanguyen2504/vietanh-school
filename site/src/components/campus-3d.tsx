"use client";

import { useCallback, useEffect, useRef, useState } from "react";

/* Mô hình 3D khuôn viên dự kiến ở đầu trang chủ.
   public/khuon-vien/khuon-vien.js là bản đóng gói (esbuild) phần dựng hình của artifact "Trường Việt-Anh bản thoáng";
   phần vốn, giá và kế hoạch của artifact KHÔNG được đưa vào tệp này vì repo và trang web đều công khai. */
const SRC = "/khuon-vien/khuon-vien.js";
/** Mốc hiển thị: 8 là trường đủ các cấp trên mảnh đất hiện tại, chưa gồm khu đại học */
const STAGE = 8;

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

const VIEWS: { name: string; pos: Vec; target: Vec }[] = [
  { name: "Toàn cảnh", pos: [-44, 62, 100], target: [3, 11, 4] },
  { name: "Cổng trường", pos: [7, 10, 55], target: [-1, 8, 10] },
  { name: "Thư viện", pos: [-6, 24, 62], target: [18, 9, 6] },
  { name: "Trên cao", pos: [0, 135, 42], target: [0, 0, 0] },
];

export function Campus3D() {
  const box = useRef<HTMLDivElement>(null);
  const scene = useRef<Scene | null>(null);
  const [state, setState] = useState<"still" | "loading" | "live" | "failed">("still");
  const [view, setView] = useState(0);

  const show = useCallback((i: number) => {
    const s = scene.current;
    if (!s || !box.current) return;
    const { pos, target } = VIEWS[i];
    // Khung hẹp thì lùi máy quay ra xa để vẫn thấy trọn khu trường
    const k = Math.max(1, 1.33 / (box.current.clientWidth / box.current.clientHeight));
    s.ct.target.set(...target);
    s.cam.position.set(...(pos.map((p, j) => target[j] + (p - target[j]) * k) as Vec));
    s.ct.update();
    s.ve();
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
      canvas.setAttribute("aria-label", "Mô hình 3D khuôn viên dự kiến của trường, kéo để xoay");
      box.current.append(canvas);
      const s = mod.dung(canvas, () => {});
      scene.current = s;
      s.buoc(STAGE);
      // Lăn chuột và vuốt dọc vẫn cuộn trang; phóng to thu nhỏ bằng nút
      Object.assign(s.ct, { enableZoom: false, enablePan: false, minDistance: 30, maxDistance: 240, maxPolarAngle: 1.5 });
      canvas.style.touchAction = "pan-y";
      // Chờ khung hình đầu vẽ xong rồi mới ẩn ảnh tĩnh để không bị nháy
      requestAnimationFrame(() => requestAnimationFrame(() => { show(0); setState("live"); }));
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
    <div className="relative aspect-[4/3] overflow-hidden bg-[#d9d5cb] text-ink sm:aspect-[3/2] lg:aspect-auto">
      <div ref={box} className="absolute inset-0" />
      {state !== "live" && (
        <img
          src="/khuon-vien/phoi-canh-1800.webp" srcSet="/khuon-vien/phoi-canh-900.webp 900w, /khuon-vien/phoi-canh-1800.webp 1800w"
          sizes="(min-width: 1024px) 64vw, 150vw" alt="Phối cảnh khuôn viên dự kiến của trường" fetchPriority="high"
          className="pointer-events-none absolute inset-0 h-full w-full object-cover"
        />
      )}
      <p className="pointer-events-none absolute left-3 top-3 rounded-md bg-white/95 px-3 py-1.5 text-sm font-semibold text-navy">Phối cảnh dự kiến</p>
      {(state === "still" || state === "loading") && (
        <button type="button" onClick={load} disabled={state === "loading"} className={`${chip} absolute bottom-3 left-3 bg-white text-brand-dark shadow-sm`}>
          {state === "loading" ? "Đang mở mô hình 3D…" : "Xem mô hình 3D"}
        </button>
      )}
      {state === "live" && (
        <>
          <div role="group" aria-label="Góc nhìn" className="absolute bottom-3 left-3 flex max-w-[calc(100%-1.5rem)] overflow-x-auto rounded-lg bg-white/95 p-1 [scrollbar-width:none]">
            {VIEWS.map((v, i) => (
              <button key={v.name} type="button" aria-pressed={view === i} onClick={() => show(i)} className={`${chip} shrink-0 ${view === i ? "bg-brand text-white" : "hover:bg-brand-soft"}`}>{v.name}</button>
            ))}
          </div>
          <div className="absolute right-3 top-3 flex rounded-lg bg-white/95 p-1 sm:bottom-3 sm:top-auto">
            <button type="button" aria-label="Thu nhỏ" onClick={() => zoom(1.2)} className="min-h-11 w-11 rounded-md text-xl font-semibold leading-none hover:bg-brand-soft lg:min-h-9 lg:w-9">−</button>
            <button type="button" aria-label="Phóng to" onClick={() => zoom(1 / 1.2)} className="min-h-11 w-11 rounded-md text-xl font-semibold leading-none hover:bg-brand-soft lg:min-h-9 lg:w-9">+</button>
          </div>
        </>
      )}
    </div>
  );
}
