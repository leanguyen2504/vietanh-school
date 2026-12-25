import type { Metadata } from "next";
import Link from "next/link";
import { responsive } from "@/lib/image";
import { getContent, telHref } from "@/lib/site";

export const revalidate = 300;
export const metadata: Metadata = {
  title: "Hệ Nâng cao – Cambridge Advanced Track",
  description:
    "Lộ trình tiếng Anh Cambridge 9 năm (lớp 1–9) của Trường Việt-Anh: chuẩn CEFR, chứng chỉ Cambridge YLE, KET, PET, FCE và định hướng IELTS từ lớp 6.",
};

const PRIMARY = [
  {
    grade: "Lớp 1–2", tag: "Phản xạ đầu tiên", cefr: "Dưới A1 → Pre-A1", cert: "Starters",
    book: "Cambridge Global English 1-2 / Kid's Box 1-2",
    points: ["Phonics & Letter Sounds", "Trò chơi phản xạ, TPR", "Từ vựng 300+ theo chủ đề"],
  },
  {
    grade: "Lớp 3–4", tag: "Mở rộng thế giới", cefr: "A1", cert: "Movers",
    book: "Cambridge Global English 3-4",
    points: ["Đọc hiểu đoạn ngắn", "Viết câu đơn & đoạn 40–60 từ", "Thuyết trình mini 1–2 phút"],
  },
  {
    grade: "Lớp 5", tag: "Sẵn sàng THCS", cefr: "A2", cert: "Flyers",
    book: "Cambridge Global English 5 + Grammar in Use",
    points: ["Viết đoạn 80–100 từ", "Thảo luận nhóm có lập luận", "Chứng chỉ A2 Flyers cuối cấp"],
  },
];

const IELTS = [
  { n: "01", tag: "Nền", title: "Lớp 6–7: Xây gốc học thuật", sub: "KET / PET · 3.0–4.5 IELTS",
    points: ["Từ vựng học thuật theo chủ đề", "Ngữ pháp nền tảng IELTS", "Làm quen 4 kỹ năng format IELTS"] },
  { n: "02", tag: "Chuyển", title: "Lớp 8: Tiếp cận format IELTS", sub: "B2 FCE · 5 mục tiêu chuyển giao",
    points: ["Luyện Task 1 & Task 2 cơ bản", "Listening Section 1-2, Reading skimming", "Speaking Part 1-2 có khung"] },
  { n: "03", tag: "Tăng tốc", title: "Lớp 9: Tăng tốc & chuyển hệ", sub: "Luyện đề · 5.0+ IELTS",
    points: ["Full test định kỳ", "Chiến lược làm bài & quản lý thời gian", "Lộ trình cá nhân hóa lên THPT"] },
];

const PACE = [
  ["Pre-A1 Starters", "Dưới A1", "90–100h", "3h/tuần", "7–8 tháng"],
  ["A1 Movers", "A1", "100–120h", "3h/tuần", "8–10 tháng"],
  ["A2 Flyers", "A2", "120–140h", "3–4h/tuần", "9–11 tháng"],
  ["A2 KET", "A2", "120–150h", "4h/tuần", "9–12 tháng"],
  ["B1 PET", "B1", "150–200h", "4.5h/tuần", "10–12 tháng"],
  ["B2 FCE", "B2", "200–250h", "4.5–6h/tuần", "12–14 tháng"],
];

