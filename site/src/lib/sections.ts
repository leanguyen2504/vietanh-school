const IMG_LINE = /^\S+\.(?:jpe?g|png|webp|gif)(?:\?\S*)?$/i;

export type TextSection = { title: string; body: string };

/** Tách nội dung soạn trong mục Website trường theo các dòng "## Tiêu đề". `intro` là phần trước tiêu đề đầu tiên. */
export function splitSections(text?: string | null): { intro: string; sections: TextSection[] } {
  const [intro = "", ...rest] = (text ?? "").replace(/\r\n/g, "\n").split(/^## /m);
  return {
    intro: intro.trim(),
    sections: rest.map((r) => {
      const i = r.indexOf("\n");
      return { title: (i < 0 ? r : r.slice(0, i)).trim(), body: i < 0 ? "" : r.slice(i + 1).trim() };
    }),
  };
}

export type Room = { title: string; images: string[] };

/** Các mục chỉ gồm ảnh (phòng học, thư viện…) tách thành bộ ảnh; mục có chữ giữ nguyên dạng bài viết. */
export function splitRooms(text?: string | null): { intro: string; rooms: Room[]; rest: string } {
  const { intro, sections } = splitSections(text);
  const rooms: Room[] = [];
  const rest: string[] = [];
  for (const s of sections) {
    const lines = s.body.split("\n").map((l) => l.trim()).filter(Boolean);
    if (lines.length && lines.every((l) => IMG_LINE.test(l))) rooms.push({ title: s.title, images: lines });
    else rest.push(`## ${s.title}\n${s.body}`);
  }
  return { intro, rooms, rest: rest.join("\n\n") };
}

/** Các gạch đầu dòng "- Tên: mô tả" trong mục có tiêu đề khớp `title`. */
export function bulletsOf(text: string | null | undefined, title: RegExp): { name: string; text: string }[] {
  const s = splitSections(text).sections.find((x) => title.test(x.title));
  return (s?.body ?? "").split("\n").map((l) => /^[-•*] ([^:]+): (.+)$/.exec(l.trim())).filter((m) => !!m).map((m) => {
    const t = m[2].trim();
    return { name: m[1].trim(), text: t.charAt(0).toUpperCase() + t.slice(1) };
  });
}
