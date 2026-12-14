// Safety rules for the help assistant. These run on the server before
// anything is sent to the AI, so personal data never leaves the platform.
// They are pure functions so the unit tests can check them (tests/assistant.test.ts).

export type ChatMessage = { role: "user" | "assistant"; content: string };

export const MAX_MESSAGE_LENGTH = 1500;
export const MAX_MESSAGES = 12; // history kept per conversation (6 questions and answers)

// Patterns that look like personal data. Deliberately cautious: a false alarm
// only asks the person to rephrase, a miss would send personal data away.
const PATTERNS: { name: string; re: RegExp }[] = [
  { name: "an email address", re: /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i },
  { name: "a phone number", re: /(\+44\s?7\d{3}|\b07\d{3})\s?\d{3}\s?\d{3}\b|\b0\d{2,4}\s?\d{3,4}\s?\d{3,4}\b/ },
  { name: "a student or staff number", re: /\b\d{7,10}\b/ },
  { name: "a National Insurance number", re: /\b[A-Z]{2}\s?\d{2}\s?\d{2}\s?\d{2}\s?[A-D]\b/i },
  { name: "a postcode", re: /\b[A-Z]{1,2}\d[A-Z\d]?\s?\d[A-Z]{2}\b/i },
  { name: "a bank card or account number", re: /\b(?:\d[ -]?){12,19}\b/ },
];

// Returns what was found (for the message to the user), or null if it looks clean.
export function findPersonalData(text: string): string | null {
  for (const p of PATTERNS) if (p.re.test(text)) return p.name;
  return null;
}

export const personalDataMessage = (what: string) =>
  `Your message seems to contain ${what}. To protect people's data, it was not sent. Please describe the task in general terms, without names, numbers or case details.`;

// Checks the conversation sent by the browser. Returns a clean copy or an error.
export function validateConversation(input: unknown): { messages: ChatMessage[] } | { error: string } {
  if (!Array.isArray(input) || input.length === 0) return { error: "Type a question first." };
  const messages: ChatMessage[] = [];
  for (const m of input.slice(-MAX_MESSAGES)) {
    if (!m || typeof m !== "object") return { error: "Something went wrong. Please try again." };
    const { role, content } = m as Record<string, unknown>;
    if ((role !== "user" && role !== "assistant") || typeof content !== "string") {
      return { error: "Something went wrong. Please try again." };
    }
    const text = content.trim();
    if (!text) continue;
    if (text.length > MAX_MESSAGE_LENGTH) return { error: `Please keep each message under ${MAX_MESSAGE_LENGTH} characters.` };
    messages.push({ role, content: text });
  }
  // The conversation must start with the user and end with a new question.
  while (messages.length && messages[0].role !== "user") messages.shift();
  if (!messages.length || messages[messages.length - 1].role !== "user") return { error: "Type a question first." };
  return { messages };
}

// A simple limit per person so the free AI quota isn't used up by one user.
// Kept in memory: it resets when the server restarts, which is fine for a prototype.
const WINDOW_MS = 10 * 60 * 1000;
export const MAX_REQUESTS_PER_WINDOW = 20;
const hits = new Map<string, number[]>();

export function allowRequest(userId: string, now = Date.now()): boolean {
  const recent = (hits.get(userId) ?? []).filter((t) => now - t < WINDOW_MS);
  if (recent.length >= MAX_REQUESTS_PER_WINDOW) {
    hits.set(userId, recent);
    return false;
  }
  recent.push(now);
  hits.set(userId, recent);
  return true;
}