const FAQ = [
  ["Chương trình Advanced khác gì so với hệ tiếng Anh hiện tại?",
    "Hệ Nâng cao sử dụng trọn bộ khung Cambridge Global English và định hướng CEFR – IELTS rõ ràng theo từng năm. Học sinh không chỉ học giao tiếp mà được rèn tư duy học thuật, lập luận và kỹ năng làm bài chuẩn quốc tế ngay từ tiểu học."],
  ["Nếu con chưa tiếp xúc nhiều với tiếng Anh, có theo kịp không?",
    "Có. Lộ trình lớp 1–2 bắt đầu từ dưới A1 với Phonics, trò chơi và hoạt động tương tác. Giáo viên đánh giá đầu vào để xếp lớp bổ trợ và đảm bảo nhịp học 3h/tuần, hoàn thành trong 7–8 tháng."],
  ["Tần suất học có gây quá tải cho học sinh không?",
    "Nhịp học được thiết kế bền vững: 3h/tuần ở tiểu học, tăng dần lên 4.5–6h/tuần ở THCS. Thời lượng phân bổ thành các phiên 60–90 phút, kết hợp dự án, thuyết trình và hoạt động CLB để giảm áp lực thi cử."],
  ["Khi nào con bắt đầu luyện IELTS chính thức?",
    "Từ lớp 6–7 con làm quen format IELTS qua KET/PET ở mức 3.0–4.5. Lớp 8 tiếp cận FCE (B2), lớp 9 tăng tốc luyện đề và chuyển hệ với mục tiêu 5.0+, nền tảng vững để lên 6.0–6.5 ở THPT."],
];

const IMG = "/images/truong";

