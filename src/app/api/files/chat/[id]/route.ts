import { NextResponse } from "next/server";
import { getCtx } from "@/lib/auth";
import { isImageType } from "@/lib/chat-files";

/** Ảnh, tệp trong Tin nhắn. RLS của chat_messages và storage.objects chỉ cho thành viên cuộc trò chuyện xem. */
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^\d{1,18}$/.test(id)) return NextResponse.json({ error: "Không tìm thấy" }, { status: 404 });
  const ctx = await getCtx();
  const { data } = await ctx.supabase.from("chat_messages").select("file_path, file_name, file_type").eq("id", id).maybeSingle();
  if (!data?.file_path) return NextResponse.json({ error: "Không tìm thấy tệp hoặc không có quyền" }, { status: 404 });
  // Chỉ ảnh được mở ngay trong trang; tệp khác luôn tải về
  const inline = isImageType(data.file_type) && !new URL(req.url).searchParams.has("tai");
  const { data: signed, error } = await ctx.supabase.storage.from("chat-files")
    .createSignedUrl(data.file_path, inline ? 600 : 60, inline ? undefined : { download: data.file_name ?? true });
  if (error || !signed) return NextResponse.json({ error: "Không có quyền tải tệp" }, { status: 403 });
  const res = NextResponse.redirect(signed.signedUrl);
  // Ảnh: trình duyệt nhớ link trong 9 phút để không tải lại nhiều lần
  res.headers.set("Cache-Control", inline ? "private, max-age=540" : "private, no-store");
  return res;
}
