import { saveSettings } from "@/app/actions";
import Notice from "@/components/Notice";
import PageHeader from "@/components/PageHeader";
import { getSettings, requireRole } from "@/lib/auth";
import { STATUSES } from "@/lib/status";

// Settings (REQUIREMENTS.md §3 rule 7, §5): only the project manager.
// RLS on the settings tables enforces the same rule in the database.
export default async function SettingsPage({ searchParams }: { searchParams: Promise<{ error?: string; ok?: string }> }) {
  await requireRole(["project_manager"]);
  const { error, ok } = await searchParams;
  const s = await getSettings();
  const max = s.criteria.reduce((a, c) => a + c.weight * 5, 0);
  const band = (k: string) => s.bands.find((b) => b.key === k)?.min_score ?? 0;

  return (
    <div>
      <PageHeader title="Settings" lead="Team decisions the client asked us to keep configurable. Changes apply straight away." />
      <Notice error={error} ok={ok} />
      <form action={saveSettings} className="space-y-6">
        <section className="card" aria-labelledby="crit-h">
          <h2 id="crit-h" className="section-title">Triage criteria and weights</h2>
          <p className="mb-4 mt-1 text-sm text-muted">Each criterion is scored 1–5 and multiplied by its weight. Current maximum: {max}.</p>
          <div className="space-y-4">
            {s.criteria.map((c) => (
              <fieldset key={c.key} className="grid gap-3 rounded-xl border border-line p-4 md:grid-cols-[1fr_2fr_100px]">
                <legend className="sr-only">{c.label}</legend>
                <div>
                  <label htmlFor={`label_${c.key}`} className="label">Name</label>
                  <input id={`label_${c.key}`} name={`label_${c.key}`} defaultValue={c.label} maxLength={60} className="input" />
                </div>
                <div>
                  <label htmlFor={`guidance_${c.key}`} className="label">Guidance shown to the scorer</label>
                  <input id={`guidance_${c.key}`} name={`guidance_${c.key}`} defaultValue={c.guidance} maxLength={300} className="input" />
                </div>
                <div>
                  <label htmlFor={`weight_${c.key}`} className="label">Weight</label>
                  <input id={`weight_${c.key}`} name={`weight_${c.key}`} type="number" min={0} max={5} step={1} defaultValue={c.weight} className="input" />
                </div>
              </fieldset>
            ))}
          </div>
        </section>

        <section className="card" aria-labelledby="bands-h">
          <h2 id="bands-h" className="section-title">Priority bands</h2>
          <p className="mb-4 mt-1 text-sm text-muted">A weighted total at or above the threshold gets that band. Anything lower is Low.</p>
          <div className="grid max-w-lg gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="band_high" className="label">High from</label>
              <input id="band_high" name="band_high" type="number" min={1} defaultValue={band("high")} className="input" />
            </div>
            <div>
              <label htmlFor="band_medium" className="label">Medium from</label>
              <input id="band_medium" name="band_medium" type="number" min={1} defaultValue={band("medium")} className="input" />
            </div>
          </div>
        </section>

        <section className="card" aria-labelledby="rules-h">
          <h2 id="rules-h" className="section-title">Waiting and benefits</h2>
          <div className="mt-4 grid max-w-lg gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="waiting_threshold_days" className="label">Flag as waiting after (days)</label>
              <span id="wait-hint" className="hint">Also used for reminders</span>
              <input id="waiting_threshold_days" name="waiting_threshold_days" type="number" min={1} max={90} defaultValue={s.waiting_threshold_days} aria-describedby="wait-hint" className="input" />
            </div>
            <div>
              <label htmlFor="gbp_per_hour" className="label">£ per staff hour (assumption)</label>
              <span id="rate-hint" className="hint">Used only to show hours as £</span>
              <input id="gbp_per_hour" name="gbp_per_hour" type="number" min={1} step="0.01" defaultValue={s.gbp_per_hour} aria-describedby="rate-hint" className="input" />
            </div>
          </div>
        </section>

        <section className="card" aria-labelledby="cats-h">
          <h2 id="cats-h" className="section-title">Benefit categories</h2>
          <p className="mb-4 mt-1 text-sm text-muted">The six PID categories. Switch one off to hide it from new entries; past benefits keep it.</p>
          <ul className="grid gap-3 sm:grid-cols-2">
            {s.categories.map((c) => (
              <li key={c.key} className="flex items-end gap-3 rounded-xl border border-line p-3">
                <div className="flex-1">
                  <label htmlFor={`category_label_${c.key}`} className="label">Label <span className="font-normal text-muted">({c.key})</span></label>
                  <input id={`category_label_${c.key}`} name={`category_label_${c.key}`} defaultValue={c.label} maxLength={40} className="input" />
                </div>
                <label className="flex min-h-11 items-center gap-2">
                  <input type="checkbox" name={`category_active_${c.key}`} defaultChecked={c.active} className="h-5 w-5 accent-[#3a2163]" /> In use
                </label>
              </li>
            ))}
          </ul>
          <div className="mt-4 grid max-w-lg gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="new_category_key" className="label">New category key</label>
              <span id="key-hint" className="hint">Lower-case, e.g. wellbeing</span>
              <input id="new_category_key" name="new_category_key" pattern="[a-z_]{2,30}" aria-describedby="key-hint" className="input" />
            </div>
            <div>
              <label htmlFor="new_category_label" className="label">New category label</label>
              <span className="hint" aria-hidden="true">&nbsp;</span>
              <input id="new_category_label" name="new_category_label" maxLength={40} className="input" />
            </div>
          </div>
        </section>

        <section className="card" aria-labelledby="stages-h">
          <h2 id="stages-h" className="section-title">Stage labels</h2>
          <p className="mb-4 mt-1 text-sm text-muted">The words requesters see for each status, and the “what happens next” text.</p>
          <div className="space-y-3">
            {STATUSES.map((k) => (
              <fieldset key={k} className="grid gap-3 rounded-xl border border-line p-3 md:grid-cols-[1fr_3fr]">
                <legend className="sr-only">Stage {k}</legend>
                <div>
                  <label htmlFor={`stage_label_${k}`} className="label">Label <span className="font-normal text-muted">({k})</span></label>
                  <input id={`stage_label_${k}`} name={`stage_label_${k}`} defaultValue={s.stages[k].label} maxLength={40} className="input" />
                </div>
                <div>
                  <label htmlFor={`stage_help_${k}`} className="label">What happens next</label>
                  <input id={`stage_help_${k}`} name={`stage_help_${k}`} defaultValue={s.stages[k].help} maxLength={300} className="input" />
                </div>
              </fieldset>
            ))}
          </div>
        </section>

        <div className="sticky bottom-4">
          <button className="btn shadow-lg">Save settings</button>
        </div>
      </form>
    </div>
  );
}
