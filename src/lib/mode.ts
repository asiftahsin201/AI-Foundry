// Which data source the app uses.
// DEMO MODE (in-memory, see src/lib/data/demo.ts) is used when no Supabase
// project is configured, or when NEXT_PUBLIC_DEMO_MODE=true. Set the three
// Supabase values in .env.local (README step 4) to use the real database.
export const DEMO_MODE =
  process.env.NEXT_PUBLIC_DEMO_MODE === "true" ||
  process.env.NEXT_PUBLIC_PREVIEW_MODE === "true" ||
  !process.env.NEXT_PUBLIC_SUPABASE_URL ||
  !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
