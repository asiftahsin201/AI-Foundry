import Link from "next/link";
import { updateProfile } from "@/app/actions";
import Initials from "@/components/Initials";
import Notice from "@/components/Notice";
import PageHeader from "@/components/PageHeader";
import StatusBadge from "@/components/StatusBadge";
import { requireRole } from "@/lib/auth";
import { getRepo } from "@/lib/data";
import { DELIVERED_STATUSES } from "@/lib/status";
import { ROLE_LABELS, SU_TEAMS } from "@/lib/types";

// My profile (docs/design/07-profile.png): details and personal progress.
export default async function ProfilePage({ searchParams }: { searchParams: Promise<{ error?: string; ok?: string }> }) {
  const profile = await requireRole();
  const { error, ok } = await searchParams;
  const mine = await (await getRepo()).myRequests();
  const done = mine.filter((r) => DELIVERED_STATUSES.includes(r.status)).length;
  const pct = mine.length ? Math.round((done / mine.length) * 100) : 0;

  return (
    <div>
      <PageHeader title="My profile" lead="Your details and the progress of your requests." />
      <Notice error={error} ok={ok} />
      <div className="grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
        <section className="card" aria-labelledby="me-h">
          <Initials name={profile.full_name} size="lg" />
          <h2 id="me-h" className="mt-4 text-2xl font-bold text-ink">{profile.full_name}</h2>
          <dl className="mt-4 space-y-3">
            <div><dt className="text-sm text-muted">Role</dt><dd className="font-semibold text-ink">{ROLE_LABELS[profile.role]}</dd></div>
            <div><dt className="text-sm text-muted">Employee ID</dt><dd className="font-semibold text-ink">{profile.employee_id ?? "—"}</dd></div>
            <div><dt className="text-sm text-muted">Students’ Union team</dt><dd className="font-semibold text-ink">{profile.su_team ?? "—"}</dd></div>
            {profile.email && <div><dt className="text-sm text-muted">Work email</dt><dd className="font-semibold text-ink">{profile.email}</dd></div>}
          </dl>

          <details className="mt-6 border-t border-line pt-4">
            <summary className="cursor-pointer font-semibold text-brand">Edit my details</summary>
            <form action={updateProfile} className="mt-4 space-y-4">
              <div>
                <label htmlFor="full_name" className="label">Full name</label>
                <input id="full_name" name="full_name" defaultValue={profile.full_name} required minLength={2} maxLength={80} className="input" />
              </div>
              <div>
                <label htmlFor="employee_id" className="label">Employee ID</label>
                <input id="employee_id" name="employee_id" defaultValue={profile.employee_id ?? ""} maxLength={20} className="input" />
              </div>
              <div>
                <label htmlFor="su_team" className="label">Students’ Union team</label>
                <select id="su_team" name="su_team" defaultValue={profile.su_team ?? ""} className="input">
                  <option value="">Not set</option>
                  {SU_TEAMS.map((t) => (
                    <option key={t} value={t}>{t}</option>
                  ))}
                </select>
              </div>
              <button className="btn">Save</button>
            </form>
          </details>
        </section>

        <section className="card" aria-labelledby="progress-h">
          <h2 id="progress-h" className="section-title">My progress</h2>
          <p className="mt-3 text-xl font-bold text-ink">{done} of {mine.length} requests completed</p>
          <div
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={pct}
            aria-label="Requests completed"
            className="mt-3 h-3 overflow-hidden rounded-full bg-lilac"
          >
            <div className="h-full rounded-full bg-brand" style={{ width: `${pct}%` }} />
          </div>
          <h3 className="mt-6 font-semibold text-ink">Recent requests</h3>
          {mine.length === 0 ? (
            <p className="mt-2 text-muted">None yet. <Link href="/requests/new" className="link">Submit an idea</Link></p>
          ) : (
            <ul className="mt-2 divide-y divide-line">
              {mine.slice(0, 4).map((r) => (
                <li key={r.id} className="flex items-center justify-between gap-3 py-3">
                  <span>
                    <Link href={`/requests/${r.id}`} className="font-semibold text-ink hover:underline">{r.title}</Link>
                    <span className="block text-sm text-muted">{r.reference}</span>
                  </span>
                  <StatusBadge status={r.status} />
                </li>
              ))}
            </ul>
          )}
          <Link href="/my-requests" className="btn-secondary mt-4">View all requests</Link>
        </section>
      </div>
    </div>
  );
}
