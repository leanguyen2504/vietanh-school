"use client";

import { useState } from "react";
import { responsive } from "@/lib/image";
import type { Room } from "@/lib/sections";

/** Một phòng: hiện một ảnh, bấm để xem ảnh tiếp theo. */
export function RoomCard({ room }: { room: Room }) {
  const [i, setI] = useState(0);
  const n = room.images.length;
  const img = <img {...responsive(room.images[i])} sizes="(min-width: 1024px) 280px, 50vw" alt={room.title} loading="lazy" className="aspect-[4/3] w-full object-cover" />;
  return (
    <figure className="overflow-hidden rounded-2xl border border-line bg-white">
      {n > 1 ? (
        <button type="button" onClick={() => setI((i + 1) % n)} className="relative block w-full">
          {img}
          <span className="absolute bottom-2 right-2 rounded-full bg-navy/85 px-2.5 py-1 text-xs font-medium text-white">{i + 1}/{n} ›<span className="sr-only"> xem ảnh tiếp theo</span></span>
        </button>
      ) : img}
      <figcaption className="px-3 py-2.5 text-sm font-medium text-navy">{room.title}</figcaption>
    </figure>
  );
}
