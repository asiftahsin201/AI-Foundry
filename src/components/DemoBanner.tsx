import { DEMO_MODE } from "@/lib/mode";

// Honest label when the app runs on in-memory demo data (no Supabase).
export default function DemoBanner() {
  if (!DEMO_MODE) return null;
  return (
    <p className="border-b border-[#f3d27a] bg-tone-yellow-bg px-6 py-2 text-center text-sm text-tone-yellow-fg">
      <strong>Demo mode:</strong> fictional test data held in memory. Changes reset when the server restarts. Connect
      Supabase (README) for the real database.
    </p>
  );
}
