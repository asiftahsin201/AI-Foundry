"use client";

import { useEffect, useRef, useState } from "react";
import Icon from "@/components/Icon";

type Message = { role: "user" | "assistant"; content: string; note?: string };

// The chat box. Accessibility: the conversation is a live log read out to
// screen readers, the text box has a visible label and hint, errors use
// role="alert", and everything works by keyboard (Enter sends, Shift+Enter
// adds a new line).
export default function AssistantChat({ suggestions, aiOn }: { suggestions: string[]; aiOn: boolean }) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const endRef = useRef<HTMLDivElement>(null);
  const boxRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "nearest" });
  }, [messages, busy]);

  async function send(question: string) {
    const q = question.trim();
    if (!q || busy) return;
    setError("");
    setBusy(true);
    const history = [...messages, { role: "user" as const, content: q }];
    setMessages(history);
    setText("");
    try {
      const res = await fetch("/api/assistant", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        // Only questions and answers are sent back, never notes or blocked messages.
        body: JSON.stringify({ mode: "help", messages: history.filter((m) => !m.note).map(({ role, content }) => ({ role, content })) }),
      });
      const data = await res.json();
      if (!res.ok || data.error) {
        setError(data.error ?? "Something went wrong. Please try again.");
        setMessages(messages);
        setText(q);
      } else if (data.source === "blocked") {
        // Keep the warning on screen but drop the blocked question from the history.
        setMessages([...messages, { role: "assistant", content: data.reply, note: "Not sent" }]);
        setText(q);
      } else {
        setMessages([...history, { role: "assistant", content: data.reply, note: data.source === "guide" ? "From the help guide" : undefined }]);
      }
    } catch {
      setError("The assistant could not be reached. Check your connection and try again.");
      setMessages(messages);
      setText(q);
    } finally {
      setBusy(false);
      boxRef.current?.focus();
    }
  }

  return (
    <div className="card space-y-5 p-6">
      <p className="rounded-xl bg-lilac p-4 text-sm text-ink">
        <span className="font-semibold">Before you ask:</span> don&apos;t type names, student numbers or advice case details.
        {aiOn
          ? " Answers come from AI (Google Gemini) and can be wrong, so check anything important with the AI Foundry team."
          : " The AI is switched off in this copy, so answers come from the built-in help guide."}
      </p>

      <div role="log" aria-live="polite" aria-label="Conversation with the help assistant" className="space-y-3">
        {messages.length === 0 && (
          <div>
            <p className="font-semibold text-ink">Try one of these:</p>
            <ul className="mt-2 flex flex-wrap gap-2">
              {suggestions.map((s) => (
                <li key={s}>
                  <button type="button" className="chip" onClick={() => send(s)} disabled={busy}>
                    {s}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}
        {messages.map((m, i) => (
          <div key={i} className={m.role === "user" ? "ml-auto max-w-[85%] rounded-2xl bg-brand px-4 py-3 text-white" : "max-w-[90%] rounded-2xl border border-line bg-canvas px-4 py-3 text-ink"}>
            <p className="sr-only">{m.role === "user" ? "You said:" : "Assistant:"}</p>
            <p className="whitespace-pre-wrap">{m.content}</p>
            {m.note && <p className="mt-1 text-xs text-muted">{m.note}</p>}
          </div>
        ))}
        {busy && <p className="text-sm text-muted">The assistant is thinking…</p>}
        <div ref={endRef} />
      </div>

      {error && (
        <p role="alert" className="field-error">
          <span aria-hidden="true">! </span>
          {error}
        </p>
      )}

      <form
        onSubmit={(e) => {
          e.preventDefault();
          send(text);
        }}
        className="space-y-2"
      >
        <label htmlFor="question" className="label">Your question</label>
        <span id="question-hint" className="hint">Press Enter to send, or Shift and Enter for a new line.</span>
        <textarea
          id="question"
          ref={boxRef}
          aria-describedby="question-hint"
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              send(text);
            }
          }}
          rows={2}
          maxLength={1500}
          className="input"
        />
        <div className="flex flex-wrap gap-3">
          <button className="btn" disabled={busy || !text.trim()}>
            <Icon name="chat" className="h-4 w-4" /> {busy ? "Sending…" : "Ask"}
          </button>
          {messages.length > 0 && (
            <button type="button" className="btn-secondary" onClick={() => { setMessages([]); setError(""); }} disabled={busy}>
              Start again
            </button>
          )}
        </div>
      </form>
    </div>
  );
}
