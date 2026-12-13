// Vertical progress line ("Submitted by …", "Added to backlog" …).
export type TimelineItem = { key: string | number; title: string; when?: string; detail?: React.ReactNode; current?: boolean };

export default function Timeline({ items }: { items: TimelineItem[] }) {
  return (
    <ol className="relative ml-1.5 space-y-5 border-l-2 border-lilac-strong pl-6">
      {items.map((i) => (
        <li key={i.key} className="relative">
          <span
            aria-hidden="true"
            className={`absolute -left-[31px] top-1 h-3.5 w-3.5 rounded-full ring-4 ring-white ${i.current ? "bg-primary" : "bg-brand"}`}
          />
          <p className="font-semibold text-ink">
            {i.title}
            {i.current && <span className="sr-only"> (current stage)</span>}
          </p>
          {i.when && <p className="text-sm text-muted">{i.when}</p>}
          {i.detail && <div className="mt-1 text-sm text-body">{i.detail}</div>}
        </li>
      ))}
    </ol>
  );
}
