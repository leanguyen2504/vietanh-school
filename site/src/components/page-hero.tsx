export function PageHero({ title, subtitle }: { title: string; subtitle?: string }) {
  return (
    <section className="bg-gradient-to-br from-navy to-[#2c5282] text-white">
      <div className="container-x py-10 sm:py-14">
        <h1 className="text-3xl font-bold leading-tight sm:text-4xl sm:leading-tight">{title}</h1>
        {subtitle && <p className="mt-2 max-w-2xl text-white/90">{subtitle}</p>}
      </div>
    </section>
  );
}

export function Pending({ what }: { what: string }) {
  return <p className="rounded-xl border border-dashed border-line bg-page p-5 text-sm text-muted">Nội dung {what} đang được nhà trường cập nhật.</p>;
}
