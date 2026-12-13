import Link from "next/link";
import { markAllRead } from "@/app/actions";
import EmptyState from "@/components/EmptyState";
import PageHeader from "@/components/PageHeader";
import Badge from "@/components/Badge";
import { requireRole } from "@/lib/auth";
import { getRepo } from "@/lib/data";
import { fmtDateTime } from "@/lib/format";
import type { NotificationEntry } from "@/lib/types";

const KIND: Record<NotificationEntry["kind"], { label: string; tone: Parameters<typeof Badge>[0]["tone"] }> = {
  received: { label: "Received", tone: "grey" },
  decision: { label: "Decision", tone: "lilac" },
  needs_details: { label: "Reply needed", tone: "pink" },
  delivered: { label: "Delivered", tone: "green" },
  reminder: { label: "Reminder", tone: "yellow" },
  reply: { label: "Reply received", tone: "blue" },
  update: { label: "Update", tone: "grey" },
};

// In-app notifications (rule 8). Emails are not sent in the prototype.
export default async function NotificationsPage() {
  await requireRole();
  const repo = await getRepo();
  const items = await repo.notifications();
  const unread = items.filter((n) => !n.read_at).length;

  return (
    <div className="max-w-4xl">
      <PageHeader title="Notifications" lead={`${unread} unread. You are told when your idea is received, when a decision is made, when we need more detail and when it is delivered.`}>
        {unread > 0 && (
          <form action={markAllRead}>
            <button className="btn-secondary">Mark all as read</button>
          </form>
        )}
      </PageHeader>
      <section className="card" aria-label="Notifications">
        {items.length === 0 ? (
          <EmptyState icon="bell" title="No notifications yet" />
        ) : (
          <ul className="divide-y divide-line">
            {items.map((n) => (
              <li key={n.id} className={`flex flex-wrap items-start gap-3 py-4 ${n.read_at ? "" : "bg-lilac/40 -mx-3 rounded-lg px-3"}`}>
                <Badge tone={KIND[n.kind].tone}>{KIND[n.kind].label}</Badge>
                <div className="min-w-0 flex-1">
                  <p className={n.read_at ? "text-body" : "font-semibold text-ink"}>
                    {!n.read_at && <span className="sr-only">Unread: </span>}
                    {n.message}
                  </p>
                  <p className="text-sm text-muted">
                    {fmtDateTime(n.created_at)}
                    {n.request_id && (
                      <> · <Link href={`/requests/${n.request_id}`} className="link">Open request</Link></>
                    )}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
      <p className="mt-4 text-sm text-muted">
        Prototype: notifications are in-app only. Emails would be sent by the University’s mail service in real use.
      </p>
    </div>
  );
}
