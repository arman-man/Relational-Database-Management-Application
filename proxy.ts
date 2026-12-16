import type { NextRequest } from "next/server";

// Deny all application routes except the static notice and sign-out endpoint.
// Relative redirects avoid trusting incoming Host or forwarded-protocol headers.
export function proxy(request: NextRequest) {
  const path = request.nextUrl.pathname;
  if (path === "/login" || path === "/api/auth/logout") return;
  if (path.startsWith("/api/")) {
    return Response.json({ error: "Application access is disabled." }, {
      status: 403, headers: { "Cache-Control": "no-store" },
    });
  }
  return new Response(null, {
    status: 303, headers: { Location: "/login", "Cache-Control": "no-store" },
  });
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
