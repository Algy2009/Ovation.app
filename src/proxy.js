import NextAuth from "next-auth";
import { NextResponse } from "next/server";
import { authConfig } from "./auth.config";

const { auth } = NextAuth(authConfig);

const HOME = { admin: "/admin", super_admin: "/superadmin", customer: "/" };

// Which roles may open which path prefixes. First match wins.
function allowedRoles(pathname) {
  if (pathname.startsWith("/superadmin")) return ["super_admin"];
  if (pathname.startsWith("/admin")) return ["admin", "super_admin"];
  return ["customer"]; // /account/*, /events/:id/checkout, /events/:id/queue
}

export default auth((req) => {
  const { pathname, search } = req.nextUrl;
  const role = req.auth?.user?.role;

  if (!role) {
    const url = new URL("/login", req.nextUrl.origin);
    url.searchParams.set("next", pathname + search);
    return NextResponse.redirect(url);
  }
  if (!allowedRoles(pathname).includes(role)) {
    return NextResponse.redirect(new URL(HOME[role] ?? "/", req.nextUrl.origin));
  }
  return NextResponse.next();
});

export const config = {
  matcher: [
    "/admin/:path*",
    "/superadmin/:path*",
    "/account/:path*",
    "/events/:id/checkout",
    "/events/:id/queue",
  ],
};
