import type { Metadata } from "next";
import { Guide } from "@/components/guide";
import { ctxCanSee, getCtx } from "@/lib/auth";
import { GUIDE_GROUPS, guideFor } from "@/lib/guide";

export const metadata: Metadata = { title: "Hướng dẫn sử dụng" };

export default async function GuidePage() {
  const ctx = await getCtx();
  return <Guide topics={guideFor(ctx.role, (m) => ctxCanSee(ctx, m))} groups={GUIDE_GROUPS} />;
}
