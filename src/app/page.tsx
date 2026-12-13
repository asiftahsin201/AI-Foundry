import { redirect } from "next/navigation";
import { getProfile, homeFor } from "@/lib/auth";

// Send each role to the workspace they use most.
export default async function Home() {
  const profile = await getProfile();
  redirect(profile ? homeFor(profile.role) : "/login");
}
