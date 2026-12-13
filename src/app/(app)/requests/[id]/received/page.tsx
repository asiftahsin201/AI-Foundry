import Link from "next/link";
import { notFound } from "next/navigation";
import Icon from "@/components/Icon";
import StatusBadge from "@/components/StatusBadge";
import { getSettings, requireRole } from "@/lib/auth";
import { getRepo } from "@/lib/data";

// "Request received" (docs/design/04-received.png). View request opens THIS request.
export default async function ReceivedPage({ params }: { params: Promise<{ id: string }> }) {
  await requireRole();
  const id = Number((await params).id);
  if (!Number.isInteger(id)) notFound();
  const detail = await (await getRepo()).getRequest(id);
  if (!detail) notFound();
  const r = detail.request;
  const { waiting_threshold_days } = await getSettings();

  return (
    <div className="max-w-3xl">
      <h1 className="page-title">Request received</h1>
      <p className="page-lead">Your idea is now in the AI Foundry review queue.</p>
      <section className="card mt-6 p-8" aria-labelledby="req-h">
        <span className="grid h-12 w-12 place-items-center rounded-2xl bg-tone-green-bg text-tone-green-fg">
          <Icon name="check" />
        </span>
        <h2 id="req-h" className="mt-4 text-2xl font-bold text-ink">{r.title}</h2>
        <p className="mt-1 text-muted">
          Your reference is <strong className="text-ink">{r.reference}</strong> · {r.requester_name}
        </p>
        <div className="mt-3"><StatusBadge status={r.status} /></div>

        <h3 className="mt-6 font-semibold text-ink">What happens next</h3>
        <ol className="mt-2 list-decimal space-y-1 pl-5 text-body">
          <li>The Digital Project Manager reads your idea, usually within {waiting_threshold_days} days.</li>
          <li>If something is unclear, they ask you a question here. You reply under the same reference.</li>
          <li>They score it against the AI Foundry’s five criteria and record a decision with a reason.</li>
          <li>You can follow every step under My requests. We have also sent you a notification.</li>
        </ol>

        <div className="mt-8 flex flex-wrap gap-3">
          <Link href={`/requests/${r.id}`} className="btn">View request</Link>
          <Link href="/dashboard" className="btn-secondary">Dashboard</Link>
        </div>
      </section>
    </div>
  );
}
