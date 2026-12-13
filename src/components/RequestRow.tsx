import Link from "next/link";
import Icon from "@/components/Icon";
import StatusBadge from "@/components/StatusBadge";
import type { Status } from "@/lib/status";
import { STATUS_TONE } from "@/lib/status";

const ICON_BG = {
  grey: "bg-tone-grey-bg text-tone-grey-fg",
  pink: "bg-tone-pink-bg text-tone-pink-fg",
  lilac: "bg-tone-lilac-bg text-tone-lilac-fg",
  purple: "bg-tone-lilac-bg text-tone-lilac-fg",
  yellow: "bg-tone-yellow-bg text-tone-yellow-fg",
  green: "bg-tone-green-bg text-tone-green-fg",
  red: "bg-tone-red-bg text-tone-red-fg",
  blue: "bg-tone-blue-bg text-tone-blue-fg",
};
const ICON_FOR: Partial<Record<Status, Parameters<typeof Icon>[0]["name"]>> = {
  needs_details: "chat", live: "check", measuring: "chart", closed: "check", declined: "alert",
  in_progress: "tool", business_testing: "tool", backlog: "list", advice_given: "bulb",
};

// One request in a list: icon, title, reference · team, status, chevron.
export default function RequestRow({
  id, title, reference, meta, status, extra,
}: { id: number; title: string; reference: string; meta?: string; status: Status; extra?: React.ReactNode }) {
  return (
    <li className="border-b border-line last:border-b-0">
      <Link
        href={`/requests/${id}`}
        className="flex items-center gap-4 rounded-lg px-2 py-3.5 hover:bg-canvas focus-visible:outline-3 focus-visible:outline-offset-1 focus-visible:outline-focus"
      >
        <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ${ICON_BG[STATUS_TONE[status]]}`}>
          <Icon name={ICON_FOR[status] ?? "inbox"} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block font-semibold text-ink">{title}</span>
          <span className="block text-sm text-muted">
            {reference}
            {meta ? ` · ${meta}` : ""}
          </span>
          {extra}
        </span>
        <StatusBadge status={status} />
        <Icon name="arrow" className="h-4 w-4 shrink-0 text-muted" />
      </Link>
    </li>
  );
}
