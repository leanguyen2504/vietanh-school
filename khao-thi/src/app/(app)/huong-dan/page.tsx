import type { Metadata } from "next";
import { Guide } from "@/components/guide";
import { getCtx } from "@/lib/auth";
import { GUIDE_GROUPS, guideFor } from "@/lib/guide";

export const metadata: Metadata = { title: "Hướng dẫn sử dụng" };

export default async function GuidePage() {
  return <Guide topics={guideFor(await getCtx())} groups={GUIDE_GROUPS} />;
}
