import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE } from "@/lib/auth/session";

// Optimistic gate: only checks that a session cookie exists. Real validation happens in
// getCurrentUser() inside layouts and server actions (never trust this alone).
export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (pathname === "/login") return NextResponse.next();
  // Component catalogue (D-038): open in development only; in production the page itself returns 404.
  if (pathname === "/desain" && process.env.NODE_ENV !== "production") return NextResponse.next();
  if (!request.cookies.has(SESSION_COOKIE)) {
    return NextResponse.redirect(new URL("/login", request.url));
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|icons/|manifest.webmanifest|sw.js|offline.html|favicon.ico|api/health).*)"],
};
