import { cache } from "react";
import { cookies } from "next/headers";
import { DEMO_MODE } from "@/lib/mode";
import { createClient } from "@/lib/supabase/server";
import { createDemoRepo } from "./demo";
import { createSupabaseRepo } from "./supabase";
import type { Repo } from "./repo";

// One repository per request (React cache() shares it within a request).
// Never share a repository between requests: it acts as the signed-in user.
export const getRepo = cache(async (): Promise<Repo> => {
  if (DEMO_MODE) return createDemoRepo(await cookies());
  return createSupabaseRepo(await createClient());
});

export type * from "./repo";
