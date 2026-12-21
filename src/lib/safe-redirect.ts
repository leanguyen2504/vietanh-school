/**
 * Chỉ cho phép chuyển hướng tới đường dẫn nội bộ của chính website.
 * Chặn: "//host", "/\host" (trình duyệt coi "\" như "/"), "http://...", "javascript:", ký tự điều khiển.
 */
export function safeInternalPath(next: string | null | undefined, fallback = "/"): string {
  if (!next || typeof next !== "string") return fallback;
  if (!next.startsWith("/") || next.startsWith("//") || next.includes("\\")) return fallback;
  if (/[\u0000-\u001f\u007f]/.test(next)) return fallback;
  try {
    const u = new URL(next, "https://internal.invalid");
    if (u.origin !== "https://internal.invalid") return fallback;
    return u.pathname + u.search + u.hash;
  } catch {
    return fallback;
  }
}
