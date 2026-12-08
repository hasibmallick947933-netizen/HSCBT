import { NextRequest, NextResponse } from "next/server";
import { clearSessionCookie, getServerSession } from "@/lib/auth";
import { connectDB } from "@/lib/db";
import { recordAuditLog } from "@/lib/audit";
import { csrfForbiddenResponse, getClientIp, verifyCsrfOrigin } from "@/lib/security";

export async function POST(req: NextRequest) {
  if (!verifyCsrfOrigin(req)) return csrfForbiddenResponse();

  const session = await getServerSession();
  if (session) {
    try {
      await connectDB();
      await recordAuditLog({
        organizationId: session.organizationId,
        actorUserId: session.userId,
        actorRole: session.role,
        action: "LOGOUT",
        targetType: "User",
        targetId: session.userId,
        ipAddress: getClientIp(req),
      });
    } catch {
      // ignore audit failure
    }
  }

  const res = NextResponse.json({ ok: true });
  clearSessionCookie(res, req);
  return res;
}
