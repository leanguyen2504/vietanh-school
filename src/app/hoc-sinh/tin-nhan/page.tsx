import Link from "next/link";
import clsx from "clsx";
import { getStudent } from "@/lib/student";
import { ActionForm, SubmitButton } from "@/components/forms";
import { Thread, type Msg } from "@/components/thread";
import { Card, EmptyState, PageHeader } from "@/components/ui";
import { sendToTeacher } from "../actions";

export default async function StudentMessages({ searchParams }: { searchParams: Promise<{ gv?: string }> }) {
  const sp = await searchParams;
  const { supabase, me } = await getStudent();
  const teacher = me.teachers.find((t) => t.staff_id === sp.gv) ?? me.teachers[0];
  if (!teacher) return <><PageHeader title="Nhắn thầy cô" /><EmptyState title="Chưa có giáo viên được phân công" /></>;
  const { data: unread } = await supabase.rpc("student_unread");
  const { data } = await supabase.rpc("student_thread", { p_staff: teacher.staff_id });
  const waiting = new Map(((unread ?? []) as { staff_id: string; unread: number }[]).map((r) => [r.staff_id, r.unread]));
  return (
    <>
      <PageHeader title="Nhắn thầy cô" description="Em nhắn được cho thầy cô đang dạy mình. Ban Giám hiệu cũng xem được tin nhắn để bảo vệ em." />
      <div className="mb-4 flex gap-2 overflow-x-auto pb-1">
        {me.teachers.map((t) => (
          <Link key={t.staff_id} href={`?gv=${t.staff_id}`} aria-current={t.staff_id === teacher.staff_id ? "page" : undefined}
            className={clsx("flex min-h-11 items-center gap-1.5 whitespace-nowrap rounded-lg border px-3 text-sm font-medium", t.staff_id === teacher.staff_id ? "border-brand bg-brand-soft text-brand-dark" : "border-line bg-surface")}>
            {t.name}{t.staff_id !== teacher.staff_id && waiting.has(t.staff_id) && <span className="rounded-full bg-danger px-1.5 text-xs text-white">{waiting.get(t.staff_id)}</span>}
          </Link>
        ))}
      </div>
      <Card title={teacher.name}>
        <Thread messages={(data ?? []) as Msg[]} mine="student" />
        <ActionForm action={sendToTeacher} resetOnSuccess className="mt-4 space-y-2">
          <input type="hidden" name="staff_id" value={teacher.staff_id} />
          <label className="block"><span className="label">Tin nhắn của em</span><textarea name="body" rows={3} maxLength={1000} required className="input" /></label>
          <SubmitButton pendingText="Đang gửi…">Gửi</SubmitButton>
        </ActionForm>
      </Card>
    </>
  );
}
