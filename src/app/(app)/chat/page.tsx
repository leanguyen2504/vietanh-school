import Link from "next/link";
import { MessageCircle } from "lucide-react";
import { btn } from "@/components/ui";

export default function ChatHome() {
  return (
    <section className="hidden flex-1 flex-col items-center justify-center gap-3 p-6 text-center md:flex">
      <MessageCircle className="h-10 w-10 text-brand" aria-hidden />
      <p className="font-medium text-ink">Chọn một cuộc trò chuyện ở cột bên trái</p>
      <p className="max-w-sm text-sm text-muted">
        Nhắn riêng cho đồng nghiệp hoặc tạo nhóm (ví dụ theo tổ). Chỉ gửi được tin nhắn chữ. Tin nhắn cũ hơn 6 tháng sẽ tự động bị xóa.
      </p>
      <Link href="/chat/new" className={btn("primary")}>Cuộc trò chuyện mới</Link>
    </section>
  );
}
