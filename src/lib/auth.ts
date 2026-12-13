import { cache } from "react";
import { redirect } from "next/navigation";
import { getRepo } from "@/lib/data";
import { MANAGE_ROLES, VIEW_ALL_ROLES, type Profile, type Role, type Settings } from "@/lib/types";

// The signed-in user's profile, or null. Cached for the request.
export const getProfile = cache(async (): Promise<Profile | null> => (await getRepo()).currentProfile());

// Settings (labels, weights, bands, thresholds), cached for the request.
export const getSettings = cache(async (): Promise<Settings> => (await getRepo()).settings());

// Use at the top of a page: sends the user to /login if signed out, and to
// their home page if their role is not allowed here. This only hides pages:
// the real protection is Row Level Security in the database.
export async function requireRole(allowed?: Role[]): Promise<Profile> {
  const profile = await getProfile();
  if (!profile) redirect("/login");
  if (allowed && !allowed.includes(profile.role)) redirect(homeFor(profile.role));
  return profile;
}

export function homeFor(role: Role) {
  if (role === "requester") return "/dashboard";
  if (role === "panel") return "/foundry/governance";
  return "/foundry";
}

export const canViewAll = (p: Profile) => VIEW_ALL_ROLES.includes(p.role);
export const canManage = (p: Profile) => MANAGE_ROLES.includes(p.role);
export const isPm = (p: Profile) => p.role === "project_manager";
