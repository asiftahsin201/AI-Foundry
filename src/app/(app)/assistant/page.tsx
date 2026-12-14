import PageHeader from "@/components/PageHeader";
import { requireRole } from "@/lib/auth";
import { topicsFor } from "@/lib/assistant/guide";
import { aiConfigured } from "@/lib/assistant/gemini";
import AssistantChat from "./AssistantChat";

// "Ask for help": the help assistant, open to every role.
// It only knows how the platform works; it cannot see or change any request.
export default async function AssistantPage() {
  const profile = await requireRole();
  const suggestions = topicsFor(profile.role).map((t) => t.question).slice(0, 6);

  return (
    <div className="max-w-3xl">
      <PageHeader
        title="Ask for help"
        lead="Ask how to use the AI Foundry platform: submitting an idea, tracking it, replying, statuses and decisions."
      />
      <AssistantChat suggestions={suggestions} aiOn={aiConfigured()} />
    </div>
  );
}
