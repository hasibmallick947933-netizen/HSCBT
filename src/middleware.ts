import { NextRequest, NextResponse } from "next/server";
import { SESSION_COOKIE_NAME, verifySessionToken } from "@/lib/jwt";

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  const isOwnerPage = pathname.startsWith("/owner");
  const isOrgPage = pathname.startsWith("/org");
  const isStudentPage = pathname.startsWith("/student") || pathname.startsWith("/exam/");
  const isOwnerApi = pathname.startsWith("/api/owner");
  const isOrgApi = pathname.startsWith("/api/org");
  const isStudentApi = pathname.startsWith("/api/student");

  if (
    !isOwnerPage &&
    !isOrgPage &&
    !isStudentPage &&
    !isOwnerApi &&
    !isOrgApi &&
    !isStudentApi
  ) {
    return NextResponse.next();
  }

  const token = request.cookies.get(SESSION_COOKIE_NAME)?.value;
  const session = token ? await verifySessionToken(token) : null;

  if (!session) {
    if (isOwnerApi || isOrgApi || isStudentApi) {
      return NextResponse.json({ error: "Authentication required." }, { status: 401 });
    }
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("next", pathname);
    return NextResponse.redirect(loginUrl);
  }

  const homeForRole =
    session.role === "PLATFORM_OWNER"
      ? "/owner"
      : session.role === "ORG_ADMIN"
      ? "/org"
      : "/student";

  if ((isOwnerPage || isOwnerApi) && session.role !== "PLATFORM_OWNER") {
    if (isOwnerApi) {
      return NextResponse.json(
        { error: "Forbidden: Platform Owner access required." },
        { status: 403 }
      );
    }
    return NextResponse.redirect(new URL(homeForRole, request.url));
  }

  if ((isOrgPage || isOrgApi) && session.role !== "ORG_ADMIN") {
    if (isOrgApi) {
      return NextResponse.json(
        { error: "Forbidden: Organization Admin access required." },
        { status: 403 }
      );
    }
    return NextResponse.redirect(new URL(homeForRole, request.url));
  }

  if ((isStudentPage || isStudentApi) && session.role !== "STUDENT") {
    if (isStudentApi) {
      return NextResponse.json(
        { error: "Forbidden: Student access required." },
        { status: 403 }
      );
    }
    return NextResponse.redirect(new URL(homeForRole, request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/owner/:path*",
    "/org/:path*",
    "/student/:path*",
    "/exam/:path*",
    "/api/owner/:path*",
    "/api/org/:path*",
    "/api/student/:path*",
  ],
};
