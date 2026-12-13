import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { DEMO_MODE } from "@/lib/mode";

// Pages anyone can open without signing in.
const PUBLIC_PATHS = ["/login", "/signup"];
const DEMO_COOKIE = "aif_demo_user"; // keep in step with src/lib/data/demo.ts

// Refreshes the Supabase session cookie on every request and sends
// signed-out visitors to the login page.
export async function updateSession(request: NextRequest) {
  const isPublic = PUBLIC_PATHS.some((p) => request.nextUrl.pathname.startsWith(p));
  const toLogin = () => {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.search = "";
    return NextResponse.redirect(url);
  };

  if (DEMO_MODE) {
    const signedIn = !!request.cookies.get(DEMO_COOKIE)?.value;
    return !signedIn && !isPublic ? toLogin() : NextResponse.next({ request });
  }

  let response = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet, headers) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
          Object.entries(headers ?? {}).forEach(([key, value]) => response.headers.set(key, value));
        },
      },
    },
  );

  // getUser() checks the session with Supabase Auth, so it can be trusted.
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user && !isPublic) return toLogin();
  return response;
}
