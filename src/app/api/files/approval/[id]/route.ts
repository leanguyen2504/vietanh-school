import { NextResponse } from "next/server";
import { getCtx } from "@/lib/auth";

/** Tải tệp đính kèm của văn bản trình duyệt. RLS của doc_approvals và storage.objects quyết định ai xem được. */
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) return NextResponse.json({ error: "Không tìm thấy" }, { status: 404 });
  const ctx = await getCtx();
  const { data } = await ctx.supabase.from("doc_approvals").select("file_path, file_name").eq("id", id).maybeSingle();
  if (!data?.file_path) return NextResponse.json({ error: "Không tìm thấy tệp hoặc không có quyền" }, { status: 404 });
  const { data: signed, error } = await ctx.supabase.storage.from("documents").createSignedUrl(data.file_path, 60, { download: data.file_name ?? true });
  if (error || !signed) return NextResponse.json({ error: "Không có quyền tải tệp" }, { status: 403 });
  return NextResponse.redirect(signed.signedUrl);
}
