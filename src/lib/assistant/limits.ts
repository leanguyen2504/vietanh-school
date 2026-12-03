/** Hạn mức câu hỏi mỗi ngày, chỉnh bằng biến môi trường trên Vercel. */
export function aiLimits() {
  const num = (v: string | undefined, d: number) => {
    const n = Number(v);
    return Number.isFinite(n) && n > 0 ? Math.floor(n) : d;
  };
  return {
    perUser: num(process.env.AI_DAILY_LIMIT_PER_USER, 20),
    school: num(process.env.AI_DAILY_LIMIT_SCHOOL, 300),
  };
}
