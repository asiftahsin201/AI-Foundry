import { createHackathon } from "@/app/actions";
import Notice from "@/components/Notice";
import PageHeader from "@/components/PageHeader";
import { requireRole } from "@/lib/auth";
import { SU_TEAMS } from "@/lib/types";

const ROWS = 6;

// Hackathon mode (REQUIREMENTS.md §4): the PM enters several opportunities
// at once. They are tagged source = hackathon and join the same queue.
export default async function HackathonPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  await requireRole(["project_manager"]);
  const { error } = await searchParams;

  return (
    <div>
      <PageHeader title="Hackathon entry" lead="Add the opportunities from a hackathon in one go. Each gets its own AF reference and is assessed like any other idea." />
      <Notice error={error} />
      <form action={createHackathon} className="card space-y-6">
        <div className="max-w-md">
          <label htmlFor="hackathon_name" className="label">Hackathon</label>
          <span id="hack-hint" className="hint">For example: SU Hack Day, February</span>
          <input id="hackathon_name" name="hackathon_name" required minLength={3} maxLength={120} aria-describedby="hack-hint" className="input" />
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <caption className="mb-2 text-left text-muted">Fill in as many rows as you need. Empty rows are ignored.</caption>
            <thead>
              <tr className="table-head">
                <th scope="col" className="w-10 py-2 pr-2">#</th>
                <th scope="col" className="py-2 pr-2">Title</th>
                <th scope="col" className="py-2 pr-2">What happens today?</th>
                <th scope="col" className="py-2">SU team (business area)</th>
              </tr>
            </thead>
            <tbody>
              {Array.from({ length: ROWS }, (_, i) => (
                <tr key={i} className="align-top">
                  <th scope="row" className="py-2 pr-2 text-muted">{i + 1}</th>
                  <td className="py-2 pr-2">
                    <input name={`title_${i}`} aria-label={`Row ${i + 1} title`} maxLength={120} className="input min-w-48" />
                  </td>
                  <td className="py-2 pr-2">
                    <textarea name={`description_${i}`} aria-label={`Row ${i + 1} what happens today`} rows={2} maxLength={2000} className="input min-w-64" />
                  </td>
                  <td className="py-2">
                    <select name={`business_area_${i}`} aria-label={`Row ${i + 1} Students’ Union team`} defaultValue="" className="input min-w-48">
                      <option value="">Choose</option>
                      {SU_TEAMS.map((t) => (
                        <option key={t} value={t}>{t}</option>
                      ))}
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="text-sm text-muted">
          Personal and financial data are recorded as “Not sure” until scoping, so the DPIA check applies by default.
        </p>
        <button className="btn">Add to the review queue</button>
      </form>
    </div>
  );
}
