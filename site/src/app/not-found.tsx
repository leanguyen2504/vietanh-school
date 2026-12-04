import Link from "next/link";

export default function NotFound() {
  return (
    <div className="container-x py-24 text-center">
      <h1 className="text-3xl font-bold text-navy">Không tìm thấy trang</h1>
      <p className="mt-3 text-muted">Trang này không tồn tại hoặc bài viết đã được gỡ.</p>
      <Link href="/" className="btn btn-primary mt-6">Về trang chủ</Link>
    </div>
  );
}
