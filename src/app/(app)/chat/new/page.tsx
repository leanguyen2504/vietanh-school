import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { requireModule } from "@/lib/auth";
import { Field } from "@/components/ui";
import { ActionForm, SubmitButton } from "@/components/forms";
import { loadPeople } from "../../events/data";
import { PeoplePicker } from "../../events/people-picker";
import { createGroup, openDirect } from "../actions";

export default async function NewChatPage() {
  const ctx = await requireModule("chat");
  const people = (await loadPeople(ctx)).filter((p) => p.id !== ctx.userId);
  const groups = new Map<string, typeof people>();
  people.forEach((p) => groups.set(p.group, [...(groups.get(p.group) ?? []), p]));
  const sorted = [...groups.entries()].sort((a, b) => a[0].localeCompare(b[0], "vi"));

  return (
    <section className="flex min-h-0 flex-1 flex-col overflow-y-auto">
      <div className="flex items-center gap-2 border-b border-line px-4 py-2.5">
        <Link href="/chat" className="rounded p-1 text-muted hover:bg-page md:hidden" aria-label="Quay lại"><ArrowLeft className="h-5 w-5" /></Link>
        <h2 className="font-semibold text-ink">Cuộc trò chuyện mới</h2>
      </div>
      <div className="space-y-6 p-4">
        <div>
          <h3 className="mb-2 text-sm font-semibold text-ink">Nhắn riêng cho một đồng nghiệp</h3>
          <ActionForm action={openDirect} className="flex flex-col gap-2 sm:flex-row sm:items-end">
            <Field label="Người nhận" className="flex-1">
              <select name="profile_id" required className="input" defaultValue="">
                <option value="" disabled>Chọn đồng nghiệp…</option>
                {sorted.map(([g, list]) => (
                  <optgroup key={g} label={g}>
                    {list.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                  </optgroup>
                ))}
              </select>
            </Field>
            <SubmitButton pendingText="Đang mở…">Nhắn tin</SubmitButton>
          </ActionForm>
        </div>
        <div className="border-t border-line pt-5">
          <h3 className="mb-2 text-sm font-semibold text-ink">Tạo nhóm (ví dụ: cả tổ chuyên môn)</h3>
          <ActionForm action={createGroup} className="space-y-3">
            <Field label="Tên nhóm">
              <input name="name" required maxLength={80} placeholder="Ví dụ: Tổ Toán – Tin" className="input" />
            </Field>
            <div>
              <span className="label">Thành viên</span>
              <p className="mb-1 text-xs text-muted">Bấm “Chọn cả nhóm” để thêm nhanh cả tổ. Bạn sẽ là quản trị nhóm.</p>
              <PeoplePicker people={people} name="members" defaultSelected={[]} />
            </div>
            <SubmitButton pendingText="Đang tạo…">Tạo nhóm</SubmitButton>
          </ActionForm>
        </div>
        <p className="text-xs text-muted">Gửi được chữ, ảnh và tệp đến 10 MB (trừ video). Tin trong nhóm được giữ lại; tin nhắn riêng cũ hơn 6 tháng tự động bị xóa. Người quản trị nhóm là thành viên nên đọc được mọi tin trong nhóm.</p>
      </div>
    </section>
  );
}
