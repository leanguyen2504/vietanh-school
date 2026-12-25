"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import type { JobSummary } from "@/lib/site";

/** Bỏ dấu, chữ thường: "Tiếng Anh" -> "tieng anh" */
const norm = (s: string | null | undefined) =>
  (s ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/g, "d").replace(/Đ/g, "d").toLowerCase().trim();

/** Tách "Toàn thời gian hoặc bán thời gian", "Lịch sử và Địa lý, GDCD" thành từng giá trị để làm lựa chọn lọc */
const split = (s: string | null | undefined) =>
  (s ?? "").split(/\s*(?:,|\/|;|\bhoặc\b)\s*/i).map((x) => x.trim()).filter(Boolean).map((x) => x[0].toUpperCase() + x.slice(1));

const uniq = (xs: string[]) => {
  const seen = new Map<string, string>();
  for (const x of xs) if (!seen.has(norm(x))) seen.set(norm(x), x);
  return [...seen.values()].sort((a, b) => a.localeCompare(b, "vi"));
};

/** "Trường …, 751 Nguyễn Văn Linh, Hải Phòng" -> "751 Nguyễn Văn Linh, Hải Phòng": hai tên gọi, cùng một nơi */
const place = (s: string | null | undefined) => (s ?? "").replace(/^(?:Trường|Hệ thống)[^,]*,\s*/i, "").trim();

/** Giá trị giống nhau ở mọi tin thì ghi một lần phía trên danh sách */
const shared = (xs: string[]) => (xs[0] && xs.every((x) => x === xs[0]) ? xs[0] : null);

const fmtDay = (d: string) => d.slice(0, 10).split("-").reverse().join("/");

type Filters = { q: string; nam: string; mon: string; cap: string; loai: string; noi: string; hinh: string };
const KEYS: (keyof Filters)[] = ["q", "nam", "mon", "cap", "loai", "noi", "hinh"];

