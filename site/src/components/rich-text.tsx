import { Fragment } from "react";

const IMG = /^https?:\/\/\S+\.(?:jpe?g|png|webp|gif)(?:\?\S*)?$/i;
const URL_RE = /(https?:\/\/[^\s]+)/g;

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
 * - Dòng chỉ có link ảnh (.jpg, .png…) sẽ hiện thành ảnh; link khác bấm được
 */
export function RichText({ text }: { text: string }) {
  const out: React.ReactNode[] = [];
  let para: string[] = [];
  let list: string[] = [];
  const flush = () => {
    const k = out.length;
    if (para.length) out.push(<p key={k}>{para.map((l, i) => <Fragment key={i}>{i > 0 && <br />}<Inline text={l} /></Fragment>)}</p>);
    if (list.length) out.push(<ul key={k + "u"}>{list.map((l, i) => <li key={i}><Inline text={l} /></li>)}</ul>);
    para = [];
    list = [];
  };
  for (const raw of text.replace(/\r\n/g, "\n").split("\n")) {
    const l = raw.trim();
    if (!l) { flush(); continue; }
    if (IMG.test(l)) { flush(); out.push(<img key={out.length + "i"} src={l} alt="" loading="lazy" />); continue; }
    if (l.startsWith("## ")) { flush(); out.push(<h2 key={out.length + "h"}>{l.slice(3)}</h2>); continue; }
    const item = /^[-•*] /.test(l);
    if ((item && para.length) || (!item && list.length)) flush();
    (item ? list : para).push(item ? l.slice(2) : l);
  }
  flush();
  return <div className="prose-va">{out}</div>;
}
