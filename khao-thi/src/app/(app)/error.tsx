"use client";
import { btn } from "@/components/ui";
export default function Error({ reset }: { error: Error; reset: () => void }) {
  return <div className="py-16 text-center"><h1 className="text-lg font-semibold">Không tải được dữ liệu</h1><p className="mb-4 mt-1 text-sm text-muted">Kiểm tra kết nối mạng rồi thử lại.</p><button className={btn("primary")} onClick={reset}>Thử lại</button></div>;
}
