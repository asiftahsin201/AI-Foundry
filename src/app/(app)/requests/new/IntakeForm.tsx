"use client";

import Link from "next/link";
import { useActionState, useEffect, useRef, useState } from "react";
import { submitIntake, type IntakeState } from "@/app/actions";
import Field, { describedBy } from "@/components/Field";
import IdeaCoach from "./IdeaCoach";
import { FREQUENCIES, SU_TEAMS, YES_NO_UNSURE } from "@/lib/types";
import type { IntakeValues } from "@/lib/workflow";

const EMPTY: IntakeValues = {
  title: "", description: "", business_area: "", frequency: "", people_count: "", time_amount: "",
  time_unit: "minutes", tools_used: "", personal_data: "", financial_data: "", business_owner: "",
  urgency: "", attachment_name: "", sensitive: "",
};

const ORDER: (keyof IntakeValues)[] = [
  "title", "description", "business_area", "frequency", "people_count", "time_amount", "tools_used",
  "personal_data", "financial_data", "business_owner", "urgency",
];

type Similar = { id: number; reference: string; title: string; status: string };

export default function IntakeForm({ defaultTeam, statusLabels }: { defaultTeam: string; statusLabels: Record<string, string> }) {
  const [state, action, pending] = useActionState<IntakeState, FormData>(submitIntake, {
    errors: {},
    values: { ...EMPTY, business_area: defaultTeam },
  });
  const v = state.values;
  const e = state.errors;
  const summaryRef = useRef<HTMLDivElement>(null);
  const [title, setTitle] = useState(v.title);
  const [similar, setSimilar] = useState<Similar[]>([]);
  const [fileName, setFileName] = useState(v.attachment_name);

  // Move focus to the error summary when the server returns errors.
  useEffect(() => {
    if (state.message) summaryRef.current?.focus();
  }, [state]);

  // Duplicate hint: ask the server for similar titles as the title is typed.
  useEffect(() => {
    if (title.trim().length < 4) {
      setSimilar([]);
      return;
    }
    const ctrl = new AbortController();
    const t = setTimeout(() => {
      fetch(`/api/similar?q=${encodeURIComponent(title)}`, { signal: ctrl.signal })
        .then((r) => (r.ok ? r.json() : []))
        .then(setSimilar)
        .catch(() => {});
    }, 350);
    return () => {
      clearTimeout(t);
      ctrl.abort();
    };
  }, [title]);

  const errorKeys = ORDER.filter((k) => e[k]);
  const ctl = (id: keyof IntakeValues, hint?: boolean) => ({
    id,
    name: id,
    "aria-invalid": e[id] ? true : undefined,
    "aria-describedby": describedBy(id, hint ? "y" : undefined, e[id]),
  });

  return (
    <form action={action} className="card space-y-6 p-8" noValidate>
      {state.message && (
        <div ref={summaryRef} tabIndex={-1} role="alert" className="rounded-xl border border-[#f1b5b1] bg-tone-red-bg p-4 text-tone-red-fg">
          <p className="font-semibold">{state.message}</p>
          {errorKeys.length > 0 && (
            <ul className="mt-2 list-disc pl-5">
              {errorKeys.map((k) => (
                <li key={k}>
                  <a href={`#${k}`} className="underline">{e[k]}</a>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      <h2 className="section-title">Your idea</h2>

      <Field id="title" label="Request title" hint="A short name, for example: Reminders for Advice Service appointments" error={e.title}>
        <input
          {...ctl("title", true)}
          defaultValue={v.title}
          onChange={(ev) => setTitle(ev.target.value)}
          maxLength={120}
          autoComplete="off"
          className="input"
        />
      </Field>

      <div aria-live="polite">
        {similar.length > 0 && (
          <div className="rounded-xl border border-lilac-strong bg-lilac p-4">
            <p className="font-semibold text-ink">Similar requests already exist. Is yours one of these?</p>
            <ul className="mt-2 space-y-1 text-sm">
              {similar.map((s) => (
                <li key={s.id}>
                  <span className="font-semibold">{s.reference}</span> · {s.title} ·{" "}
                  <span className="text-muted">{statusLabels[s.status] ?? s.status}</span>
                </li>
              ))}
            </ul>
            <p className="mt-2 text-sm text-muted">If it is the same, you don’t need to send it again. If it is different, carry on.</p>
          </div>
        )}
      </div>

      <Field
        id="description"
        label="What happens today?"
        hint="Describe the task and what goes wrong, in plain words, and who has the problem. You don’t need to suggest a solution. At least 20 characters."
        error={e.description}
      >
        <textarea {...ctl("description", true)} defaultValue={v.description} rows={5} maxLength={2000} className="input" />
      </Field>

      <div className="grid gap-6 sm:grid-cols-2">
        <Field id="business_area" label="Students’ Union team" error={e.business_area}>
          <select {...ctl("business_area")} defaultValue={v.business_area} className="input">
            <option value="" disabled>Choose a team</option>
            {SU_TEAMS.map((t) => (
              <option key={t} value={t}>{t}</option>
            ))}
          </select>
        </Field>
        <Field id="frequency" label="How often does the task happen?" error={e.frequency}>
          <select {...ctl("frequency")} defaultValue={v.frequency} className="input">
            <option value="" disabled>Choose how often</option>
            {Object.entries(FREQUENCIES).map(([k, f]) => (
              <option key={k} value={k}>{f.label}</option>
            ))}
          </select>
        </Field>
        <Field id="people_count" label="How many people do it?" hint="Roughly, including you" error={e.people_count}>
          <input {...ctl("people_count", true)} defaultValue={v.people_count} type="number" inputMode="numeric" min={1} max={10000} step={1} className="input" />
        </Field>
        <Field id="time_amount" label="Roughly how long does it take each time?" hint="Per person, each time" error={e.time_amount}>
          <div className="flex gap-2">
            <input {...ctl("time_amount", true)} defaultValue={v.time_amount} type="number" inputMode="decimal" min={0} step="any" className="input" />
            <select name="time_unit" aria-label="Unit of time" defaultValue={v.time_unit || "minutes"} className="input w-36">
              <option value="minutes">minutes</option>
              <option value="hours">hours</option>
            </select>
          </div>
        </Field>
      </div>

      <Field id="tools_used" label="Tools or spreadsheets used now" optional hint="For example: shared inbox, Excel tracker, paper form" error={e.tools_used}>
        <textarea {...ctl("tools_used", true)} defaultValue={v.tools_used} rows={2} maxLength={1000} className="input" />
      </Field>

      <h2 className="section-title pt-2">Data</h2>
      {(["personal_data", "financial_data"] as const).map((key) => (
        <fieldset key={key} aria-describedby={describedBy(key, "y", e[key])}>
          <legend className="label">
            {key === "personal_data" ? "Does it involve personal data about staff or students?" : "Does it involve financial data?"}
          </legend>
          <span id={`${key}-hint`} className="hint">
            {key === "personal_data"
              ? "For example names, contact details, advice cases or membership records. Choose Not sure if you don’t know."
              : "For example payments, budgets, claims or bank details. Choose Not sure if you don’t know."}
          </span>
          <div className="flex flex-wrap gap-3">
            {Object.entries(YES_NO_UNSURE).map(([val, label], i) => (
              <label key={val} className="flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border border-line px-4 has-[:checked]:border-brand has-[:checked]:bg-lilac">
                <input
                  type="radio"
                  name={key}
                  value={val}
                  id={i === 0 ? key : undefined}
                  defaultChecked={v[key] === val}
                  className="h-5 w-5 accent-[#3a2163]"
                />
                {label}
              </label>
            ))}
          </div>
          {e[key] && <span id={`${key}-error`} className="field-error"><span aria-hidden="true">! </span>{e[key]}</span>}
        </fieldset>
      ))}
      <label className="flex items-start gap-3 rounded-xl bg-canvas p-4">
        <input type="checkbox" name="sensitive" defaultChecked={v.sensitive === "on"} className="mt-0.5 h-5 w-5 accent-[#3a2163]" />
        <span>
          <span className="font-semibold text-ink">Keep this request confidential</span>
          <span className="block text-sm text-muted">
            Only you, the Digital Project Manager and the engineer assigned to it will be able to open it.
          </span>
        </span>
      </label>

      <h2 className="section-title pt-2">Anything else</h2>
      <div className="grid gap-6 sm:grid-cols-2">
        <Field id="business_owner" label="Who would own and test a solution?" optional hint="Can be added later" error={e.business_owner}>
          <input {...ctl("business_owner", true)} defaultValue={v.business_owner} maxLength={120} className="input" />
        </Field>
        <Field id="urgency" label="Deadline or reason for urgency" optional hint="For example: before Welcome Week" error={e.urgency}>
          <input {...ctl("urgency", true)} defaultValue={v.urgency} maxLength={500} className="input" />
        </Field>
      </div>
      <Field id="attachment" label="Attachment" optional hint="Prototype: only the file name is kept, linked to your reference. Never attach real data.">
        <input
          id="attachment"
          type="file"
          aria-describedby="attachment-hint"
          onChange={(ev) => setFileName(ev.target.files?.[0]?.name ?? "")}
          className="block w-full text-sm file:mr-4 file:min-h-11 file:cursor-pointer file:rounded-lg file:border-0 file:bg-lilac file:px-4 file:font-semibold file:text-brand"
        />
        <input type="hidden" name="attachment_name" value={fileName} />
      </Field>

      <IdeaCoach />

      <p className="rounded-xl bg-tone-yellow-bg p-4 text-sm text-tone-yellow-fg">
        <strong>Prototype:</strong> use made-up examples only. Never enter real student names, advice cases, membership
        details or any other personal information.
      </p>

      <div className="flex flex-wrap gap-3">
        <button className="btn" disabled={pending}>{pending ? "Sending…" : "Submit request"}</button>
        <Link href="/dashboard" className="btn-secondary">Cancel</Link>
      </div>
    </form>
  );
}
