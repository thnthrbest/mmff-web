import { NextResponse, type NextRequest } from "next/server";
import { verifySessionToken } from "@/lib/token";

const PUBLIC_PATHS = new Set(["/login", "/register"]);
const SESSION_COOKIE = "mmff_session";

export default async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (PUBLIC_PATHS.has(pathname)) return NextResponse.next();

  const token = request.cookies.get(SESSION_COOKIE)?.value;
  if (token && (await verifySessionToken(token))) return NextResponse.next();

  return NextResponse.redirect(new URL("/login", request.url));
}

export const config = {
  matcher: ["/((?!_next/|favicon\\.ico|.*\\..*).*)"],
};
