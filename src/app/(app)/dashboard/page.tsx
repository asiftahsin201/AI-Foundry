import Link from "next/link";
import EmptyState from "@/components/EmptyState";
import Illustration from "@/components/Illustration";
import OverviewTile from "@/components/OverviewTile";
import RequestRow from "@/components/RequestRow";
import { requireRole } from "@/lib/auth";
import { getRepo } from "@/lib/data";
import { fmtDateTime } from "@/lib/format";
import { DELIVERED_STATUSES, IN_PROGRESS_STATUSES } from "@/lib/status";

// Requester dashboard (docs/design/02-dashboard.png) with real counts.
export default async function DashboardPage() {
  const profile = await requireRole();
  const repo = await getRepo();
  const [mine, notes] = await Promise.all([repo.myRequests(), repo.notifications()]);
  const count = (statuses: string[]) => mine.filter((r) => statuses.includes(r.status)).length;
  const firstName = profile.full_name.replace(/\(.*?\)/, "").trim().split(" ")[0] || "there";

  return (
    <div className="space-y-8">
      <section className="flex items-center justify-between gap-6 rounded-3xl bg-lilac px-8 py-7" aria-labelledby="hello-h">
        <div>
          <h1 id="hello-h" className="page-title">Hello, {firstName}.</h1>
          <p className="mt-2 text-body">Here’s what is happening with your improvement ideas.</p>
        </div>
        <Illustration className="hidden h-28 w-32 sm:block" />
      </section>

      <section aria-labelledby="overview-h">
        <h2 id="overview-h" className="section-title mb-3">Overview</h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <OverviewTile value={mine.length} label="My requests" icon="inbox" tone="yellow" href="/my-requests" />
          <OverviewTile value={count(IN_PROGRESS_STATUSES)} label="In progress" icon="clock" tone="purple" href="/my-requests?filter=in_progress" />
          <OverviewTile value={count(["needs_details"])} label="Need my reply" icon="chat" tone="pink" href="/my-requests?filter=needs_reply" />
          <OverviewTile value={count(DELIVERED_STATUSES)} label="Completed" icon="check" tone="lilac" href="/my-requests?filter=completed" />
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-3">
        <section className="card lg:col-span-2" aria-labelledby="recent-h">
          <div className="mb-2 flex items-center justify-between">
            <h2 id="recent-h" className="section-title">My recent requests</h2>
            <Link href="/my-requests" className="link text-sm">View all <span aria-hidden="true">→</span></Link>
          </div>
          {mine.length === 0 ? (
            <EmptyState title="You have not sent any ideas yet">
              Tell the AI Foundry about a task that takes too long. <Link href="/requests/new" className="link">Submit your first idea</Link>.
            </EmptyState>
          ) : (
            <ul>
              {mine.slice(0, 4).map((r) => (
                <RequestRow key={r.id} id={r.id} title={r.title} reference={r.reference} meta={r.business_area} status={r.status} />
              ))}
            </ul>
          )}
        </section>

        <section className="card" aria-labelledby="updates-h">
          <div className="mb-3 flex items-center justify-between">
            <h2 id="updates-h" className="section-title">Latest updates</h2>
            <Link href="/notifications" className="link text-sm">All</Link>
          </div>
          {notes.length === 0 ? (
            <p className="text-muted">No updates yet.</p>
          ) : (
            <ul className="space-y-4">
              {notes.slice(0, 4).map((n) => (
                <li key={n.id} className="text-sm">
                  <p className={n.read_at ? "text-body" : "font-semibold text-ink"}>
                    {!n.read_at && <span className="sr-only">New: </span>}
                    {n.message}
                  </p>
                  <p className="text-muted">{fmtDateTime(n.created_at)}</p>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
