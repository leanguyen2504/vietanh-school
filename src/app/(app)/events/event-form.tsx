"use client";

import { startTransition, useActionState } from "react";
import { TriangleAlert } from "lucide-react";
import { Alert, Field, btn } from "@/components/ui";
import { KINDS } from "@/lib/calendar";
import { saveEvent, type EventFormState } from "./actions";
import { PeoplePicker, type Person } from "./people-picker";

export type EventDefaults = {
  id?: string;
  title?: string;
  kind?: string;
  visibility?: string;
  start?: string; // "YYYY-MM-DDTHH:mm" giờ VN
  end?: string;
  location?: string | null;
  owner_staff_id?: string | null;
  participants?: string | null;
  document_id?: string | null;
  description?: string | null;
  attendees?: string[];
  join?: boolean;
};

export function EventForm({ people, staff, docs, canLeadership, defaults, meId }: {
  people: Person[];
  staff: { id: string; full_name: string }[];
  docs: { id: string; title: string }[];
  canLeadership: boolean;
  defaults: EventDefaults;
  meId: string;
}) {
  const [state, action, pending] = useActionState(saveEvent, {} as EventFormState);
  // Gửi bằng onSubmit để form giữ nguyên dữ liệu khi báo trùng lịch (React tự xóa form nếu dùng action trực tiếp).
  const onSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget, (e.nativeEvent as SubmitEvent).submitter);
    startTransition(() => action(fd));
  };
  const d = defaults;
  return (
    <form onSubmit={onSubmit} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      {d.id && <input type="hidden" name="id" value={d.id} />}
      <Field label="Nội dung *" className="sm:col-span-2"><input name="title" required defaultValue={d.title} className="input" placeholder="VD: Họp tổ Toán, Dự giờ lớp 7A1…" /></Field>
      <Field label="Loại lịch">
        <select name="kind" defaultValue={d.kind ?? "work"} className="input">
          {KINDS.filter((k) => k.key !== "leadership" || canLeadership || d.kind === "leadership").map((k) => <option key={k.key} value={k.key}>{k.label}</option>)}
        </select>
      </Field>
      <Field label="Ai được xem" hint="Riêng tư: người khác chỉ thấy bạn “Bận”.">
        <select name="visibility" defaultValue={d.visibility ?? "public"} className="input">
          <option value="public">Mọi cán bộ</option>
          <option value="private">Riêng tư (chỉ người được mời)</option>
        </select>
      </Field>
      <Field label="Bắt đầu *"><input type="datetime-local" name="start_at" required defaultValue={d.start} className="input" /></Field>
      <Field label="Kết thúc *"><input type="datetime-local" name="end_at" required defaultValue={d.end} className="input" /></Field>
      <Field label="Địa điểm / phòng" hint="Trùng phòng sẽ được cảnh báo."><input name="location" defaultValue={d.location ?? ""} className="input" placeholder="VD: Phòng họp tầng 2" /></Field>
      <Field label="Người chủ trì">
        <select name="owner_staff_id" defaultValue={d.owner_staff_id ?? ""} className="input">
          <option value="">—</option>
          {staff.map((s) => <option key={s.id} value={s.id}>{s.full_name}</option>)}
        </select>
      </Field>

      <div className="sm:col-span-2 lg:col-span-4">
        <p className="mb-1 text-sm font-medium text-ink">Mời đồng nghiệp tham gia</p>
        <p className="mb-2 text-xs text-muted">Người được mời nhận thông báo và bấm Nhận / Từ chối. Chỉ cán bộ đã có tài khoản mới mời được.</p>
        <PeoplePicker people={people.filter((p) => p.id !== meId)} name="attendees" defaultSelected={d.attendees ?? []} />
        <label className="mt-2 flex items-center gap-2 text-sm">
          <input type="checkbox" name="join" value="1" defaultChecked={d.join ?? true} /> Tôi cũng tham gia lịch này
        </label>
      </div>

      <Field label="Thành phần (ghi chú)"><input name="participants" defaultValue={d.participants ?? ""} className="input" placeholder="VD: Toàn thể GV khối 6" /></Field>
      <Field label="Tài liệu liên quan">
        <select name="document_id" defaultValue={d.document_id ?? ""} className="input">
          <option value="">—</option>
          {docs.map((x) => <option key={x.id} value={x.id}>{x.title}</option>)}
        </select>
      </Field>
      <Field label="Ghi chú" className="sm:col-span-2"><input name="description" defaultValue={d.description ?? ""} className="input" /></Field>

      <div className="flex flex-wrap items-center gap-2 sm:col-span-2 lg:col-span-4">
        <button type="submit" disabled={pending} className={btn("primary")}>{pending ? "Đang xử lý…" : d.id ? "Lưu thay đổi" : "Đăng ký lịch"}</button>
        <button type="submit" name="check" value="1" disabled={pending} className={btn("secondary")}>Kiểm tra trùng lịch</button>
      </div>

      {(state.error || state.message) && (
        <div className="sm:col-span-2 lg:col-span-4"><Alert tone={state.error ? "danger" : "success"}>{state.error ?? state.message}</Alert></div>
      )}
      {state.conflicts && state.conflicts.length > 0 && (
        <div className="rounded-lg border border-warning/40 bg-warning/10 p-3 text-sm sm:col-span-2 lg:col-span-4" role="alert">
          <p className="mb-1 flex items-center gap-1.5 font-semibold text-warning"><TriangleAlert className="h-4 w-4" /> Trùng lịch ({state.conflicts.length})</p>
          <ul className="list-disc space-y-0.5 pl-5">
            {state.conflicts.map((c, i) => <li key={i}><b>{c.who}</b>: {c.title} ({c.time})</li>)}
          </ul>
          <p className="mt-2 text-xs text-muted">Đổi giờ hoặc địa điểm rồi kiểm tra lại, dùng “Tìm giờ trống” để chọn giờ hợp với mọi người, hoặc vẫn lưu nếu chấp nhận trùng.</p>
          <div className="mt-2"><button type="submit" name="force" value="1" disabled={pending} className={btn("secondary")}>Vẫn lưu dù trùng lịch</button></div>
        </div>
      )}
    </form>
  );
}
