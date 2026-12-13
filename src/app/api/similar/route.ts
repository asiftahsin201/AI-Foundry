import { NextResponse, type NextRequest } from "next/server";
import { getRepo } from "@/lib/data";

// Duplicate hint for the intake form: up to 3 similar, non-sensitive
// requests (reference, title, status only). Signed-in users only.
export async function GET(request: NextRequest) {
  const q = (request.nextUrl.searchParams.get("q") ?? "").slice(0, 120);
  const repo = await getRepo();
  if (!(await repo.currentProfile())) return NextResponse.json([], { status: 401 });
  if (q.trim().length < 4) return NextResponse.json([]);
  return NextResponse.json(await repo.similar(q));
}
