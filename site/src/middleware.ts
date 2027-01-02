import { NextResponse, type NextRequest } from "next/server";

/* Địa chỉ cũ do Vercel cấp: báo web đã chuyển sang tên miền chính thức rồi tự mở đúng trang đó.
   Chỉ khớp đúng địa chỉ production cũ nên các bản xem thử (preview) không bị ảnh hưởng. */
const OLD_HOST = "truong-vietanh.vercel.app";
const NEW_SITE = "https://vietanhhp.edu.vn";

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

export function middleware(req: NextRequest) {
  if (req.headers.get("host") !== OLD_HOST || !/^(GET|HEAD)$/.test(req.method) || req.headers.has("rsc")) return NextResponse.next();
  const to = esc(NEW_SITE + req.nextUrl.pathname + req.nextUrl.search);
  return new NextResponse(
    `<!DOCTYPE html><html lang="vi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Website đã chuyển sang vietanhhp.edu.vn</title><link rel="canonical" href="${to}"><meta http-equiv="refresh" content="4;url=${to}">
<style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#263a57;color:#fff;font:18px/1.6 system-ui,sans-serif}main{max-width:34rem;padding:2rem 1.5rem}h1{margin:0 0 .75rem;font-size:clamp(1.6rem,5vw,2.25rem);line-height:1.25}p{margin:0 0 1.5rem}a{display:inline-block;padding:.75rem 1.25rem;border-radius:.4rem;background:#b85427;color:#fff;font-weight:600;text-decoration:none}a:focus-visible{outline:3px solid #fff;outline-offset:3px}small{display:block;margin-top:1.25rem;font-size:1rem}</style></head>
<body><main><h1>Website Trường Việt-Anh đã chuyển sang địa chỉ mới</h1><p>Địa chỉ chính thức của trường là <b>vietanhhp.edu.vn</b>. Trang mới sẽ tự mở sau vài giây.</p><a href="${to}">Mở vietanhhp.edu.vn</a><small>Bạn lưu lại địa chỉ mới để lần sau vào thẳng nhé.</small></main></body></html>`,
    { headers: { "content-type": "text/html; charset=utf-8", "cache-control": "public, max-age=300" } },
  );
}

// Bỏ qua tệp tĩnh để ảnh và mã đã được nơi khác dẫn tới vẫn mở được
export const config = { matcher: ["/((?!_next/|.*\\.[a-z0-9]+$).*)"] };
