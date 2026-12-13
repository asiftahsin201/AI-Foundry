import Link from "next/link";
import { demoSignIn, signIn } from "@/app/actions";
import Illustration from "@/components/Illustration";
import Notice from "@/components/Notice";
import { DEMO_USERS } from "@/lib/seed-data";
import { ROLE_LABELS } from "@/lib/types";

// Sign-in (docs/design/01-login.png). In real use staff would sign in with
// their University Microsoft account; the prototype uses email + password.
export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; ok?: string }>;
}) {
  const { error, ok } = await searchParams;
  const showDemo = process.env.NEXT_PUBLIC_SHOW_DEMO_ACCOUNTS === "true";
  const demo = DEMO_USERS;

  return (
    <div className="grid gap-6 md:grid-cols-2">
      <section className="flex flex-col justify-between rounded-3xl bg-lilac p-8" aria-labelledby="welcome-h">
        <div>
          <p className="text-3xl font-bold text-ink">AI Foundry</p>
          <Illustration className="my-6 h-32 w-36" />
        </div>
        <div>
          <h1 id="welcome-h" className="text-3xl font-bold leading-tight text-ink">
            Staff ideas, from request to result.
          </h1>
          <p className="mt-3 text-body">
            For Students’ Union staff: tell the AI Foundry about a task that takes too long, then follow what happens to
            it and why.
          </p>
        </div>
      </section>

      <section className="card p-8" aria-labelledby="login-h">
        <h2 id="login-h" className="text-3xl font-bold text-ink">Staff login</h2>
        <p className="mb-6 mt-2 text-muted">Use your work email and password. This prototype holds test data only.</p>
        <Notice error={error} ok={ok} />
        <form action={signIn} className="space-y-5">
          <div>
            <label htmlFor="email" className="label">Work email</label>
            <input id="email" name="email" type="email" autoComplete="email" required placeholder="name@aifoundry.test" className="input" />
          </div>
          <div>
            <label htmlFor="password" className="label">Password</label>
            <input id="password" name="password" type="password" autoComplete="current-password" required className="input" />
          </div>
          <button className="btn w-full">Log in</button>
        </form>
        <Link href="/signup" className="btn-secondary mt-3 w-full">Create a staff account</Link>

        {showDemo && (
          <div className="mt-8 border-t border-line pt-6">
            <h3 className="font-semibold text-ink">Try a demo account</h3>
            <p className="mb-3 text-sm text-muted">One click signs you in as a fictional person with that role.</p>
            <div className="grid gap-2 sm:grid-cols-2">
              {demo.map((u) => (
                <form key={u.email} action={demoSignIn}>
                  <input type="hidden" name="email" value={u.email} />
                  <button className="btn-secondary w-full flex-col !items-start !gap-0 py-2 text-left">
                    <span>{ROLE_LABELS[u.role]}</span>
                    <span className="text-xs font-normal text-muted">{u.email}</span>
                  </button>
                </form>
              ))}
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
