import { NextResponse } from "next/server";

export function middleware(request) {
  const legacyCookies = request.cookies
    .getAll()
    .filter((c) => c.name.startsWith("drive_mcp_tok_"));

  if (!legacyCookies.length) {
    return NextResponse.next();
  }

  // Automatically expire legacy per-MCP token cookies so browsers shed bloat
  // and avoid Vercel 494 REQUEST_HEADER_TOO_LARGE errors.
  const response = NextResponse.next();
  for (const c of legacyCookies) {
    response.cookies.set(c.name, "", {
      httpOnly: true,
      secure: true,
      sameSite: "lax",
      path: "/",
      maxAge: 0,
    });
  }
  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:png|jpg|jpeg|svg|webp|ico|css|js)$).*)"],
};
