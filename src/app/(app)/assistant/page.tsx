import { requireModule } from "@/lib/auth";
import { todayVN } from "@/lib/format";
import { suggestionsFor } from "@/lib/assistant/suggestions";
import { aiLimits } from "@/lib/assistant/limits";
import { Alert, PageHeader } from "@/components/ui";
import { AssistantChat } from "./chat";

export const metadata = { title: "Trợ lý AI" };

export default async function AssistantPage() {
  const ctx = await requireModule("assistant");
  const { perUser } = aiLimits();
  const { data } = await ctx.supabase.from("ai_usage").select("questions").eq("profile_id", ctx.userId).eq("day", todayVN()).maybeSingle();
  const ready = !!process.env.ANTHROPIC_API_KEY;

  return (
    <>
      <PageHeader
        title="Trợ lý AI"
        description="Hỏi nhanh về công việc, lịch, tuyển sinh, học sinh... Trợ lý chỉ đọc những dữ liệu bạn được phép xem và không thay đổi gì trên web."
      />
      {!ready && (
        <div className="mb-4">
          <Alert tone="warning">Trợ lý AI chưa được bật. Quản trị viên cần thêm khóa ANTHROPIC_API_KEY trên Vercel (xem README).</Alert>
        </div>
      )}
      <AssistantChat
        firstName={ctx.fullName.split(" ").pop() ?? ctx.fullName}
        groups={suggestionsFor(ctx.role, !!ctx.admissionsRole)}
        initialUsed={data?.questions ?? 0}
        limit={perUser}
      />
    </>
  );
}
