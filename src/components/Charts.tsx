// Plain CSS bar charts styled with the theme tokens (no chart library).
// Every bar also shows its value as text, so nothing relies on colour, and
// the same numbers are available as a table or CSV elsewhere.

export function CountBars({ rows, label }: { rows: { key: string; label: string; value: number; note?: string }[]; label: string }) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  return (
    <ul aria-label={label} className="space-y-2.5">
      {rows.map((r) => (
        <li key={r.key} className="grid grid-cols-[minmax(110px,170px)_1fr_auto] items-center gap-3 text-sm">
          <span className="text-body">{r.label}</span>
          <span className="h-3 rounded-full bg-lilac" aria-hidden="true">
            <span className="block h-full rounded-full bg-brand" style={{ width: `${(r.value / max) * 100}%` }} />
          </span>
          <span className="min-w-8 text-right font-semibold text-ink">
            {r.value}
            {r.note && <span className="ml-1 font-normal text-muted">{r.note}</span>}
          </span>
        </li>
      ))}
    </ul>
  );
}

export function PairBars({
  rows, format, label,
}: {
  rows: { key: string; label: string; estimated: number; actual: number }[];
  format: (n: number) => string;
  label: string;
}) {
  const max = Math.max(1, ...rows.flatMap((r) => [r.estimated, r.actual]));
  return (
    <div>
      <p className="mb-3 flex flex-wrap gap-4 text-sm text-muted" aria-hidden="true">
        <span className="flex items-center gap-1.5"><span className="h-3 w-5 rounded bg-lilac-strong" /> Estimated</span>
        <span className="flex items-center gap-1.5"><span className="h-3 w-5 rounded bg-brand" /> Actual</span>
      </p>
      <ul aria-label={label} className="space-y-4">
        {rows.map((r) => (
          <li key={r.key}>
            <p className="mb-1 flex flex-wrap justify-between gap-2 text-sm">
              <span className="font-semibold text-ink">{r.label}</span>
              <span className="text-body">
                Estimated {format(r.estimated)} · Actual {format(r.actual)}
              </span>
            </p>
            <div className="space-y-1" aria-hidden="true">
              <div className="h-2.5 rounded-full bg-canvas">
                <div className="h-full rounded-full bg-lilac-strong" style={{ width: `${(r.estimated / max) * 100}%` }} />
              </div>
              <div className="h-2.5 rounded-full bg-canvas">
                <div className="h-full rounded-full bg-brand" style={{ width: `${(r.actual / max) * 100}%` }} />
              </div>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
