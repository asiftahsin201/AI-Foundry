import Link from "next/link";
import { signUp } from "@/app/actions";
import Notice from "@/components/Notice";
import { SU_TEAMS } from "@/lib/types";

// "Create a staff account": a new account is always a requester.
// Foundry roles are only given by an administrator.
export default async function SignUpPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;

  return (
    <div className="mx-auto max-w-xl">
      <section className="card p-8" aria-labelledby="signup-h">
        <h1 id="signup-h" className="text-3xl font-bold text-ink">Create a staff account</h1>
        <p className="mb-6 mt-2 text-muted">
          For Students’ Union staff. This is a prototype: use a made-up name and a test email such as jo@aifoundry.test.
        </p>
        <Notice error={error} />
        <form action={signUp} className="space-y-5">
          <div>
            <label htmlFor="full_name" className="label">Full name</label>
            <input id="full_name" name="full_name" autoComplete="name" required minLength={2} maxLength={80} className="input" />
          </div>
          <div className="grid gap-5 sm:grid-cols-2">
            <div>
              <label htmlFor="employee_id" className="label">Employee ID</label>
              <span id="emp-hint" className="hint">For example EMP-1234</span>
              <input id="employee_id" name="employee_id" required pattern="[A-Za-z0-9\-]{3,20}" aria-describedby="emp-hint" className="input" />
            </div>
            <div>
              <label htmlFor="su_team" className="label">Students’ Union team</label>
              <span id="team-hint" className="hint">Your ideas default to this team</span>
              <select id="su_team" name="su_team" required defaultValue="" aria-describedby="team-hint" className="input">
                <option value="" disabled>Choose your team</option>
                {SU_TEAMS.map((t) => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <label htmlFor="email" className="label">Work email</label>
            <input id="email" name="email" type="email" autoComplete="email" required className="input" />
          </div>
          <div className="grid gap-5 sm:grid-cols-2">
            <div>
              <label htmlFor="password" className="label">Password</label>
              <span id="pw-hint" className="hint">At least 8 characters</span>
              <input id="password" name="password" type="password" autoComplete="new-password" required minLength={8} aria-describedby="pw-hint" className="input" />
            </div>
            <div>
              <label htmlFor="confirm_password" className="label">Confirm password</label>
              <span className="hint" aria-hidden="true">&nbsp;</span>
              <input id="confirm_password" name="confirm_password" type="password" autoComplete="new-password" required minLength={8} className="input" />
            </div>
          </div>
          <button className="btn w-full">Create account</button>
        </form>
        <p className="mt-6 text-center text-body">
          Already have an account? <Link href="/login" className="link">Log in</Link>
        </p>
      </section>
    </div>
  );
}
