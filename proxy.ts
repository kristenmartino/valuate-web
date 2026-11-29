// Shared financial records are read-only through the public website.
// Maintainers submit authenticated corrections directly to the backend;
// the site must never lend its server credentials to an anonymous request.
import { NextResponse } from "next/server";

export function proxy() {
  return NextResponse.json(
    { detail: "Shared corrections require authenticated maintainer access." },
    { status: 403, headers: { "Cache-Control": "no-store" } },
  );
}

export const config = {
  matcher: "/api/company/:ticker/override/:path*",
};
