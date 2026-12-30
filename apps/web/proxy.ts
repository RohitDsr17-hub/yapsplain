import { NextResponse, type NextRequest } from "next/server";

/** Passes the page's path to server components, so a signed-out visit can return there after sign-in. */
export function proxy(req: NextRequest) {
  const headers = new Headers(req.headers);
  headers.set("x-path", req.nextUrl.pathname + req.nextUrl.search);
  return NextResponse.next({ request: { headers } });
}

export const config = {
  matcher: ["/((?!api|_next|signin|favicon.ico|icon.svg).*)"],
};
