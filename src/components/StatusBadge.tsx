import Badge from "@/components/Badge";
import { getSettings } from "@/lib/auth";
import { STATUS_TONE, type Status } from "@/lib/status";

// Status in plain words (label from Settings) plus colour. Never colour alone.
export default async function StatusBadge({ status }: { status: Status }) {
  const { stages } = await getSettings();
  return <Badge tone={STATUS_TONE[status]}>{stages[status].label}</Badge>;
}
