import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { SESSION_COOKIE, verifySessionToken } from "@/lib/auth";
import { legacyRedirectUrl } from "@/lib/site";

// Every page and API route requires a valid session, except:
//   /login, /api/auth/* (login, logout, setup, and the account endpoints
//   that check the session themselves), /api/reports/weekly and /api/reports/sales-weekly (own key),
//   and static assets.
// Pages redirect to /login; APIs get 401 JSON.
//
// Pages asked for on the old address (company.gershoncrm.com) go to the same
// path on company.gershon.ai first; /api/* keeps answering there. /login is in
// the matcher only for that redirect and stays open to everyone.

export async function middleware(req: NextRequest) {
  const moved = legacyRedirectUrl(
    req.method, req.headers.get("host") ?? req.nextUrl.host, req.nextUrl.pathname, req.nextUrl.search);
  if (moved) return NextResponse.redirect(moved, 308);
  if (req.nextUrl.pathname === "/login") return NextResponse.next();

  const token = req.cookies.get(SESSION_COOKIE)?.value;
  const session = await verifySessionToken(token);
  if (session) return NextResponse.next();

  const { pathname, search } = req.nextUrl;
  if (pathname.startsWith("/api/")) {
    return NextResponse.json({ error: "Unauthorized — sign in at /login" }, { status: 401 });
  }
  const loginUrl = req.nextUrl.clone();
  loginUrl.pathname = "/login";
  loginUrl.search = "";
  if (pathname !== "/") loginUrl.searchParams.set("next", `${pathname}${search}`);
  const res = NextResponse.redirect(loginUrl);
  if (token) res.cookies.delete(SESSION_COOKIE);
  return res;
}

export const config = {
  matcher: [
    "/login",
    "/((?!login|api/auth|api/reports/weekly|api/reports/sales-weekly|_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|txt|xml|zip)$).*)",
  ],
};
