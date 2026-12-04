import { requireModule } from "@/lib/auth";
import { suggestionsFor } from "@/lib/assistant/suggestions";
import { PageHeader } from "@/components/ui";
import { AssistantChat } from "./chat";

export const metadata = { title: "Trợ lý tra cứu" };

export default async function AssistantPage() {
  const ctx = await requireModule("assistant");
  return (
    <>
      <PageHeader
        title="Trợ lý tra cứu"
        description="Hỏi nhanh về công việc, lịch, tuyển sinh, học sinh... Trợ lý tự tổng hợp từ dữ liệu bạn được phép xem và không thay đổi gì trên web."
      />
      <AssistantChat firstName={ctx.fullName.split(" ").pop() ?? ctx.fullName} groups={suggestionsFor({ role: ctx.role, unit: ctx.unit, grants: ctx.moduleGrants, admissionsRole: ctx.admissionsRole })} />
    </>
  );
}
