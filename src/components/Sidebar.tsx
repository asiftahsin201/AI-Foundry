"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import Icon, { type IconName } from "@/components/Icon";

export type NavItem = { href: string; label: string; icon: IconName; badge?: number };

// Left sidebar: purple LSBU band, workspace name, main button and links.
export default function Sidebar({
  workspace, items, newRequest, signOut,
}: { workspace: string; items: NavItem[]; newRequest: boolean; signOut: React.ReactNode }) {
  const path = usePathname();
  const active = (href: string) =>
    path === href || (href !== "/foundry" && href !== "/dashboard" && path.startsWith(`${href}/`));

  return (
    <aside className="flex w-full flex-col border-b border-line bg-white md:sticky md:top-0 md:h-screen md:w-64 md:shrink-0 md:border-b-0 md:border-r">
      <div className="flex h-16 items-center gap-2 bg-brand px-5 text-white">
        <span className="text-2xl font-extrabold tracking-tight">LSBU</span>
        <span className="text-xs leading-tight opacity-90">London South<br />Bank University</span>
      </div>
      <div className="px-5 pb-3 pt-5">
        <p className="text-xl font-bold text-ink">AI Foundry</p>
        <p className="text-sm text-muted">{workspace}</p>
      </div>
      {newRequest && (
        <div className="px-4 pb-3">
          <Link href="/requests/new" className="btn w-full">
            <Icon name="plus" className="h-4 w-4" /> New request
          </Link>
        </div>
      )}
      <nav aria-label="Main" className="flex-1 px-3">
        <ul className="flex flex-wrap gap-1 md:block md:space-y-1">
          {items.map((i) => (
            <li key={i.href}>
              <Link
                href={i.href}
                aria-current={active(i.href) ? "page" : undefined}
                className={`flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-medium focus-visible:outline-3 focus-visible:outline-offset-1 focus-visible:outline-focus ${
                  active(i.href) ? "bg-lilac font-semibold text-brand" : "text-body hover:bg-canvas"
                }`}
              >
                <Icon name={i.icon} />
                <span className="flex-1">{i.label}</span>
                {!!i.badge && (
                  <span className="rounded-full bg-primary px-2 py-0.5 text-xs font-bold text-white">
                    {i.badge}
                    <span className="sr-only"> unread</span>
                  </span>
                )}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
      <div className="mx-4 border-t border-line py-3">{signOut}</div>
    </aside>
  );
}
