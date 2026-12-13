import Link from "next/link";
import EmptyState from "@/components/EmptyState";
import Notice from "@/components/Notice";
import PageHeader from "@/components/PageHeader";
import RequestRow from "@/components/RequestRow";
import { requireRole } from "@/lib/auth";
import { getRepo } from "@/lib/data";
import { fmtDate, fmtDays } from "@/lib/format";
import { REQUESTER_FILTERS, type RequesterFilter } from "@/lib/status";
import { daysSince } from "@/lib/workflow";

// My requests (docs/design/06-myrequests.png) with working filters.
export default async function MyRequestsPage({
  searchParams,
}: {
  searchParams: Promise<{ filter?: string; ok?: string }>;
}) {
  await requireRole();
  const { filter: raw, ok } = await searchParams;
  const filter: RequesterFilter = raw && raw in REQUESTER_FILTERS ? (raw as RequesterFilter) : "all";
  const mine = await (await getRepo()).myRequests();
  const shown = mine.filter((r) => REQUESTER_FILTERS[filter].statuses.includes(r.status));

  return (
    <div>
      <PageHeader title="My requests" lead="Open a request to see its latest status, what was decided and why." />
      <Notice ok={ok} />
      <section className="card" aria-label="Your requests">
        <nav aria-label="Filter requests" className="mb-4">
          <ul className="flex flex-wrap gap-2">
            {(Object.keys(REQUESTER_FILTERS) as RequesterFilter[]).map((key) => {
              const n = mine.filter((r) => REQUESTER_FILTERS[key].statuses.includes(r.status)).length;
              return (
                <li key={key}>
                  <Link
                    href={key === "all" ? "/my-requests" : `/my-requests?filter=${key}`}
                    aria-current={filter === key ? "true" : undefined}
                    className={`chip ${filter === key ? "chip-active" : ""}`}
                  >
                    {REQUESTER_FILTERS[key].label} <span className="ml-1.5 opacity-80">({n})</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
        {shown.length === 0 ? (
          <EmptyState title={mine.length ? "Nothing in this view" : "You have not sent any ideas yet"}>
            {mine.length ? (
              <Link href="/my-requests" className="link">Show all requests</Link>
            ) : (
              <Link href="/requests/new" className="link">Submit your first idea</Link>
            )}
          </EmptyState>
        ) : (
          <ul>
            {shown.map((r) => (
              <RequestRow
                key={r.id}
                id={r.id}
                title={r.title}
                reference={r.reference}
                meta={`${r.business_area} · sent ${fmtDate(r.created_at)}`}
                status={r.status}
                extra={
                  r.status === "needs_details" ? (
                    <span className="mt-1 block text-sm font-semibold text-tone-pink-fg">
                      Waiting for your reply for {fmtDays(daysSince(r.status_changed_at))}
                    </span>
                  ) : undefined
                }
              />
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
