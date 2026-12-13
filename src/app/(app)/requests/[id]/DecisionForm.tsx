"use client";

import { useState } from "react";
import { recordDecision } from "@/app/actions";
import { DECISIONS, type DecisionKind } from "@/lib/types";

// Decision panel (REQUIREMENTS.md §3 rule 2). Reason required for every
// decision except accept; extra fields appear for defer, duplicate, redirect.
export default function DecisionForm({
  requestId, allowed, originals, teams, warning,
}: {
  requestId: number;
  allowed: DecisionKind[];
  originals: { id: number; reference: string; title: string }[];
  teams: string[];
  warning?: string | null;
}) {
  const [decision, setDecision] = useState<DecisionKind>(allowed[0]);
  const meta = DECISIONS[decision];
  const tomorrow = new Date(Date.now() + 86_400_000).toISOString().slice(0, 10);

  return (
    <form action={recordDecision} className="space-y-5">
      <input type="hidden" name="request_id" value={requestId} />
      <fieldset>
        <legend className="label">Decision</legend>
        <div className="grid gap-2 sm:grid-cols-2">
          {allowed.map((d) => (
            <label key={d} className="flex min-h-11 cursor-pointer items-center gap-3 rounded-lg border border-line px-4 has-[:checked]:border-brand has-[:checked]:bg-lilac">
              <input
                type="radio"
                name="decision"
                value={d}
                checked={decision === d}
                onChange={() => setDecision(d)}
                className="h-5 w-5 accent-[#3a2163]"
              />
              {DECISIONS[d].label}
            </label>
          ))}
        </div>
      </fieldset>

      {decision === "accept" && warning && (
        <p className="rounded-xl bg-tone-yellow-bg p-3 text-sm text-tone-yellow-fg">{warning}</p>
      )}

      {decision === "defer" && (
        <div>
          <label htmlFor="deferred_until" className="label">Look at it again on</label>
          <input id="deferred_until" name="deferred_until" type="date" min={tomorrow} required className="input max-w-xs" />
        </div>
      )}
      {decision === "duplicate" && (
        <div>
          <label htmlFor="duplicate_of" className="label">Original request</label>
          <span id="dup-hint" className="hint">Benefits are only ever counted on the original</span>
          <select id="duplicate_of" name="duplicate_of" required defaultValue="" aria-describedby="dup-hint" className="input">
            <option value="" disabled>Choose the original</option>
            {originals.map((o) => (
              <option key={o.id} value={o.id}>{o.reference} · {o.title}</option>
            ))}
          </select>
        </div>
      )}
      {decision === "redirect" && (
        <div>
          <label htmlFor="redirected_to" className="label">Team it is passed to</label>
          <input id="redirected_to" name="redirected_to" list="redirect-teams" required maxLength={120} className="input" />
          <datalist id="redirect-teams">
            {teams.map((t) => (
              <option key={t} value={t} />
            ))}
          </datalist>
        </div>
      )}

      <div>
        <label htmlFor="reason" className="label">{meta.reasonLabel}</label>
        <span id="reason-hint" className="hint">
          {decision === "accept" ? "Shown to the requester with the decision." : "Required. Write it for the requester, in plain words."}
        </span>
        <textarea
          id="reason"
          name="reason"
          rows={3}
          maxLength={2000}
          required={decision !== "accept"}
          minLength={decision !== "accept" ? 5 : undefined}
          aria-describedby="reason-hint"
          className="input"
        />
      </div>
      <button className="btn">Record decision</button>
    </form>
  );
}
