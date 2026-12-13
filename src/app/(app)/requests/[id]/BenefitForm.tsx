"use client";

import { useState } from "react";
import { addBenefit } from "@/app/actions";
import { FREQUENCIES, UNIT_LABELS, type BenefitType, type BenefitUnit, type Category, type Frequency } from "@/lib/types";
import { efficiencyHours } from "@/lib/workflow";

// Record an estimated (at assessment) or actual (when measuring) benefit.
// Includes the efficiency helper: (minutes before − minutes after) × times a
// year × people → hours a year.
export default function BenefitForm({
  requestId, categories, defaultType, gbpPerHour, task,
}: {
  requestId: number;
  categories: Category[];
  defaultType: BenefitType;
  gbpPerHour: number;
  task: { frequency: Frequency | null; people: number | null; minutes: number | null };
}) {
  const [unit, setUnit] = useState<BenefitUnit>("hours_per_year");
  const [amount, setAmount] = useState("");
  const [baseline, setBaseline] = useState("");
  const [before, setBefore] = useState(String(task.minutes ?? ""));
  const [after, setAfter] = useState("");
  const [freq, setFreq] = useState<Frequency>(task.frequency ?? "weekly");
  const [people, setPeople] = useState(String(task.people ?? 1));
  const helperHours = efficiencyHours(Number(before) || 0, Number(after) || 0, FREQUENCIES[freq].perYear, Number(people) || 0);
  const today = new Date().toISOString().slice(0, 10);

  function applyHelper() {
    setUnit("hours_per_year");
    setAmount(String(helperHours));
    setBaseline(`(${before} − ${after || 0} min) × ${FREQUENCIES[freq].perYear} times a year (${FREQUENCIES[freq].label.toLowerCase()}) × ${people} people ÷ 60`);
  }

  return (
    <form action={addBenefit} className="space-y-5">
      <input type="hidden" name="request_id" value={requestId} />

      <details className="rounded-xl bg-lilac p-4">
        <summary className="cursor-pointer font-semibold text-ink">Efficiency helper: work out hours saved a year</summary>
        <div className="mt-4 grid gap-4 sm:grid-cols-4">
          <div>
            <label htmlFor="h-before" className="label">Minutes before</label>
            <input id="h-before" type="number" min={0} value={before} onChange={(e) => setBefore(e.target.value)} className="input" />
          </div>
          <div>
            <label htmlFor="h-after" className="label">Minutes after</label>
            <input id="h-after" type="number" min={0} value={after} onChange={(e) => setAfter(e.target.value)} className="input" />
          </div>
          <div>
            <label htmlFor="h-freq" className="label">How often</label>
            <select id="h-freq" value={freq} onChange={(e) => setFreq(e.target.value as Frequency)} className="input">
              {Object.entries(FREQUENCIES).map(([k, f]) => (
                <option key={k} value={k}>{f.label} ({f.perYear}× a year)</option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="h-people" className="label">People</label>
            <input id="h-people" type="number" min={0} value={people} onChange={(e) => setPeople(e.target.value)} className="input" />
          </div>
        </div>
        <p className="mt-3 text-ink" aria-live="polite">
          = <strong>{helperHours.toLocaleString("en-GB")} hours a year</strong>{" "}
          <span className="text-sm text-muted">(about £{Math.round(helperHours * gbpPerHour).toLocaleString("en-GB")} at the assumed £{gbpPerHour}/hour)</span>
        </p>
        <button type="button" onClick={applyHelper} className="btn-secondary mt-3">Use this figure</button>
      </details>

      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <label htmlFor="b-category" className="label">Category</label>
          <select id="b-category" name="category" required defaultValue="" className="input">
            <option value="" disabled>Choose</option>
            {categories.filter((c) => c.active).map((c) => (
              <option key={c.key} value={c.key}>{c.label}</option>
            ))}
          </select>
        </div>
        <fieldset>
          <legend className="label">Type</legend>
          <div className="flex gap-3">
            {(["estimated", "actual"] as const).map((t) => (
              <label key={t} className="flex min-h-11 flex-1 cursor-pointer items-center gap-2 rounded-lg border border-line px-3 has-[:checked]:border-brand has-[:checked]:bg-lilac">
                <input type="radio" name="benefit_type" value={t} defaultChecked={t === defaultType} className="h-5 w-5 accent-[#3a2163]" />
                {t === "estimated" ? "Estimated" : "Actual (measured)"}
              </label>
            ))}
          </div>
        </fieldset>
        <div className="sm:col-span-2">
          <label htmlFor="b-description" className="label">Description</label>
          <input id="b-description" name="description" required minLength={3} maxLength={300} className="input" />
        </div>
        <div>
          <label htmlFor="b-unit" className="label">Unit</label>
          <select id="b-unit" name="unit" value={unit} onChange={(e) => setUnit(e.target.value as BenefitUnit)} className="input">
            {Object.entries(UNIT_LABELS).map(([v, l]) => (
              <option key={v} value={v}>{l}</option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="b-amount" className="label">Amount</label>
          <span id="b-amount-hint" className="hint">
            {unit === "text" ? "Not needed: text-only benefits are listed but never added into totals" : "A number of 0 or more"}
          </span>
          <input
            id="b-amount"
            name="amount"
            type="number"
            min={0}
            step="any"
            value={unit === "text" ? "" : amount}
            onChange={(e) => setAmount(e.target.value)}
            disabled={unit === "text"}
            required={unit !== "text"}
            aria-describedby="b-amount-hint"
            className="input"
          />
        </div>
        <div className="sm:col-span-2">
          <label htmlFor="b-baseline" className="label">Baseline or method</label>
          <span id="b-baseline-hint" className="hint">How was this worked out? For example time logs before and after</span>
          <input id="b-baseline" name="baseline_method" value={baseline} onChange={(e) => setBaseline(e.target.value)} maxLength={500} aria-describedby="b-baseline-hint" className="input" />
        </div>
        <div>
          <label htmlFor="b-date" className="label">Date recorded</label>
          <input id="b-date" name="recorded_at" type="date" defaultValue={today} max={today} required className="input" />
        </div>
      </div>
      <button className="btn">Record benefit</button>
    </form>
  );
}
