import type { Metadata } from "next";
import Link from "next/link";
import { requireModule } from "@/lib/auth";
import { addDays, fmtDate, mondayOf, todayVN } from "@/lib/format";
import { loadWeek } from "@/lib/menus-data";
import { LOGO_URL } from "@/components/brand";
import { MealSheet } from "@/components/meal-sheet";
import { btn } from "@/components/ui";
import { PrintButton } from "./print-button";

export const metadata: Metadata = { title: "Phiếu thực đơn tuần — Trường Việt-Anh" };

/** Phiếu thực đơn tuần để in / lưu PDF / gửi phụ huynh: ảnh món, định lượng, số suất. Không có giá. */
export default async function MenuSheetPage({ searchParams }: { searchParams: Promise<{ w?: string; anh?: string; tong?: string }> }) {
  const sp = await searchParams;
  const ctx = await requireModule("menus");
  const week = mondayOf(sp.w && /^\d{4}-\d{2}-\d{2}$/.test(sp.w) ? sp.w : todayVN());
  const data = await loadWeek(ctx, week);
  // Phiếu không bao giờ hiện giá, kể cả với người xem được chi phí
  const noImg = sp.anh === "0";
  const noTotals = sp.tong === "0";
  const q = (k: string, v: boolean) => {
    const p = new URLSearchParams({ w: week });
    if (k === "anh" ? !v : noImg) p.set("anh", "0");
    if (k === "tong" ? !v : noTotals) p.set("tong", "0");
    return `?${p}`;
  };

  return (
    <main className="mx-auto max-w-[1400px] bg-white p-4 text-ink sm:p-6 print:max-w-none print:p-0">
      <style>{`@page { size: A4 landscape; margin: 10mm; } @media print { body { -webkit-print-color-adjust: exact; print-color-adjust: exact; } }`}</style>
      <div className="mb-4 flex flex-wrap items-center gap-2 print:hidden">
        <Link href={`/menus?tab=bua-an&w=${week}`} className={btn("secondary")}>‹ Quay lại</Link>
        <Link href={`/phieu-thuc-don?w=${addDays(week, -7)}`} className={btn("secondary")}>Tuần trước</Link>
        <Link href={`/phieu-thuc-don?w=${addDays(week, 7)}`} className={btn("secondary")}>Tuần sau</Link>
        <Link href={q("anh", noImg)} className={btn("ghost")}>{noImg ? "Hiện ảnh món" : "Ẩn ảnh (in tiết kiệm mực)"}</Link>
        <Link href={q("tong", noTotals)} className={btn("ghost")}>{noTotals ? "Hiện tổng nguyên liệu" : "Ẩn tổng nguyên liệu"}</Link>
        <span className="ml-auto"><PrintButton /></span>
      </div>

      <header className="mb-4 flex items-center gap-3 border-b border-line pb-3">
        <img src={LOGO_URL} alt="" className="h-14 w-14 rounded-full" />
        <div className="flex-1">
          <p className="text-sm font-semibold uppercase text-brand-dark">Trường Tiểu học và THCS Việt-Anh</p>
          <h1 className="text-xl font-bold">THỰC ĐƠN BÁN TRÚ TUẦN {fmtDate(week)} – {fmtDate(addDays(week, 5))}</h1>
        </div>
        {data.menu && <span className="text-xs text-muted">{data.menu.status === "published" ? "Đã phát hành" : "Bản nháp, chưa phát hành"}</span>}
      </header>

      {!data.menu ? <p className="py-10 text-center text-muted">Tuần này chưa có thực đơn.</p> : (
        <>
          <MealSheet week={week} data={data} compact={noImg} showTotals={!noTotals} />
          {data.menu.note && <p className="mt-3 text-sm"><span className="font-medium">Ghi chú:</span> {data.menu.note}</p>}
        </>
      )}
      <footer className="mt-8 grid grid-cols-3 gap-4 text-center text-sm print:mt-6">
        <div><p className="font-semibold">Người lập</p><p className="mt-14 text-muted">{ctx.fullName}</p></div>
        <div><p className="font-semibold">Bếp trưởng</p></div>
        <div><p className="font-semibold">Ban Giám hiệu</p></div>
      </footer>
    </main>
  );
}
