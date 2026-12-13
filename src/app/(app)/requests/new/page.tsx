import PageHeader from "@/components/PageHeader";
import { getSettings, requireRole } from "@/lib/auth";
import IntakeForm from "./IntakeForm";

// The Digital Front Door (REQUIREMENTS.md §4; docs/design/03-submit.png).
export default async function NewRequestPage() {
  const profile = await requireRole();
  const { stages } = await getSettings();
  const labels = Object.fromEntries(Object.entries(stages).map(([k, v]) => [k, v.label]));

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader
        title="Submit a request"
        lead="Tell us about a task in your team that takes too long or goes wrong. Describe the problem: the AI Foundry will work out the solution with you."
      />
      <IntakeForm defaultTeam={profile.su_team ?? ""} statusLabels={labels} />
    </div>
  );
}
