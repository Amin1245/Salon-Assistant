import { NextResponse, type NextRequest } from "next/server";
import { isSuperAdminRequestAllowed } from "@/lib/tenancy/super-host";

export function proxy(request: NextRequest) {
  const root = process.env.PLATFORM_ROOT_DOMAIN ?? "";
  const allowed = isSuperAdminRequestAllowed(
    request.nextUrl.pathname,
    request.headers.get("host"),
    root,
  );
  if (!allowed) return new NextResponse(null, { status: 404 });
  return NextResponse.next();
}

export const config = {
  matcher: ["/super/:path*", "/super", "/api/super/:path*"],
};
