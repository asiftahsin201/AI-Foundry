import type { Tone } from "@/lib/status";

const TONES: Record<Tone, string> = {
  grey: "bg-tone-grey-bg text-tone-grey-fg",
  pink: "bg-tone-pink-bg text-tone-pink-fg",
  lilac: "bg-tone-lilac-bg text-tone-lilac-fg",
  purple: "bg-tone-purple-bg text-tone-purple-fg",
  yellow: "bg-tone-yellow-bg text-tone-yellow-fg",
  green: "bg-tone-green-bg text-tone-green-fg",
  red: "bg-tone-red-bg text-tone-red-fg",
  blue: "bg-tone-blue-bg text-tone-blue-fg",
};

// A coloured pill that always shows its meaning in words.
export default function Badge({ tone, children, title }: { tone: Tone; children: React.ReactNode; title?: string }) {
  return (
    <span title={title} className={`inline-flex items-center whitespace-nowrap rounded-full px-3 py-1 text-xs font-semibold ${TONES[tone]}`}>
      {children}
    </span>
  );
}
