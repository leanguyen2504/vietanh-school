import Link from "next/link";
import { getStudent } from "@/lib/student";
import { Card, EmptyState, PageHeader } from "@/components/ui";

const DAYS: Record<number, string> = { 2: "Thứ Hai", 3: "Thứ Ba", 4: "Thứ Tư", 5: "Thứ Năm", 6: "Thứ Sáu", 7: "Thứ Bảy" };

export default async function StudentHome() {
  const { me } = await getStudent();
  const days = [...new Set(me.timetable.map((t) => t.day))].sort((a, b) => a - b);
  return (
    <>
      <PageHeader title={`Chào ${me.full_name}`} description={me.class_name ? `Lớp ${me.class_name}${me.room ? `, phòng ${me.room}` : ""}. Năm học ${me.year}` : "Em chưa được xếp lớp trong năm học này."} />
      <div className="space-y-4">
        <Card title="Thời khóa biểu">
          {!days.length ? <EmptyState title="Chưa có thời khóa biểu" description="Em hỏi giáo viên chủ nhiệm nhé." /> : (
            <div className="grid gap-x-6 gap-y-5 sm:grid-cols-2">
              {days.map((d) => (
                <section key={d}>
                  <h3 className="mb-1 font-semibold text-brand-dark">{DAYS[d]}</h3>
                  <ol className="divide-y divide-line text-sm">
                    {me.timetable.filter((t) => t.day === d).map((t, i) => (
                      <li key={i} className="flex gap-3 py-1.5">
                        <span className="w-28 shrink-0 text-muted">{t.start && t.end ? `${t.start}–${t.end}` : `${t.session === "sang" ? "Sáng" : "Chiều"}, tiết ${t.period}`}</span>
                        <span className="font-medium">{t.subject}{t.detail && <span className="block font-normal text-muted">{t.detail}</span>}</span>
                      </li>
                    ))}
                  </ol>
                </section>
              ))}
            </div>
          )}
        </Card>
        <Card title="Thầy cô của em">
          {!me.teachers.length ? <p className="text-sm text-muted">Chưa có giáo viên được phân công.</p> : (
            <ul className="divide-y divide-line">
              {me.teachers.map((t) => (
                <li key={t.staff_id} className="flex items-center justify-between gap-3 py-2 text-sm">
                  <span><span className="block font-medium">{t.name}</span><span className="text-muted">{[t.homeroom && "Chủ nhiệm", t.subjects].filter(Boolean).join(", ")}</span></span>
                  <Link href={`/hoc-sinh/tin-nhan?gv=${t.staff_id}`} className="link inline-flex min-h-11 items-center">Nhắn tin</Link>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </>
  );
}
