import { NextResponse, type NextRequest } from "next/server";
import { PROTECTED_WEB_ROUTES, SESSION_COOKIE_NAME } from "@twiggy/contracts";

const AUTH_GUEST_ONLY_ROUTES = ["/login", "/register", "/signup"];

export function middleware(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const hasSessionCookie = Boolean(request.cookies.get(SESSION_COOKIE_NAME)?.value);

  const isProtected = PROTECTED_WEB_ROUTES.some(
    (route) => pathname === route || pathname.startsWith(`${route}/`),
  );

  if (isProtected && !hasSessionCookie) {
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("next", `${pathname}${search}`);
    return NextResponse.redirect(loginUrl);
  }

  const isGuestAuthRoute = AUTH_GUEST_ONLY_ROUTES.some((route) => pathname === route);
  if (isGuestAuthRoute && hasSessionCookie) {
    return NextResponse.redirect(new URL("/genie", request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/genie/:path*",
    "/onboarding/:path*",
    "/profile/:path*",
    "/orders/:path*",
    "/cart/:path*",
    "/checkout/:path*",
    "/login",
    "/register",
    "/signup",
  ],
};
