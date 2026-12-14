"use client";

import { useRef, useState } from "react";
import Icon from "@/components/Icon";
import { COACH_FIELDS } from "@/lib/assistant/coach";

// Idea coach on the New request form. It reads what has been typed so far,
// asks the server for suggestions and shows them. It never changes the form
// and never submits anything: the person stays in control.
export default function IdeaCoach() {
  const [reply, setReply] = useState("");
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const btnRef = useRef<HTMLButtonElement>(null);

  async function check() {
    const form = btnRef.current?.form;
    if (!form) return;
    const data = new FormData(form);
    const draft = Object.fromEntries(COACH_FIELDS.map((k) => [k, String(data.get(k) ?? "")]));
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/assistant", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: "coach", draft }),
      });
      const body = await res.json();
      if (!res.ok || body.error) {
        setError(body.error ?? "Something went wrong. Please try again.");
      } else {
        setReply(body.reply);
        setNote(body.source === "ai" ? "Suggestions from AI (Google Gemini). They can be wrong." : body.source === "guide" ? "Suggestions from the built-in checklist." : "");
      }
    } catch {
      setError("The idea coach could not be reached. You can still submit your request.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section aria-labelledby="coach-title" className="rounded-xl border border-lilac-strong bg-lilac p-4">
      <h3 id="coach-title" className="font-semibold text-ink">Not sure it’s clear? Ask the idea coach</h3>
      <p className="mt-1 text-sm text-muted">
        It reads your answers so far and suggests what to add. It doesn’t change or send anything.
      </p>
      <button ref={btnRef} type="button" className="btn-secondary mt-3" onClick={check} disabled={busy}>
        <Icon name="bulb" className="h-4 w-4" /> {busy ? "Checking…" : "Check my request"}
      </button>
      <div aria-live="polite">
        {reply && (
          <div className="mt-3 rounded-lg bg-white p-4 text-ink">
            <p className="whitespace-pre-wrap">{reply}</p>
            {note && <p className="mt-2 text-xs text-muted">{note}</p>}
          </div>
        )}
      </div>
      {error && (
        <p role="alert" className="field-error mt-2">
          <span aria-hidden="true">! </span>
          {error}
        </p>
      )}
    </section>
  );
}
