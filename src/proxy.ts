import { NextResponse, type NextRequest } from "next/server";

/**
 * Optimistic auth gate (Next 16 Proxy, spec section 4.4).
 *
 * It only checks that an Auth.js session cookie exists; it never touches the
 * database. The real check (valid session, active user, role) happens in the
 * data access layer, `src/lib/dal.ts`, which every page and Server Action calls.
 *
 * Deliberately does NOT redirect /login to / when a cookie exists: a stale
 * cookie would bounce between the two routes forever. The login page checks
 * the real session itself.
 */

const PUBLIC_PATHS = ["/login", "/sin-acceso"];
const PUBLIC_PREFIXES = ["/p/"]; // shared read-only presentations, phase 5
const SESSION_COOKIES = ["authjs.session-token", "__Secure-authjs.session-token"];

export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;

  const isPublic =
    PUBLIC_PATHS.some((p) => pathname === p || pathname.startsWith(`${p}/`)) ||
    PUBLIC_PREFIXES.some((p) => pathname.startsWith(p));
  if (isPublic) return NextResponse.next();

  const hasSession = SESSION_COOKIES.some((name) => request.cookies.has(name));
  if (hasSession) return NextResponse.next();

  const login = new URL("/login", request.nextUrl);
  if (pathname !== "/") login.searchParams.set("from", `${pathname}${search}`);
  return NextResponse.redirect(login);
}

export const config = {
  // Skip Auth.js endpoints, Next internals and static assets.
  matcher: [
    "/((?!api/auth|_next/static|_next/image|favicon.ico|fonts/|deck/|brand/|.*\\.(?:png|jpg|jpeg|svg|webp|ico|woff2)$).*)",
  ],
};
