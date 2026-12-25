import { Fragment } from "react";
import { responsive } from "@/lib/image";

const IMG = /^(?:https?:\/\/\S+|\/\S+)\.(?:jpe?g|png|webp|gif)(?:\?\S*)?$/i;
/** Link web, email và số điện thoại Việt Nam trong nội dung: đều bấm được */
const LINK_RE = /(https?:\/\/[^\s]+|[\w.+-]+@[\w-]+(?:\.[\w-]+)+|(?<![\d.])0\d{2,3}[ .]?\d{3}[ .]?\d{3}(?![\d.]*\d))/g;
const hrefOf = (s: string) => (/^https?:/.test(s) ? s : s.includes("@") ? `mailto:${s}` : `tel:${s.replace(/\D/g, "")}`);

/** Các ảnh trong nội dung bài (dòng chỉ có link ảnh), theo thứ tự xuất hiện */
export function contentImages(text?: string | null): string[] {
  return (text ?? "").split(/\r?\n/).map((l) => l.trim()).filter((l) => IMG.test(l));
}

function Inline({ text }: { text: string }) {
  const parts = text.split(LINK_RE);
  return (
    <>
      {parts.map((p, i) =>
        i % 2 === 1 ? <a key={i} href={hrefOf(p)} {...(/^https?:/.test(p) ? { target: "_blank", rel: "noreferrer" } : {})}>{p}</a> : <Fragment key={i}>{p}</Fragment>,
      )}
    </>
  );
}

/**
 * Hiển thị nội dung bài viết soạn dạng văn bản thường:
 * - Cách một dòng trống để tách đoạn
 * - Dòng bắt đầu bằng "## " là tiêu đề nhỏ, "- " là gạch đầu dòng
 * - `heading`: dùng "h3" khi nội dung nằm dưới một tiêu đề phần
 * - Dòng chỉ có link ảnh (.jpg, .png…) sẽ hiện thành ảnh, nhiều ảnh liền nhau xếp thành lưới; link khác bấm được
 */
export function RichText({ text, heading: H = "h2" }: { text: string; heading?: "h2" | "h3" }) {
  const out: React.ReactNode[] = [];
  let para: string[] = [];
  let list: string[] = [];
  let imgs: string[] = [];
  const flush = () => {
    const k = out.length;
    if (imgs.length === 1) out.push(<img key={k + "i"} {...responsive(imgs[0])} sizes="(min-width: 800px) 768px, 100vw" alt="" loading="lazy" />);
    if (imgs.length > 1) out.push(<div key={k + "g"} className="my-5 grid grid-cols-2 gap-3">{imgs.map((u) => <img key={u} {...responsive(u)} sizes="(min-width: 800px) 380px, 50vw" alt="" loading="lazy" className="!my-0 aspect-[3/2] object-cover" />)}</div>);
    imgs = [];
    if (para.length) out.push(<p key={k}>{para.map((l, i) => <Fragment key={i}>{i > 0 && <br />}<Inline text={l} /></Fragment>)}</p>);
    if (list.length) out.push(<ul key={k + "u"}>{list.map((l, i) => <li key={i}><Inline text={l} /></li>)}</ul>);
    para = [];
    list = [];
  };
  for (const raw of text.replace(/\r\n/g, "\n").split("\n")) {
    const l = raw.trim();
    if (!l) { if (!imgs.length) flush(); continue; }
    if (IMG.test(l)) { if (para.length || list.length) flush(); imgs.push(l); continue; }
    if (imgs.length) flush();
    if (l.startsWith("## ")) { flush(); out.push(<H key={out.length + "h"}>{l.slice(3)}</H>); continue; }
    const item = /^[-•*] /.test(l);
    if ((item && para.length) || (!item && list.length)) flush();
    (item ? list : para).push(item ? l.slice(2) : l);
  }
  flush();
  return <div className="prose-va">{out}</div>;
}
