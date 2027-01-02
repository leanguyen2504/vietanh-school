/**
 * Biểu tượng thanh đầu trang. Mỗi mục một hình khối đặc và một màu riêng để nhận ra ngay, không cần đọc chữ.
 * Nét khoét bên trong dùng màu nền (surface).
 */
type IconProps = { className?: string };

/** Trợ lý tra cứu: rô-bốt, xanh đậm */
export function AssistantIcon({ className = "h-6 w-6" }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden className={`text-navy ${className}`}>
      <path d="M12 7V4" stroke="currentColor" strokeWidth={2} />
      <circle cx="12" cy="3.2" r="1.9" fill="currentColor" />
      <rect x="0.8" y="11" width="2.6" height="5.5" rx="1.2" fill="currentColor" />
      <rect x="20.6" y="11" width="2.6" height="5.5" rx="1.2" fill="currentColor" />
      <rect x="4.2" y="6.5" width="15.6" height="14.5" rx="3.2" fill="currentColor" />
      <g fill="var(--surface)">
        <circle cx="9" cy="12" r="1.7" />
        <circle cx="15" cy="12" r="1.7" />
        <rect x="8.5" y="16" width="7" height="1.8" rx="0.9" />
      </g>
    </svg>
  );
}

/** Tin nhắn: hai khung thoại chồng nhau, xanh lá */
export function ChatIcon({ className = "h-6 w-6" }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden className={`text-success ${className}`}>
      <path d="M11 9h9.5A2.5 2.5 0 0 1 23 11.5v5a2.5 2.5 0 0 1-2.5 2.5H20v3.5L16 19h-5a2.5 2.5 0 0 1-2.5-2.5v-5A2.5 2.5 0 0 1 11 9Z" fill="currentColor" opacity={0.45} />
      <path d="M3.5 2h12A2.5 2.5 0 0 1 18 4.5v6.5a2.5 2.5 0 0 1-2.5 2.5H8.5L4 17.5v-4h-.5A2.5 2.5 0 0 1 1 11V4.5A2.5 2.5 0 0 1 3.5 2Z" fill="currentColor" stroke="var(--surface)" strokeWidth={1.2} />
      <path d="M5 6.2h9M5 9.4h5.5" stroke="var(--surface)" strokeWidth={1.7} strokeLinecap="round" />
    </svg>
  );
}

/** Thông báo: chuông đặc, vàng cam */
export function BellIcon({ className = "h-6 w-6" }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden className={`text-warning ${className}`}>
      <path d="M12 1.5a1.6 1.6 0 0 1 1.6 1.6v.6A6.6 6.6 0 0 1 18.6 10v4.2l2.1 2.7a1 1 0 0 1-.8 1.6H4.1a1 1 0 0 1-.8-1.6l2.1-2.7V10a6.6 6.6 0 0 1 5-6.3v-.6A1.6 1.6 0 0 1 12 1.5Z" fill="currentColor" />
      <path d="M9 20h6a3 3 0 0 1-6 0Z" fill="currentColor" />
    </svg>
  );
}

/** Tài khoản: chữ cái đầu của tên (từ cuối trong họ tên) thay cho hình người chung chung */
export function AccountInitial({ name }: { name?: string | null }) {
  const initial = Array.from((name ?? "").trim().split(/\s+/).at(-1)?.normalize("NFC") ?? "")[0]?.toLocaleUpperCase("vi") ?? "?";
  return (
    <span aria-hidden className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-earth text-sm font-semibold text-white">
      {initial}
    </span>
  );
}
