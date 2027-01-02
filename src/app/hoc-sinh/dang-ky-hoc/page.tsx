import { getStudent } from "@/lib/student";
import { fmtDate } from "@/lib/format";
import { ActionButton } from "@/components/forms";
import { Alert, Badge, EmptyState, PageHeader } from "@/components/ui";
import { cancelStudy, registerStudy } from "../actions";

type Offering = { id: string; title: string; description: string | null; schedule: string | null; teacher: string | null; capacity: number | null; taken: number; closes_on: string | null; can_register: boolean; my_status: string | null };

export default async function StudyPage() {
  const { supabase } = await getStudent();
  const { data, error } = await supabase.rpc("student_offerings");
  const rows = (data ?? []) as Offering[];
  return (
    <>
      <PageHeader title="Đăng ký học" description="Chọn lớp em muốn học thêm. Nhà trường duyệt rồi mới chính thức có tên." />
      {error && <Alert tone="danger">Chưa tải được danh sách lớp. Em thử tải lại trang nhé.</Alert>}
      {!error && !rows.length && <EmptyState title="Chưa có lớp nào mở đăng ký" />}
      <ul className="space-y-3">
        {rows.map((o) => {
          const active = o.my_status === "pending" || o.my_status === "approved";
          return (
            <li key={o.id} className="rounded-xl border border-line bg-surface p-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <h2 className="font-semibold text-ink">{o.title}</h2>
                {o.my_status === "approved" && <Badge tone="success">Đã được nhận</Badge>}
                {o.my_status === "pending" && <Badge tone="warning">Đang chờ duyệt</Badge>}
                {o.my_status === "rejected" && <Badge tone="danger">Chưa được nhận</Badge>}
              </div>
              {o.description && <p className="mt-1 whitespace-pre-line text-sm">{o.description}</p>}
              <p className="mt-2 text-sm text-muted">
                {[o.schedule, o.teacher && `Giáo viên ${o.teacher}`, o.capacity != null && `Còn ${Math.max(0, o.capacity - o.taken)} chỗ`, o.closes_on && `Hạn đăng ký ${fmtDate(o.closes_on)}`].filter(Boolean).join(" · ")}
              </p>
              <div className="mt-3">
                {o.my_status === "pending" ? <ActionButton action={cancelStudy} fields={{ id: o.id }} confirm={`Hủy đăng ký ${o.title}?`}>Hủy đăng ký</ActionButton>
                  : !active && o.my_status !== "rejected" && (o.can_register
                    ? <ActionButton action={registerStudy} fields={{ id: o.id }} variant="primary">Đăng ký</ActionButton>
                    : <p className="text-sm text-muted">Lớp này đã đủ chỗ hoặc hết hạn đăng ký.</p>)}
              </div>
            </li>
          );
        })}
      </ul>
    </>
  );
}
