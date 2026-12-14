// The help assistant's knowledge: a short guide to how the platform works.
// It is used two ways:
//  1. as the background text sent to the AI (Gemini) with each question, and
//  2. as fixed answers when no AI key is set or the AI call fails.
// It holds no request data, so nothing here can leak another person's idea.
import { DEFAULT_STAGES, STATUSES } from "@/lib/status";
import type { Role } from "@/lib/types";

export type GuideTopic = {
  id: string;
  question: string;      // shown as a suggested question
  keywords: string[];    // words that pick this topic for a fixed answer
  answer: string;        // plain-English answer, UK English
  roles: Role[] | "all"; // who sees this topic
};

const FOUNDRY: Role[] = ["project_manager", "engineer"];

export const GUIDE: GuideTopic[] = [
  {
    id: "submit",
    question: "How do I submit an idea?",
    keywords: ["submit", "new request", "idea", "send", "raise", "start", "form"],
    answer:
      "Press New request in the menu. Describe the problem, not the solution: what happens today, how often, how many people do it and how long it takes. Say whether personal or financial data is involved (choose \"Not sure\" if you don't know). When you submit, you get an AF reference straight away.",
    roles: ["requester"],
  },
  {
    id: "track",
    question: "How can I see what happened to my request?",
    keywords: ["track", "progress", "happened", "status", "my requests", "where", "update"],
    answer:
      "Open My requests and choose the request. You'll see its status in plain words, what was decided, who decided and why, and a dated timeline of every step. You also get a notification each time the status changes.",
    roles: ["requester"],
  },
  {
    id: "reply",
    question: "How do I reply when the Foundry asks a question?",
    keywords: ["reply", "question", "needs your reply", "more detail", "answer", "respond"],
    answer:
      "If a request says \"Needs your reply\", open it and read the Foundry's question. Type your answer in the reply box and send it. The request goes back to the queue under the same AF reference, so you don't need to submit it again.",
    roles: ["requester"],
  },
  {
    id: "statuses",
    question: "What do the statuses mean?",
    keywords: ["status", "statuses", "mean", "on hold", "accepted", "being", "live", "complete", "measuring"],
    answer:
      "Every request shows one status. " +
      STATUSES.map((s) => `${DEFAULT_STAGES[s].label}: ${DEFAULT_STAGES[s].help}`).join(" "),
    roles: "all",
  },
  {
    id: "duplicate",
    question: "What if someone has already asked for the same thing?",
    keywords: ["duplicate", "same", "already", "similar"],
    answer:
      "While you type a title, the form shows similar requests that already exist. If yours is the same, you don't need to send it again. If the Foundry finds a duplicate later, it is marked \"Already requested\" and linked to the original, and its benefits are not counted twice.",
    roles: "all",
  },
  {
    id: "personal-data",
    question: "What should I do about personal data?",
    keywords: ["personal", "data", "gdpr", "dpia", "privacy", "sensitive", "confidential", "financial"],
    answer:
      "Never type real names, student numbers or advice case details into the platform: describe the task in general terms. Tell the form whether the task involves personal or financial data. If it does, or nobody is sure, the Foundry must complete a data protection impact assessment (DPIA) before any building starts. You can also mark a request as sensitive so only you, the Project Manager and the assigned engineer can open it.",
    roles: "all",
  },
  {
    id: "decision",
    question: "How does the Foundry decide?",
    keywords: ["decide", "decision", "declined", "why", "reason", "accept", "rejected"],
    answer:
      "The Digital Project Manager looks at each request, checks whether a simpler answer exists (such as an existing tool or advice), and records a decision: accept, ask for more detail, decline, put on hold, mark as a duplicate, pass to another team, or solve with advice. Every decision except accept comes with a reason you can read on the request.",
    roles: "all",
  },
  {
    id: "scoring",
    question: "How does scoring work?",
    keywords: ["score", "scoring", "criteria", "weight", "priority", "band", "35"],
    answer:
      "Each request is scored 1 to 5 on five criteria: strategic alignment (×1), benefit potential (×2), complexity (×1, 5 = simplest), resource requirements (×1, 5 = least) and speed to value (×2). The maximum is 35. High priority is 28 or more, Medium 18 or more, otherwise Low. Weights and bands can be changed in Settings. The score supports the decision but never makes it, and requesters never see scores.",
    roles: [...FOUNDRY, "panel"],
  },
  {
    id: "gates",
    question: "Why can't a request move to the next stage?",
    keywords: ["move", "blocked", "gate", "can't", "cannot", "stage", "live", "built", "refused", "business owner"],
    answer:
      "Two checks protect staff and students. A request that may involve personal or financial data cannot start being built until the DPIA is recorded. And nothing can go live until a named business owner has confirmed they have tested it. The page tells you which check is missing; My work also shows what blocks each item.",
    roles: FOUNDRY,
  },
  {
    id: "benefits",
    question: "How are benefits recorded?",
    keywords: ["benefit", "benefits", "hours", "saved", "money", "estimate", "actual", "csv"],
    answer:
      "Benefits are recorded on each request with a category, as estimated (when assessed) or actual (measured after go-live), in hours a year, pounds a year or as text. Estimated and actual are never added together, duplicates count for nothing, and text benefits are listed but not summed. The Benefits page totals them by category and by Students' Union team and can download a CSV.",
    roles: [...FOUNDRY, "panel"],
  },
  {
    id: "governance",
    question: "What does the governance summary show?",
    keywords: ["governance", "panel", "summary", "report", "overview"],
    answer:
      "The governance summary is a read-only page: totals at each stage, estimated and actual benefits, the top priorities and anything waiting too long. Confidential requests are counted but their details are hidden.",
    roles: [...FOUNDRY, "panel"],
  },
  {
    id: "hackathon",
    question: "How do I add ideas from a hackathon?",
    keywords: ["hackathon", "event", "several", "bulk", "many ideas"],
    answer:
      "The Project Manager opens Hackathon entry, adds several ideas from one event at once, and each gets its own AF reference and joins the review queue like any other request.",
    roles: ["project_manager"],
  },
];

export const topicsFor = (role: Role) => GUIDE.filter((t) => t.roles === "all" || t.roles.includes(role));

const words = (s: string) => s.toLowerCase().replace(/[^a-z0-9£ ]/g, " ").split(/\s+/).filter(Boolean);

// Fixed answer: the topic whose keywords best match the question.
export function guideAnswer(question: string, role: Role): string {
  const q = ` ${words(question).join(" ")} `;
  // A question naming one status ("What does On hold mean?") gets just that status.
  const named = STATUSES.filter((s) => q.includes(` ${words(DEFAULT_STAGES[s].label).join(" ")} `));
  if (named.length === 1) {
    const s = DEFAULT_STAGES[named[0]];
    return `"${s.label}" means: ${s.help}`;
  }
  let best: { topic: GuideTopic; score: number } | null = null;
  for (const topic of topicsFor(role)) {
    const score = topic.keywords.reduce((n, k) => n + (q.includes(` ${k} `) || q.includes(` ${k}`) ? k.split(" ").length : 0), 0);
    if (score > 0 && (!best || score > best.score)) best = { topic, score };
  }
  if (best) return best.topic.answer;
  return "I can help with using the AI Foundry platform: submitting an idea, tracking it, replying to questions, statuses, decisions and personal data. Try one of the suggested questions, or contact the AI Foundry team.";
}

// Background text sent to the AI: only the topics this role can see.
export function guideText(role: Role): string {
  return topicsFor(role).map((t) => `Q: ${t.question}\nA: ${t.answer}`).join("\n\n");
}