export function JobFinder({ jobs, phone, email }: { jobs: JobSummary[]; phone?: string; email?: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const sp = useSearchParams();
  const [f, setF] = useState<Filters>(() => Object.fromEntries(KEYS.map((k) => [k, sp.get(k) ?? ""])) as Filters);

  const [more, setMore] = useState(() => KEYS.some((k) => k !== "q" && k !== "mon" && sp.get(k)));

  // Ghi bộ lọc lên địa chỉ trang để chia sẻ được link (không thêm vào lịch sử)
  useEffect(() => {
    const t = setTimeout(() => {
      const p = new URLSearchParams();
      for (const k of KEYS) if (f[k]) p.set(k, f[k]);
      const qs = p.toString();
      router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
    }, 300);
    return () => clearTimeout(t);
  }, [f, pathname, router]);

  const options = useMemo(() => ({
    nam: [...new Set(jobs.map((j) => j.academic_year ?? "").filter(Boolean))].sort(),
    mon: uniq(jobs.flatMap((j) => split(j.subject))),
    cap: uniq(jobs.flatMap((j) => (j.school_level ?? "").split(/\s+và\s+|,\s*/).map((x) => x.trim()).filter(Boolean))),
    loai: uniq(jobs.flatMap((j) => split(j.employment_type))),
    noi: uniq(jobs.map((j) => place(j.work_location)).filter(Boolean)),
    hinh: uniq(jobs.map((j) => j.work_mode ?? "").filter(Boolean)),
  }), [jobs]);

  const shown = useMemo(() => {
    const words = norm(f.q).split(/\s+/).filter(Boolean);
    return jobs.filter((j) => {
      if (f.nam && j.academic_year !== f.nam) return false;
      const hay = norm([j.academic_year, j.title, j.category, j.subject, j.school_level, j.employment_type, j.work_location, j.work_mode, j.salary].join(" "));
      if (words.some((w) => !hay.includes(w))) return false;
      if (f.mon && !norm(j.subject).includes(norm(f.mon))) return false;
      if (f.cap && !norm(j.school_level).includes(norm(f.cap))) return false;
      if (f.loai && !norm(j.employment_type).includes(norm(f.loai))) return false;
      if (f.noi && norm(place(j.work_location)) !== norm(place(f.noi))) return false;
      // "Kết hợp" hợp với cả người tìm trực tiếp lẫn online
      if (f.hinh && norm(j.work_mode) !== norm(f.hinh) && !(norm(j.work_mode) === "ket hop" && f.hinh !== "Kết hợp")) return false;
      return true;
    });
  }, [jobs, f]);

  const set = (k: keyof Filters) => (e: { target: { value: string } }) => setF((cur) => ({ ...cur, [k]: e.target.value }));
  const active = KEYS.some((k) => f[k]);

  const samePlace = shared(jobs.map((j) => place(j.work_location)));
  const sameSalary = shared(jobs.map((j) => j.salary ?? ""));

  // Bộ lọc chỉ có một lựa chọn thì không giúp gì, nên ẩn đi. Trên điện thoại, ngoài Môn dạy thì gập lại.
  const select = (k: Exclude<keyof Filters, "q">, label: string, all: string) =>
    (options[k].length > 1 || f[k]) && (
      <label className={`flex-col gap-1 text-sm sm:flex ${k === "mon" || more ? "flex" : "hidden"}`}>
        <span className="font-medium text-navy">{label}</span>
        <select value={f[k]} onChange={set(k)} className="input">
          <option value="">{all}</option>
          {options[k].map((o) => <option key={o} value={o}>{o}</option>)}
        </select>
      </label>
    );

  return (
    <div className="space-y-5">
      <div role="search" className="rounded-2xl border border-line bg-white p-4 shadow-sm sm:p-5">
        <label className="relative block">
          <span className="sr-only">Tìm vị trí</span>
          <svg aria-hidden viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="pointer-events-none absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-muted"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
          <input
            type="search"
            value={f.q}
            onChange={set("q")}
            placeholder="Tìm môn, vị trí, cấp học…"
            className="input w-full pl-10"
            autoComplete="off"
          />
        </label>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {select("mon", "Môn dạy", "Tất cả các môn")}
          {select("nam", "Năm học", "Tất cả năm học")}
          {select("cap", "Cấp học", "Tất cả cấp học")}
          {select("loai", "Thời gian làm việc", "Tất cả")}
          {select("hinh", "Hình thức", "Tất cả")}
          {select("noi", "Địa điểm", "Tất cả địa điểm")}
        </div>
        <button type="button" onClick={() => setMore(!more)} aria-expanded={more} className="mt-2 inline-flex min-h-11 items-center text-sm font-medium text-brand-dark sm:hidden">
          {more ? "Thu gọn bộ lọc" : "Thêm bộ lọc"}
        </button>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-sm text-muted">
          <span aria-live="polite">{active ? `Tìm thấy ${shown.length}/${jobs.length} vị trí` : `${jobs.length} vị trí đang tuyển`}</span>
          {active && (
            <button type="button" onClick={() => setF({ q: "", nam: "", mon: "", cap: "", loai: "", noi: "", hinh: "" })} className="inline-flex items-center gap-1 font-medium text-brand-dark hover:underline">
              <span aria-hidden>×</span> Xóa bộ lọc
            </button>
          )}
        </div>
      </div>

      {(samePlace || sameSalary) && (
        <p className="text-sm text-muted">
          {[samePlace && `Nơi làm việc: ${samePlace}`, sameSalary && `Mức lương: ${sameSalary.toLowerCase()}`].filter(Boolean).join(" · ")}
        </p>
      )}

      {shown.length ? (
        <div className="grid gap-5 md:grid-cols-2">
          {shown.map((j) => (
            <Link key={j.slug} href={`/tuyen-dung/${j.slug}`} className="group rounded-2xl border border-line p-5 transition hover:border-brand hover:shadow-md">
              <p className="text-xs font-semibold uppercase tracking-wide text-brand-dark">{[j.academic_year && !j.title.includes(j.academic_year) && `Năm học ${j.academic_year}`, j.category, j.school_level].filter(Boolean).join(" · ")}</p>
              <h2 className="mt-1 text-lg font-semibold text-navy group-hover:text-brand-dark">{j.title}</h2>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {[j.subject, j.employment_type, j.work_mode].filter(Boolean).map((t) => (
                  <span key={t} className="rounded-full bg-brand-soft px-2.5 py-0.5 text-xs font-medium text-navy">{t}</span>
                ))}
              </div>
              <dl className="mt-3 grid grid-cols-[6.5rem_1fr] gap-x-4 gap-y-1 text-sm text-muted">
                {j.quantity && <><dt>Số lượng</dt><dd className="text-ink">{j.quantity}</dd></>}
                {j.salary && !sameSalary && <><dt>Mức lương</dt><dd className="text-ink">{j.salary}</dd></>}
                {j.work_location && !samePlace && <><dt>Địa điểm</dt><dd className="text-ink">{j.work_location}</dd></>}
                {j.deadline && <><dt>Hạn nộp hồ sơ</dt><dd className="text-ink">{fmtDay(j.deadline)}</dd></>}
              </dl>
              <span className="mt-4 inline-block text-sm font-semibold text-brand-dark">Xem chi tiết và ứng tuyển ›</span>
            </Link>
          ))}
        </div>
      ) : (
        <p className="rounded-xl border border-dashed border-line bg-page p-6 text-center text-muted">
          Chưa có vị trí phù hợp với tìm kiếm của anh chị. Anh chị thử bỏ bớt bộ lọc
          {email && <>, hoặc gửi hồ sơ về <a href={`mailto:${email}`} className="link">{email}</a></>}
          {phone && <>, hoặc gọi <a href={`tel:${phone.replace(/[^0-9+]/g, "")}`} className="link">{phone}</a></>}.
        </p>
      )}
    </div>
  );
}
