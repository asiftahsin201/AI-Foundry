import DemoBanner from "@/components/DemoBanner";
import Icon from "@/components/Icon";
import Sidebar, { type NavItem } from "@/components/Sidebar";
import TopBar from "@/components/TopBar";
import { signOut } from "@/app/actions";
import { requireRole } from "@/lib/auth";
import { getRepo } from "@/lib/data";
import { ROLE_LABELS, type Role } from "@/lib/types";

// Navigation per role (REQUIREMENTS.md §2, Phase 2). Hiding a link is only
// convenience: pages check the role again and RLS protects the data.
function navFor(role: Role, unread: number): { workspace: string; items: NavItem[]; newRequest: boolean } {
  const bell: NavItem = { href: "/notifications", label: "Notifications", icon: "bell", badge: unread };
  const help: NavItem = { href: "/assistant", label: "Ask for help", icon: "chat" };
  switch (role) {
    case "requester":
      return {
        workspace: "Staff workspace",
        newRequest: true,
        items: [
          { href: "/dashboard", label: "Dashboard", icon: "grid" },
          { href: "/my-requests", label: "My requests", icon: "inbox" },
          { href: "/profile", label: "My profile", icon: "user" },
          bell,
          help,
        ],
      };
    case "project_manager":
      return {
        workspace: "Foundry workspace",
        newRequest: false,
        items: [
          { href: "/foundry", label: "Foundry dashboard", icon: "grid" },
          { href: "/foundry/queue", label: "Review queue", icon: "inbox" },
          { href: "/foundry/pipeline", label: "Delivery pipeline", icon: "list" },
          { href: "/foundry/benefits", label: "Benefits", icon: "chart" },
          { href: "/foundry/governance", label: "Governance summary", icon: "clipboard" },
          { href: "/foundry/hackathon", label: "Hackathon entry", icon: "users" },
          { href: "/foundry/settings", label: "Settings", icon: "settings" },
          bell,
          help,
        ],
      };
    case "engineer":
      return {
        workspace: "Foundry workspace",
        newRequest: false,
        items: [
          { href: "/foundry", label: "Foundry dashboard", icon: "grid" },
          { href: "/foundry/my-work", label: "My work", icon: "tool" },
          { href: "/foundry/queue", label: "Review queue", icon: "inbox" },
          { href: "/foundry/pipeline", label: "Delivery pipeline", icon: "list" },
          { href: "/foundry/benefits", label: "Benefits", icon: "chart" },
          bell,
          help,
        ],
      };
    case "panel":
      return {
        workspace: "Governance view (read-only)",
        newRequest: false,
        items: [
          { href: "/foundry/governance", label: "Pipeline summary", icon: "clipboard" },
          { href: "/foundry/benefits", label: "Benefits", icon: "chart" },
          help,
        ],
      };
  }
}

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const profile = await requireRole();
  const unread = await (await getRepo()).unreadCount();
  const nav = navFor(profile.role, unread);
  const subtitle = profile.role === "requester" ? profile.employee_id ?? ROLE_LABELS.requester : ROLE_LABELS[profile.role];

  return (
    <div className="min-h-screen md:flex">
      <Sidebar
        workspace={nav.workspace}
        items={nav.items}
        newRequest={nav.newRequest}
        signOut={
          <form action={signOut}>
            <button className="flex min-h-11 w-full items-center gap-3 rounded-xl px-3 text-sm font-medium text-body hover:bg-canvas focus-visible:outline-3 focus-visible:outline-focus">
              <Icon name="logout" /> Log out
            </button>
          </form>
        }
      />
      <div className="min-w-0 flex-1">
        <TopBar name={profile.full_name || "Staff member"} subtitle={subtitle} unread={unread} />
        <DemoBanner />
        <main id="main" className="mx-auto max-w-6xl px-5 py-8 md:px-8">
          {children}
        </main>
        <footer className="mx-auto max-w-6xl px-5 pb-8 text-sm text-muted md:px-8">
          Prototype by Team H07 Beta Build for the LSBU AI Foundry. Test data only: never enter real personal, student or
          advice-case information.
        </footer>
      </div>
    </div>
  );
}
