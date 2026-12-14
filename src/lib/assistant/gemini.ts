// Calls Google's Gemini API from the server (never from the browser, so the key
// stays secret). Uses plain fetch, so no extra library is needed.
// Set GEMINI_API_KEY and GEMINI_MODEL in .env.local (and in Vercel) to turn it on.
// Without them, or if a call fails, the assistant uses its fixed answers.
import type { ChatMessage } from "./safety";

export const aiConfigured = () => Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_MODEL);

export type AiResult = { ok: true; text: string } | { ok: false; reason: string };

type GeminiResponse = {
  candidates?: { content?: { parts?: { text?: string }[] }; finishReason?: string }[];
  promptFeedback?: { blockReason?: string };
};

export async function askGemini(system: string, messages: ChatMessage[]): Promise<AiResult> {
  const key = process.env.GEMINI_API_KEY;
  const model = process.env.GEMINI_MODEL;
  if (!key || !model) return { ok: false, reason: "not configured" };

  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": key },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: system }] },
        // Gemini calls the assistant's turns "model".
        contents: messages.map((m) => ({ role: m.role === "assistant" ? "model" : "user", parts: [{ text: m.content }] })),
        generationConfig: { maxOutputTokens: 800 },
      }),
      signal: AbortSignal.timeout(20_000),
      cache: "no-store",
    });
    if (!res.ok) return { ok: false, reason: `HTTP ${res.status}` }; // e.g. 429 when the free quota is used up
    const data = (await res.json()) as GeminiResponse;
    if (data.promptFeedback?.blockReason) return { ok: false, reason: "blocked" };
    const text = (data.candidates?.[0]?.content?.parts ?? []).map((p) => p.text ?? "").join("").trim();
    return text ? { ok: true, text } : { ok: false, reason: "empty reply" };
  } catch {
    return { ok: false, reason: "network or timeout" };
  }
}
