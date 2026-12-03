import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { requireModule } from "@/lib/auth";
import { staffProfiles } from "@/lib/queries";
import { admissionsPerms, gradeOptions, programOptions, staffOptions } from "@/lib/admissions";
import { Card, PageHeader } from "@/components/ui";
import { LeadForm } from "../../lead-form";

export default async function NewLead() {
  const ctx = await requireModule("admissions");
  const perms = admissionsPerms(ctx);
  if (!perms.leads) redirect("/admissions?denied=1");
  const [grades, programs, people, staff] = await Promise.all([
    gradeOptions(ctx), programOptions(ctx), perms.manage ? staffProfiles(ctx) : [], perms.manage ? staffOptions(ctx) : [],
  ]);
  const years = ctx.years.filter((y) => y.status === "active" || y.status === "draft");
  return (
    <>
      <Link href="/admissions/leads" className="mb-3 inline-flex items-center gap-1 text-sm text-muted hover:text-ink"><ArrowLeft className="h-4 w-4" /> Hồ sơ tuyển sinh</Link>
      <PageHeader title="Thêm hồ sơ tuyển sinh" description="Ghi lại thông tin khi phụ huynh hỏi về trường. Có thể bổ sung dần sau." />
      <Card><LeadForm grades={grades} programs={programs} people={people} staff={staff} manage={perms.manage} years={years} /></Card>
    </>
  );
}
