import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { cloud } from "./lib/supabase/config";

/** Runs before every page: keeps the login fresh and sends signed-out visitors to /login. */
export async function proxy(request: NextRequest) {
  const path = request.nextUrl.pathname;
  if (!cloud) {
    return path === "/login" ? NextResponse.redirect(new URL("/", request.url)) : NextResponse.next();
  }

  let response = NextResponse.next({ request });
  const supabase = createServerClient(cloud.url, cloud.key, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (all, headers) => {
        all.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        all.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        Object.entries(headers ?? {}).forEach(([k, v]) => response.headers.set(k, v));
      },
    },
  });

  // getClaims checks the token is genuine; do not replace it with getSession.
  const { data } = await supabase.auth.getClaims();
  const signedIn = !!data?.claims;

  if (signedIn === (path === "/login")) {
    const redirect = NextResponse.redirect(new URL(signedIn ? "/" : "/login", request.url));
    response.cookies.getAll().forEach((c) => redirect.cookies.set(c));
    return redirect;
  }
  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|icon.svg|art/).*)"],
};
