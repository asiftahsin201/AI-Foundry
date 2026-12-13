import Link from "next/link";
import Icon, { type IconName } from "@/components/Icon";

const STYLES = {
  yellow: { box: "bg-[#fde68a]", fg: "text-[#3d2c00]", icon: "bg-white/70" },
  purple: { box: "bg-brand", fg: "text-white", icon: "bg-white/15" },
  pink: { box: "bg-[#f9c9df]", fg: "text-[#4b1030]", icon: "bg-white/70" },
  lilac: { box: "bg-lilac-strong", fg: "text-ink", icon: "bg-white/70" },
  white: { box: "bg-white border border-line", fg: "text-ink", icon: "bg-lilac" },
} as const;

// One coloured count tile ("3 My requests"), linking to the filtered list.
export default function OverviewTile({
  value, label, icon, tone, href, note,
}: { value: React.ReactNode; label: string; icon: IconName; tone: keyof typeof STYLES; href?: string; note?: string }) {
  const s = STYLES[tone];
  const body = (
    <>
      <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ${s.icon}`}>
        <Icon name={icon} />
      </span>
      <span>
        <span className="block text-2xl font-bold leading-tight">{value}</span>
        <span className="block text-sm font-medium">{label}</span>
        {note && <span className="block text-xs opacity-90">{note}</span>}
      </span>
    </>
  );
  const cls = `flex min-h-20 items-center gap-3 rounded-2xl p-4 ${s.box} ${s.fg}`;
  return href ? (
    <Link href={href} className={`${cls} hover:opacity-90 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-focus`}>
      {body}
    </Link>
  ) : (
    <div className={cls}>{body}</div>
  );
}
