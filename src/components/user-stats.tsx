import { Alert, Card } from "@/components/ui";
import { ROLE_LABELS, type AppRole } from "@/lib/roles";

type Stats = {
  total: number; usable: number; never_signed_in: number; active_7d: number; active_30d: number; new_30d: number;
  by_role: { role: AppRole | null; count: number }[];
};

/** Số lượng tài khoản Cổng quản trị. Hàm user_stats chỉ trả số tổng hợp, chỉ Chủ đầu tư và Quản trị hệ thống gọi được. */
export async function UserStats({ supabase }: { supabase: any }) {
  const { data, error } = await supabase.rpc("user_stats");
  const s = data as Stats | null;
  if (error || !s) {
    return <Card title="Người dùng hệ thống"><Alert tone="warning">Chưa tải được số lượng người dùng.</Alert></Card>;
  }
  const figures = [
    { label: "Tổng tài khoản", value: s.total, hint: `${s.usable} đang được phép sử dụng` },
    { label: "Hoạt động 7 ngày qua", value: s.active_7d },
    { label: "Hoạt động 30 ngày qua", value: s.active_30d },
    { label: "Chưa đăng nhập lần nào", value: s.never_signed_in },
    { label: "Tài khoản mới 30 ngày", value: s.new_30d },
  ];
  return (
    <Card title="Người dùng hệ thống">
      <dl className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
        {figures.map((f) => (
          <div key={f.label}>
            <dt className="text-sm text-muted">{f.label}</dt>
            <dd className="mt-1 text-2xl font-semibold text-ink">{f.value}</dd>
            {f.hint && <dd className="text-xs text-muted">{f.hint}</dd>}
          </div>
        ))}
      </dl>
      <h3 className="mb-2 mt-5 text-sm font-medium">Theo vai trò</h3>
      <ul className="grid gap-x-8 gap-y-1 text-sm sm:grid-cols-2 lg:grid-cols-3">
        {s.by_role.map((r) => (
          <li key={r.role ?? "none"} className="flex justify-between gap-2 border-b border-line py-1">
            <span>{r.role ? ROLE_LABELS[r.role] : "Chưa cấp vai trò"}</span>
            <span className="font-semibold">{r.count}</span>
          </li>
        ))}
      </ul>
      <p className="mt-4 text-xs text-muted">Hoạt động là có đăng nhập hoặc mở lại Cổng quản trị trong khoảng thời gian đó. Số người đang mở web ngay lúc này xem ở cuối thanh menu.</p>
    </Card>
  );
}
