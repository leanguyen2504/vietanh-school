"use client";

import { useRef, useState } from "react";
import { ImagePlus, Loader2, X } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { btn } from "@/components/ui";

const BUCKET = "site-media";

/** Thu nhỏ ảnh trên máy (tối đa 1600px, JPEG) trước khi tải lên để trang web nhẹ và tiết kiệm dung lượng miễn phí. */
async function shrink(file: File): Promise<Blob> {
  if (file.type === "image/gif") return file;
  const bmp = await createImageBitmap(file);
  const scale = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bmp.width * scale);
  canvas.height = Math.round(bmp.height * scale);
  canvas.getContext("2d")!.drawImage(bmp, 0, 0, canvas.width, canvas.height);
  return await new Promise((res, rej) => canvas.toBlob((b) => (b ? res(b) : rej(new Error("Không đọc được ảnh"))), "image/jpeg", 0.85));
}

async function upload(file: File, folder = "posts"): Promise<string> {
  if (!file.type.startsWith("image/")) throw new Error("Chỉ tải lên tệp ảnh (jpg, png, webp, gif).");
  const blob = await shrink(file);
  if (blob.size > 5 * 1024 * 1024) throw new Error("Ảnh quá lớn (tối đa 5MB).");
  const ext = blob.type === "image/gif" ? "gif" : "jpg";
  const d = new Date();
  const path = `${folder}/${d.getFullYear()}/${String(d.getMonth() + 1).padStart(2, "0")}/${crypto.randomUUID()}.${ext}`;
  const sb = createClient();
  const { error } = await sb.storage.from(BUCKET).upload(path, blob, { contentType: blob.type, upsert: false });
  if (error) throw new Error("Chưa tải được ảnh: " + error.message);
  return sb.storage.from(BUCKET).getPublicUrl(path).data.publicUrl;
}

function useUploader(folder = "posts") {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const run = async (files: FileList | null, onUrl: (url: string) => void) => {
    if (!files?.length) return;
    setBusy(true);
    setErr("");
    try {
      for (const f of Array.from(files)) onUrl(await upload(f, folder));
    } catch (e: any) {
      setErr(e?.message ?? "Chưa tải được ảnh");
    } finally {
      setBusy(false);
    }
  };
  return { busy, err, run };
}

/** Ô chọn một ảnh (ảnh đại diện bài, ảnh nền trang chủ): lưu link ảnh vào ô ẩn `name` */
export function CoverInput({ defaultValue, name = "cover_url", label = "Chọn ảnh đại diện", folder = "posts", aspect = "aspect-video" }: { defaultValue?: string | null; name?: string; label?: string; folder?: string; aspect?: string }) {
  const [url, setUrl] = useState(defaultValue ?? "");
  const { busy, err, run } = useUploader(folder);
  const ref = useRef<HTMLInputElement>(null);
  return (
    <div>
      <input type="hidden" name={name} value={url} />
      {url ? (
        <div className="relative w-full max-w-xs">
          <img src={url} alt="" className={`${aspect} w-full rounded-lg border border-line object-cover`} />
          <button type="button" onClick={() => setUrl("")} className="absolute right-1 top-1 rounded-full bg-white/90 p-1 text-ink shadow" aria-label="Bỏ ảnh"><X className="h-4 w-4" /></button>
        </div>
      ) : (
        <button type="button" disabled={busy} onClick={() => ref.current?.click()} className={btn("secondary")}>
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <ImagePlus className="h-4 w-4" />} {busy ? "Đang tải ảnh…" : label}
        </button>
      )}
      <input ref={ref} type="file" accept="image/*" className="hidden" onChange={(e) => run(e.target.files, setUrl).then(() => { e.target.value = ""; })} />
      {err && <p className="mt-1 text-sm text-danger">{err}</p>}
    </div>
  );
}

/** Nút chèn ảnh vào nội dung bài: tải ảnh lên rồi thêm link ảnh thành một dòng riêng trong ô nội dung */
export function InsertImages({ targetId }: { targetId: string }) {
  const { busy, err, run } = useUploader();
  const ref = useRef<HTMLInputElement>(null);
  const append = (url: string) => {
    const ta = document.getElementById(targetId) as HTMLTextAreaElement | null;
    if (!ta) return;
    const pos = ta.selectionStart ?? ta.value.length;
    const before = ta.value.slice(0, pos).replace(/\s*$/, "");
    const after = ta.value.slice(pos).replace(/^\s*/, "");
    ta.value = `${before}${before ? "\n\n" : ""}${url}\n\n${after}`;
    ta.selectionStart = ta.selectionEnd = (before ? before.length + 2 : 0) + url.length + 2;
  };
  return (
    <span className="inline-flex items-center gap-2">
      <button type="button" disabled={busy} onClick={() => ref.current?.click()} className={btn("ghost")}>
        {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <ImagePlus className="h-4 w-4" />} {busy ? "Đang tải ảnh…" : "Chèn ảnh vào bài"}
      </button>
      <input ref={ref} type="file" accept="image/*" multiple className="hidden" onChange={(e) => run(e.target.files, append).then(() => { e.target.value = ""; })} />
      {err && <span className="text-sm text-danger">{err}</span>}
    </span>
  );
}
