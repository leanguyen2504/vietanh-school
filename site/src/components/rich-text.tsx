import { Fragment } from "react";

const IMG = /^(?:https?:\/\/\S+|\/\S+)\.(?:jpe?g|png|webp|gif)(?:\?\S*)?$/i;
const URL_RE = /(https?:\/\/[^\s]+)/g;

/** Các ảnh trong nội dung bài (dòng chỉ có link ảnh), theo thứ tự xuất hiện */
export function contentImages(text?: string | null): string[] {
  return (text ?? "").split(/\r?\n/).map((l) => l.trim()).filter((l) => IMG.test(l));
}

function Inline({ text }: { text: string }) {
  const parts = text.split(URL_RE);
  return (
    <>
      {parts.map((p, i) =>
        i % 2 === 1 ? <a key={i} href={p} target="_blank" rel="noreferrer">{p}</a> : <Fragment key={i}>{p}</Fragment>,
      )}
    </>
  );
}

/**
 * Hiển thị nội dung bài viết soạn dạng văn bản thường:
 * - Cách một dòng trống để tách đoạn
 * - Dòng bắt đầu bằng "## " là tiêu đề nhỏ, "- " là gạch đầu dòng
 * - Dòng chỉ có link ảnh (.jpg, .png…) sẽ hiện thành ảnh, nhiều ảnh liền nhau xếp thành lưới; link khác bấm được
 */
export function RichText({ text }: { text: string }) {
  const out: React.ReactNode[] = [];
  let para: string[] = [];
  let list: string[] = [];
  let imgs: string[] = [];
  const flush = () => {
    const k = out.length;
    if (imgs.length === 1) out.push(<img key={k + "i"} src={imgs[0]} alt="" loading="lazy" />);
    if (imgs.length > 1) out.push(<div key={k + "g"} className="my-5 grid grid-cols-2 gap-3">{imgs.map((u) => <img key={u} src={u} alt="" loading="lazy" className="!my-0 aspect-[3/2] object-cover" />)}</div>);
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
    if (l.startsWith("## ")) { flush(); out.push(<h2 key={out.length + "h"}>{l.slice(3)}</h2>); continue; }
    const item = /^[-•*] /.test(l);
    if ((item && para.length) || (!item && list.length)) flush();
    (item ? list : para).push(item ? l.slice(2) : l);
  }
  flush();
  return <div className="prose-va">{out}</div>;
}
