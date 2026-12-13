import { getRepo } from "@/lib/data";

// CSV of every benefit the signed-in user may see (RLS applies), for
// governance reports or loading into Excel / Power BI.
const cell = (v: unknown) => {
  const s = v == null ? "" : String(v);
  // Quote every cell; neutralise spreadsheet formulas (CSV injection).
  const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
  return `"${safe.replace(/"/g, '""')}"`;
};

export async function GET() {
  const repo = await getRepo();
  const profile = await repo.currentProfile();
  if (!profile || profile.role === "requester") return new Response("Not allowed", { status: 403 });
  const [rows, settings] = await Promise.all([repo.benefitRows(), repo.settings()]);
  const header = [
    "reference", "title", "su_team", "request_status", "category", "type", "unit", "amount",
    "counted_in_totals", "baseline_method", "recorded_at", "gbp_per_hour_assumption",
  ];
  const lines = rows.map((b) =>
    [
      b.reference, b.title, b.su_team, b.request_status,
      settings.categories.find((c) => c.key === b.category)?.label ?? b.category,
      b.benefit_type, b.unit, b.amount ?? "",
      b.request_status !== "duplicate" && b.unit !== "text" ? "yes" : "no",
      b.baseline_method ?? "", b.recorded_at, settings.gbp_per_hour,
    ].map(cell).join(","),
  );
  const csv = [header.map(cell).join(","), ...lines].join("\r\n");
  return new Response(`﻿${csv}`, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="ai-foundry-benefits-${new Date().toISOString().slice(0, 10)}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
