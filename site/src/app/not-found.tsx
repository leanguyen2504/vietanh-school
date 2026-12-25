import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Không tìm thấy trang" };

export default function NotFound() {
  return (
    <div className="container-x py-24 text-center">
      <h1 className="text-3xl font-bold text-navy">Không tìm thấy trang</h1>
      <p className="mt-3 text-muted">Trang này không tồn tại hoặc bài viết đã được gỡ.</p>
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        <Link href="/" className="btn btn-primary">Về trang chủ</Link>
        <Link href="/lien-he" className="btn btn-ghost">Liên hệ nhà trường</Link>
      </div>
    </div>
  );
}