export default async function AdvancedTrackPage() {
  const c = await getContent();
  const map = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(c.address)}`;
  return (
    <>
      {/* Mở đầu */}
      <section className="bg-brand-soft">
        <div className="container-x grid items-center gap-10 py-12 sm:py-16 lg:grid-cols-[1.1fr_1fr]">
          <div>
            <p className="inline-block rounded-full border border-brand/30 bg-white px-3 py-1 text-xs font-semibold uppercase tracking-wider text-brand-dark">
              Năm học 2026–2027 · Hệ Nâng cao
            </p>
            <h1 className="mt-4 text-3xl font-bold leading-tight text-navy sm:text-5xl sm:leading-tight">
              Từ phản xạ đầu tiên đến <span className="text-brand">tiếng nói học thuật.</span>
            </h1>
            <p className="mt-5 max-w-xl text-lg text-muted">
              Một lộ trình Cambridge được thiết kế để học sinh Việt-Anh đi xa hơn mỗi năm học: vững nền tảng, sắc tư duy, tự tin bước vào IELTS.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/tuyen-sinh#dang-ky" className="btn btn-primary">Đăng ký tư vấn</Link>
              <a href="#lo-trinh" className="btn btn-ghost bg-white">Xem lộ trình ›</a>
            </div>
          </div>
          <div>
            <img {...responsive(`${IMG}/phong-tieng-anh-2.jpg`)} sizes="(min-width: 1024px) 520px, 100vw" alt="Học sinh Việt-Anh trong giờ tiếng Anh" className="aspect-[3/2] w-full rounded-2xl object-cover shadow-lg" />
            <div className="mt-4 grid grid-cols-2 gap-3 text-xs font-semibold uppercase tracking-wide">
              <div className="rounded-2xl bg-white p-4 text-navy shadow-sm"><span className="text-brand">01</span><br />Khung tham chiếu CEFR quốc tế</div>
              <div className="rounded-2xl bg-navy p-4 text-white shadow-sm"><span className="text-brand-light">02</span><br />Định hướng IELTS từ lớp 6</div>
            </div>
          </div>
        </div>
      </section>

      {/* Định vị chương trình */}
      <section id="lo-trinh" className="container-x scroll-mt-24 grid gap-10 section-y lg:grid-cols-2">
        <div>
          <p className="text-sm font-semibold uppercase tracking-wider text-brand-dark">Định vị chương trình</p>
          <h2 className="mt-2 section-title">Một chương trình có đích đến.</h2>
          <p className="mt-4 text-lg text-muted">
            Không chỉ học để thi chứng chỉ. Tại Việt-Anh, mỗi cấp học là một nấc thang năng lực được đo bằng CEFR, chứng chỉ Cambridge và sự trưởng thành trong tư duy.
          </p>
          <p className="mt-5 border-l-2 border-line pl-4 text-muted">
            Lộ trình 9 năm liên tục giúp học sinh xây nền tảng phản xạ tự nhiên ở tiểu học và chuyển hóa thành năng lực học thuật ở trung học.
          </p>
        </div>
        <div className="space-y-4">
          <LevelCard dark={false} n="01" title="Tiểu học" sub="Lớp 1–5" tag="Nền tảng" steps={[["Pre-A1", "Starters"], ["A1", "Movers"], ["A2", "Flyers"]]} />
          <LevelCard dark n="02" title="THCS" sub="Lớp 6–9" tag="Học thuật" steps={[["A2", "KET"], ["B1", "PET"], ["B2", "FCE → IELTS"]]} />
        </div>
      </section>

      {/* Lộ trình tiểu học */}
      <section className="bg-page">
        <div className="container-x section-y">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <h2 className="section-title">Lộ trình tiểu học:<br />vững nền, chắc nhịp.</h2>
            <p className="max-w-sm text-muted">Mỗi giai đoạn đều có mục tiêu CEFR và chứng chỉ rõ ràng, giáo trình Cambridge chính thống.</p>
          </div>
          <div className="mt-8 grid gap-5 lg:grid-cols-3">
            {PRIMARY.map((p) => (
              <div key={p.grade} className="rounded-2xl border-t-4 border-brand-bright bg-white p-6 shadow-sm">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold uppercase tracking-wider text-muted">{p.grade}</span>
                  <span className="rounded-full bg-brand-soft px-2.5 py-0.5 text-xs font-semibold text-brand-dark">{p.tag}</span>
                </div>
                <p className="mt-4 text-xs uppercase text-muted">CEFR</p>
                <p className="text-2xl font-bold text-navy">{p.cefr}</p>
                <p className="mt-2 text-sm"><span className="rounded-full bg-navy px-2.5 py-0.5 text-xs font-semibold text-white">{p.cert}</span> <span className="text-muted">Cambridge YLE</span></p>
                <hr className="my-4 border-line" />
                <p className="text-xs uppercase text-muted">Giáo trình</p>
                <p className="font-medium">{p.book}</p>
                <ul className="mt-3 space-y-1.5 sm:text-sm">
                  {p.points.map((x) => <li key={x} className="flex gap-2"><span className="text-brand">•</span>{x}</li>)}
                </ul>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Học để dùng */}
      <section className="container-x grid items-center gap-10 section-y lg:grid-cols-2">
        <div>
          <img {...responsive(`${IMG}/phong-ict-1.jpg`)} sizes="(min-width: 1024px) 540px, 100vw" loading="lazy" alt="Học sinh luyện tiếng Anh tại phòng máy của trường" className="aspect-[3/2] w-full rounded-2xl object-cover shadow-lg" />
          <div className="mt-4 grid grid-cols-3 gap-3 text-sm">
            <div className="rounded-xl border border-line p-3"><p className="text-xs font-semibold uppercase text-brand-dark">Game</p>Phonics + Trò chơi</div>
            <div className="rounded-xl bg-brand p-3 text-white"><p className="text-xs font-semibold uppercase">Listening</p>Phản xạ nghe, nói tự nhiên</div>
            <div className="rounded-xl bg-navy p-3 text-white"><p className="text-xs font-semibold uppercase text-white/70">Platform</p>Nền tảng số</div>
          </div>
          <p className="mt-3 text-sm text-muted"><b className="text-ink">Phòng Lab tương tác:</b> học sinh Việt-Anh luyện 4 kỹ năng trên nền tảng số.</p>
        </div>
        <div>
          <p className="text-sm font-semibold uppercase tracking-wider text-brand-dark">Nền tảng tiểu học</p>
          <h2 className="mt-2 section-title">Học để dùng, không chỉ để nhớ.</h2>
          <ul className="mt-6 space-y-5">
            <Check title="Cambridge Global English xuyên môn" text="Tiếng Anh tích hợp nội dung CLIL: học từ vựng qua khoa học, toán, xã hội. Mỗi unit là một dự án nhỏ." />
            <Check title="Phonics, trò chơi và hoạt động tương tác" text="Phản xạ nghe-nói tự nhiên, sửa phát âm bằng phương pháp đa giác quan. 70% thời lượng là tương tác." />
            <Check title="Chứng chỉ YLE: Starters · Movers · Flyers" text="Mốc đánh giá quốc tế mỗi 2 năm, giúp phụ huynh theo dõi tiến độ rõ ràng theo khung CEFR." />
          </ul>
          <a href="#nhip-hoc" className="btn btn-ghost mt-6">Xem thời lượng học ›</a>
        </div>
      </section>

      {/* THCS */}
      <section className="bg-navy text-white">
        <div className="container-x grid gap-10 section-y lg:grid-cols-2">
          <div>
            <p className="text-sm font-semibold uppercase tracking-wider text-brand-light">THCS 6–9</p>
            <h2 className="mt-2 text-2xl font-bold leading-tight sm:text-3xl">Tư duy trung học cơ sở: từ giao tiếp <span className="text-brand-light">đến lập luận.</span></h2>
            <p className="mt-4 text-white/80">
              Giai đoạn chuyển từ “nói được” sang “nói có tư duy”. Học sinh học cách cấu trúc ý, tranh biện, viết học thuật và làm chủ các dạng bài Cambridge ở cấp độ cao hơn.
            </p>
            <div className="mt-6 grid gap-3 sm:grid-cols-2">
              {["Academic vocabulary 1500+", "Essay 150–180 từ có lập luận", "Presentation & Debate", "Cambridge PET → FCE"].map((x) => (
                <div key={x} className="rounded-xl border border-white/15 px-4 py-3 text-sm">{x}</div>
              ))}
            </div>
          </div>
          <div className="space-y-4">
            <div className="rounded-2xl bg-white p-6 text-ink">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted">Mục tiêu cuối lớp 9</p>
              <p className="mt-2 text-5xl font-bold text-navy">B1 <span className="text-base text-brand">CEFR</span></p>
              <p className="mt-3 text-sm text-muted">Độc lập trong giao tiếp học thuật, đọc hiểu văn bản dài, viết có cấu trúc rõ ràng.</p>
              <p className="mt-4 border-t border-line pt-3 text-sm"><span className="text-brand">●</span> Vững vàng cho FCE (B2)</p>
            </div>
            <div className="rounded-2xl bg-brand p-6">
              <p className="text-xs font-semibold uppercase tracking-wider">Định hướng IELTS</p>
              <p className="mt-2 text-5xl font-bold">5+ <span className="text-base">IELTS</span></p>
              <p className="mt-3 text-sm">Nền tảng để bứt phá lên 6.0–6.5 trong 12–18 tháng ở THPT với lộ trình chuyên sâu.</p>
            </div>
          </div>
        </div>
      </section>

      {/* Tích hợp IELTS */}
      <section className="bg-brand-soft">
        <div className="container-x section-y">
          <p className="text-sm font-semibold uppercase tracking-wider text-brand-dark">Tích hợp IELTS</p>
          <h2 className="mt-2 max-w-3xl section-title">Lộ trình song song: Cambridge là bệ phóng cho IELTS.</h2>
          <div className="mt-8 grid gap-5 md:grid-cols-3">
            {IELTS.map((s) => (
              <div key={s.n} className="rounded-2xl bg-white p-6 shadow-sm">
                <div className="flex items-center justify-between">
                  <span className="grid h-12 w-12 place-items-center rounded-full bg-navy text-sm font-bold text-white">{s.n}</span>
                  <span className="rounded-full bg-brand-soft px-2.5 py-0.5 text-xs font-semibold uppercase text-brand-dark">{s.tag}</span>
                </div>
                <h3 className="mt-5 text-lg font-bold text-navy">{s.title}</h3>
                <p className="text-sm font-semibold text-brand-dark">{s.sub}</p>
                <ul className="mt-3 space-y-1.5 text-muted sm:text-sm">
                  {s.points.map((x) => <li key={x}>• {x}</li>)}
                </ul>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Nhịp học */}
      <section id="nhip-hoc" className="container-x scroll-mt-24 section-y">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <h2 className="section-title">Nhịp học bền vững.</h2>
          <p className="max-w-md text-muted">Thời lượng được tính dựa trên khuyến nghị của Cambridge English về số giờ học cần thiết để lên một bậc CEFR, điều chỉnh theo đặc thù học sinh Việt Nam.</p>
        </div>
        <p className="mt-6 text-sm text-muted sm:hidden">Vuốt ngang bảng để xem tần suất học và thời gian hoàn thành ›</p>
        <div tabIndex={0} role="region" aria-label="Bảng thời lượng học" className="mt-3 overflow-x-auto sm:mt-8 rounded-2xl border border-line">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead className="bg-navy text-xs uppercase tracking-wider text-white">
              <tr>{["Chứng chỉ", "CEFR", "Tổng số giờ", "Tần suất học", "Hoàn thành"].map((h) => <th key={h} className="px-5 py-3 font-semibold">{h}</th>)}</tr>
            </thead>
            <tbody>
              {PACE.map((r, i) => (
                <tr key={r[0]} className={i % 2 ? "bg-brand-soft/50" : "bg-white"}>
                  <td className="px-5 py-3 font-semibold">{r[0]}</td>
                  <td className="px-5 py-3"><span className="whitespace-nowrap rounded-full bg-page px-2 py-0.5 text-xs font-semibold">{r[1]}</span></td>
                  <td className="px-5 py-3">{r[2]}</td>
                  <td className="px-5 py-3">{r[3]}</td>
                  <td className="px-5 py-3 font-semibold">{r[4]}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-3 text-xs text-muted">* Số giờ mang tính tham chiếu, điều chỉnh theo năng lực đầu vào và mức độ chuyên cần. Nhà trường đánh giá định kỳ mỗi 8 tuần để cá nhân hóa nhịp học.</p>
      </section>

      {/* Năng lực */}
      <section className="bg-page">
        <div className="container-x section-y">
          <h2 className="mx-auto max-w-2xl text-center section-title">Hơn một chứng chỉ: những năng lực đi cùng ngôn ngữ.</h2>
          <div className="mt-8 grid gap-5 md:grid-cols-3">
            {[
              ["Tư duy phản biện", "Học sinh được rèn đặt câu hỏi, so sánh, phân tích quan điểm qua dự án CLIL và hoạt động tranh biện."],
              ["Kỹ năng thế kỷ 21", "Thuyết trình, làm việc nhóm, quản lý dự án, tư duy số: tích hợp trong từng unit học."],
              ["Bệ phóng THPT", "Nền tảng B1–B2 và kỹ năng học thuật giúp con tự tin chuyển tiếp lên IELTS 6.0+ và chương trình THPT quốc tế."],
            ].map(([t, d]) => (
              <div key={t} className="rounded-2xl bg-white p-6 shadow-sm">
                <h3 className="text-lg font-bold text-navy">{t}</h3>
                <p className="mt-2 leading-relaxed text-muted sm:text-sm">{d}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Hỏi đáp */}
      <section className="container-x grid gap-8 section-y lg:grid-cols-[1fr_1.6fr]">
        <div>
          <p className="text-sm font-semibold uppercase tracking-wider text-brand-dark">Hỏi – Đáp</p>
          <h2 className="mt-2 section-title">Phụ huynh thường hỏi</h2>
          <p className="mt-3 text-muted">Nếu cần tư vấn lộ trình cá nhân hóa theo lớp và mục tiêu của con, đội ngũ học thuật của trường sẵn sàng hỗ trợ.</p>
        </div>
        <div className="divide-y divide-line rounded-2xl border border-line">
          {FAQ.map(([q, a], i) => (
            <details key={q} className="group p-5" open={i === 0}>
              <summary className="flex cursor-pointer list-none items-start justify-between gap-4 font-semibold text-navy [&::-webkit-details-marker]:hidden">
                <span><span className="mr-2 text-xs text-muted">0{i + 1}</span>{q}</span>
                <span className="text-brand group-open:rotate-45 transition">+</span>
              </summary>
              <p className="mt-3 leading-relaxed text-muted sm:text-sm">{a}</p>
            </details>
          ))}
        </div>
      </section>

      {/* Liên hệ */}
      <section className="bg-navy text-white">
        <div className="container-x section-y text-center">
          <p className="inline-block rounded-full border border-white/20 px-3 py-1 text-xs uppercase tracking-wider text-white/70">Năm học 2026–2027 · Tuyển sinh hệ Nâng cao</p>
          <h2 className="mt-4 text-3xl font-bold leading-tight sm:text-5xl sm:leading-tight">Để mỗi năm học là một <span className="text-brand-light">bước tiến.</span></h2>
          <p className="mx-auto mt-4 max-w-xl text-white/80">Tìm hiểu lộ trình phù hợp với lớp học và mục tiêu của con. Đội ngũ học thuật của trường sẽ tư vấn chi tiết về đầu vào, thời lượng và mục tiêu đầu ra.</p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Link href="/tuyen-sinh#dang-ky" className="btn btn-primary">Đăng ký tư vấn miễn phí</Link>
            {c.phone && <a href={telHref(c.phone)} className="btn btn-outline">Gọi ngay: {c.phone}</a>}
            {c.phone && <a href={`https://zalo.me/${c.phone.replace(/\D/g, "")}`} target="_blank" rel="noreferrer" className="btn btn-outline">Nhắn Zalo</a>}
          </div>
          <p className="mt-6 text-sm text-white/70">
            {c.address} · <a href={map} target="_blank" rel="noreferrer" className="underline hover:text-white">Mở trong Google Maps</a>
          </p>
        </div>
      </section>
    </>
  );
}

