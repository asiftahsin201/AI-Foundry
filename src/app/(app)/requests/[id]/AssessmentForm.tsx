"use client";

import { useState } from "react";
import { saveAssessment } from "@/app/actions";
import type { Band, Category, Criterion, CriterionKey, Score } from "@/lib/types";
import { priorityBand, weightedTotal } from "@/lib/workflow";

// Scoping and scoring (REQUIREMENTS.md §5). The total and priority band
// update live as scores change; the score supports a person's decision, it
// never makes it.
export default function AssessmentForm({
  requestId, criteria, bands, categories, engineers, score, defaults,
}: {
  requestId: number;
  criteria: Criterion[];
  bands: Band[];
  categories: Category[];
  engineers: { id: string; full_name: string }[];
  score: Score | null;
  defaults: { category: string | null; business_owner: string | null; sensitive: boolean; engineer_id: string | null };
}) {
  const [scores, setScores] = useState<Record<CriterionKey, number>>(() =>
    Object.fromEntries(criteria.map((c) => [c.key, score?.[c.key] ?? 3])) as Record<CriterionKey, number>,
  );
  const { total, max } = weightedTotal(scores, criteria);
  const band = priorityBand(total, bands);

  return (
    <form action={saveAssessment} className="space-y-6">
      <input type="hidden" name="request_id" value={requestId} />
      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <label htmlFor="category" className="label">Category</label>
          <span id="category-hint" className="hint">Set by the Foundry at scoping</span>
          <select id="category" name="category" defaultValue={defaults.category ?? ""} aria-describedby="category-hint" className="input">
            <option value="">Not set yet</option>
            {categories.filter((c) => c.active || c.key === defaults.category).map((c) => (
              <option key={c.key} value={c.key}>{c.label}</option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="engineer_id" className="label">Engineer</label>
          <span id="engineer-hint" className="hint">Who will build it (can be left until accepted)</span>
          <select id="engineer_id" name="engineer_id" defaultValue={defaults.engineer_id ?? ""} aria-describedby="engineer-hint" className="input">
            <option value="">Not allocated</option>
            {engineers.map((e) => (
              <option key={e.id} value={e.id}>{e.full_name}</option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="a-business_owner" className="label">Business owner</label>
          <span id="owner-hint" className="hint">Who will own and test the solution, if known</span>
          <input id="a-business_owner" name="business_owner" defaultValue={defaults.business_owner ?? ""} maxLength={120} aria-describedby="owner-hint" className="input" />
        </div>
        <label className="flex items-start gap-3 self-end rounded-xl bg-canvas p-3">
          <input type="checkbox" name="sensitive" defaultChecked={defaults.sensitive} className="mt-0.5 h-5 w-5 accent-[#3a2163]" />
          <span>
            <span className="font-semibold text-ink">Sensitive or confidential</span>
            <span className="block text-sm text-muted">Only the requester, PM and allocated engineer can open it</span>
          </span>
        </label>
      </div>

      <fieldset>
        <legend className="section-title mb-1">Score against the five criteria</legend>
        <p className="mb-4 text-sm text-muted">1 = least favourable, 5 = most favourable. Weights come from Settings.</p>
        <div className="space-y-4">
          {criteria.map((c) => (
            <div key={c.key} className="grid items-center gap-2 rounded-xl border border-line p-4 sm:grid-cols-[1fr_220px_60px]">
              <div>
                <label htmlFor={`score-${c.key}`} className="font-semibold text-ink">
                  {c.label} <span className="text-sm font-normal text-muted">× {c.weight}</span>
                </label>
                <p id={`score-${c.key}-hint`} className="text-sm text-muted">{c.guidance}</p>
              </div>
              <input
                id={`score-${c.key}`}
                name={c.key}
                type="range"
                min={1}
                max={5}
                step={1}
                value={scores[c.key]}
                onChange={(e) => setScores((s) => ({ ...s, [c.key]: Number(e.target.value) }))}
                aria-describedby={`score-${c.key}-hint`}
                aria-valuetext={`${scores[c.key]} out of 5`}
                className="w-full accent-[#a1285e]"
              />
              <output htmlFor={`score-${c.key}`} className="text-center text-xl font-bold text-ink">{scores[c.key]}</output>
            </div>
          ))}
        </div>
      </fieldset>

      <div className="flex flex-wrap items-center gap-4 rounded-xl bg-lilac p-4" aria-live="polite">
        <p className="text-ink">
          Weighted total <strong className="text-2xl">{total}</strong> / {max}
        </p>
        <p className="text-ink">
          Priority: <strong>{band?.label ?? "—"}</strong>
          <span className="text-sm text-muted">
            {" "}(High ≥ {bands.find((b) => b.key === "high")?.min_score}, Medium ≥ {bands.find((b) => b.key === "medium")?.min_score})
          </span>
        </p>
      </div>

      <div className="space-y-3 rounded-xl border border-line p-4">
        <label className="flex items-start gap-3">
          <input type="checkbox" name="simpler_answer_checked" defaultChecked={score?.simpler_answer_checked ?? false} className="mt-0.5 h-5 w-5 accent-[#3a2163]" />
          <span>
            <span className="font-semibold text-ink">I have checked whether a simpler answer exists</span>
            <span className="block text-sm text-muted">For example an existing tool, a template, a setting or advice. Needed before accepting.</span>
          </span>
        </label>
        <div>
          <label htmlFor="simpler_answer_note" className="label">What did you check?</label>
          <input id="simpler_answer_note" name="simpler_answer_note" defaultValue={score?.simpler_answer_note ?? ""} maxLength={1000} className="input" />
        </div>
      </div>

      <div>
        <label htmlFor="rationale" className="label">Rationale</label>
        <span id="rationale-hint" className="hint">Why these scores? Foundry only: requesters see the decision and reason, not the scores.</span>
        <textarea id="rationale" name="rationale" rows={3} maxLength={2000} defaultValue={score?.rationale ?? ""} aria-describedby="rationale-hint" className="input" />
      </div>

      <button className="btn">{score ? "Update assessment" : "Save assessment"}</button>
    </form>
  );
}
