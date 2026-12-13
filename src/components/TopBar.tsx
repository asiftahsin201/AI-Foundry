"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import Icon from "@/components/Icon";
import Initials from "@/components/Initials";

// Small page name on the left, the signed-in person on the right.
const TITLES: [RegExp, string][] = [
  [/^\/dashboard/, "Dashboard"],
  [/^\/my-requests/, "My requests"],
  [/^\/requests\/new/, "New request"],
  [/^\/requests\/\d+\/received/, "Request received"],
  [/^\/requests\/\d+/, "Request details"],
  [/^\/profile/, "My profile"],
  [/^\/notifications/, "Notifications"],
  [/^\/foundry\/queue/, "Review queue"],
  [/^\/foundry\/pipeline/, "Delivery pipeline"],
  [/^\/foundry\/my-work/, "My work"],
  [/^\/foundry\/benefits/, "Benefits"],
  [/^\/foundry\/governance/, "Governance summary"],
  [/^\/foundry\/settings/, "Settings"],
  [/^\/foundry\/hackathon/, "Hackathon entry"],
  [/^\/foundry/, "Foundry dashboard"],
];

export default function TopBar({ name, subtitle, unread }: { name: string; subtitle: string; unread: number }) {
  const path = usePathname();
  const title = TITLES.find(([re]) => re.test(path))?.[1] ?? "AI Foundry";
  return (
    <header className="flex h-16 items-center justify-between gap-4 border-b border-line bg-white px-6">
      <p className="text-lg font-bold text-ink">{title}</p>
      <div className="flex items-center gap-4">
        <Link
          href="/notifications"
          className="relative grid h-11 w-11 place-items-center rounded-lg text-brand hover:bg-lilac focus-visible:outline-3 focus-visible:outline-focus"
        >
          <Icon name="bell" />
          <span className="sr-only">Notifications{unread ? `, ${unread} unread` : ""}</span>
          {unread > 0 && (
            <span aria-hidden="true" className="absolute right-1 top-1 min-w-5 rounded-full bg-primary px-1 text-center text-xs font-bold text-white">
              {unread}
            </span>
          )}
        </Link>
        <Link href="/profile" className="flex items-center gap-3 rounded-lg p-1 hover:bg-canvas focus-visible:outline-3 focus-visible:outline-focus">
          <Initials name={name} />
          <span className="hidden text-left sm:block">
            <span className="block text-sm font-semibold text-ink">{name}</span>
            <span className="block text-xs text-muted">{subtitle}</span>
          </span>
        </Link>
      </div>
    </header>
  );
}