function LevelCard({ dark, n, title, sub, tag, steps }: { dark: boolean; n: string; title: string; sub: string; tag: string; steps: [string, string][] }) {
  return (
    <div className={`rounded-2xl p-6 ${dark ? "bg-navy text-white" : "border border-line bg-brand-soft"}`}>
      <div className="flex items-start justify-between">
        <div>
          <p className={`text-xs ${dark ? "text-white/80" : "text-muted"}`}>{n}</p>
          <p className="text-2xl font-bold">{title}</p>
          <p className={`text-xs uppercase tracking-wider ${dark ? "text-white/80" : "text-muted"}`}>{sub}</p>
        </div>
        <span className={`rounded-full px-3 py-1 text-xs font-semibold uppercase ${dark ? "bg-white/10" : "bg-white text-navy"}`}>{tag}</span>
      </div>
      <div className="mt-5 grid grid-cols-3 gap-3">
        {steps.map(([a, b]) => (
          <div key={a + b} className={`rounded-xl p-3 text-center ${dark ? "bg-white/10" : "bg-white"}`}>
            <p className="font-bold">{a}</p>
            <p className={`text-xs ${dark ? "text-white/80" : "text-muted"}`}>{b}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

function Check({ title, text }: { title: string; text: string }) {
  return (
    <li className="flex gap-3">
      <span className="mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full bg-brand text-xs font-bold text-white">✓</span>
      <span>
        <span className="block font-semibold text-navy">{title}</span>
        <span className="mt-1 block text-muted sm:text-sm">{text}</span>
      </span>
    </li>
  );
}
