import { redirect } from "next/navigation";
import { EXAM_ROLE_LABELS, getCtx, type ExamRole } from "@/lib/auth";
import { ActionButton, ActionForm, SubmitButton } from "@/components/forms";
import { Badge, Card, Field, PageHeader, TableWrap } from "@/components/ui";
import { grantAccess, revokeAccess, setRoom } from "./actions";

export default async function SettingsPage() {
  const { supabase, role, userId } = await getCtx();
  if (role !== "owner") redirect("/");
  const [{ data: room }, { data: access }] = await Promise.all([
    supabase.from("app_settings").select("value").eq("key", "exam_room_open").maybeSingle(),
    supabase.from("exam_access").select("profile_id, role, profiles!exam_access_profile_id_fkey(full_name, email)").order("added_at"),
  ]);
  const open = room?.value === true;
  return (
    <>
      <PageHeader title="Phân quyền và phòng thi" />
      <div className="grid gap-5 lg:grid-cols-2">
        <Card title="Phòng thi trên máy" actions={<Badge tone={open ? "success" : "neutral"}>{open ? "Đang mở" : "Đang đóng"}</Badge>}>
          <p className="mb-4 text-sm">{open ? "Người có mã dự thi vào làm bài được trong giờ của kỳ thi." : "Chỉ quản trị khảo thí dùng được phòng thi để chạy thử. Học sinh và giáo viên có mã cũng chưa vào được."}</p>
          <ActionButton action={setRoom} fields={{ open: open ? "0" : "1" }} variant={open ? "secondary" : "primary"} confirm={open ? "Đóng phòng thi? Người đang làm bài sẽ không lưu tiếp được." : "Mở phòng thi cho mọi người có mã dự thi?"}>{open ? "Đóng phòng thi" : "Mở phòng thi"}</ActionButton>
        </Card>
        <Card title="Người dùng được hệ thống khảo thí">
          <TableWrap><table className="table"><thead><tr><th>Người dùng</th><th>Quyền</th><th></th></tr></thead><tbody>{(access ?? []).map((a: any) => (
            <tr key={a.profile_id}><td><span className="font-medium">{a.profiles?.full_name}</span><span className="block text-xs text-muted">{a.profiles?.email}</span></td><td>{EXAM_ROLE_LABELS[a.role as ExamRole]}</td>
              <td className="text-right">{a.profile_id !== userId && <ActionButton action={revokeAccess} fields={{ id: a.profile_id }} variant="ghost" confirm={`Gỡ quyền của ${a.profiles?.full_name}?`}>Gỡ quyền</ActionButton>}</td></tr>))}</tbody></table></TableWrap>
          <ActionForm action={grantAccess} resetOnSuccess className="mt-4 grid gap-3 border-t border-line pt-4 sm:grid-cols-2">
            <Field label="Email tài khoản Cổng quản trị"><input name="email" type="email" required className="input" /></Field>
            <Field label="Quyền"><select name="role" className="input" defaultValue="viewer">{(["viewer", "grader", "manager"] as ExamRole[]).map((r) => <option key={r} value={r}>{EXAM_ROLE_LABELS[r]}</option>)}</select></Field>
            <div><SubmitButton>Cấp quyền</SubmitButton></div>
          </ActionForm>
          <p className="mt-3 text-xs text-muted">Người được cấp quyền sẽ thấy mục Khảo thí trên Cổng quản trị, xem được đề, đáp án và kết quả.</p>
        </Card>
      </div>
    </>
  );
}
