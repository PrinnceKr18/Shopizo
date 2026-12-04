import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

// Fast first gate: logged-out visitors are sent to /login before protected pages render.
// This only checks that a session cookie exists. Real authorization (valid JWT, role)
// is still enforced by every API route via getCurrentUserFromRequest.
export function proxy(request: NextRequest) {
  if (request.cookies.get("shopizo_token")?.value) {
    return NextResponse.next();
  }
  const loginUrl = new URL("/login", request.url);
  loginUrl.searchParams.set("redirect", request.nextUrl.pathname + request.nextUrl.search);
  return NextResponse.redirect(loginUrl);
}

export const config = {
  matcher: [
    "/account/:path*",
    "/orders/:path*",
    "/checkout/:path*",
    "/wishlist/:path*",
    "/admin/:path*",
    "/support-dashboard/:path*",
  ],
};
