/** Kính lúp có dấu hỏi: biểu tượng chung của trang Hướng dẫn sử dụng. */
export function GuideIcon({ className = "h-5 w-5" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden className={className}>
      <circle cx="10.5" cy="10.5" r="7.5" /><path d="m21 21-5.2-5.2M8.4 8.6a2.2 2.2 0 0 1 4.2.8c0 1.4-2.1 1.7-2.1 3M10.5 14.6h.01" />
    </svg>
  );
}
