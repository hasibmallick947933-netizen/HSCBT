import { SignJWT, jwtVerify } from "jose";

export type UserRole = "PLATFORM_OWNER" | "ORG_ADMIN" | "STUDENT";

export interface SessionPayload {
  userId: string;
  username: string;
  fullName: string;
  role: UserRole;
  organizationId?: string;
  organizationName?: string;
  organizationType?: "COACHING_CENTRE" | "PRIVATE_TUTOR";
  sessionVersion: number;
  rollNumber?: string;
}

export const SESSION_COOKIE_NAME = "cbt_saas_session";
export const SESSION_TTL_SECONDS = 60 * 60 * 12;

function getJwtSecret(): Uint8Array {
  const secret = process.env.AUTH_SECRET;
  if (!secret || secret.length < 24) {
    if (process.env.NODE_ENV === "production") {
      throw new Error("AUTH_SECRET must be at least 24 characters in production.");
    }
    return new TextEncoder().encode("dev-only-examgrid-fallback-secret-do-not-use-in-prod");
  }
  return new TextEncoder().encode(secret);
}

export async function signSessionToken(payload: SessionPayload): Promise<string> {
  return new SignJWT({ ...payload })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${SESSION_TTL_SECONDS}s`)
    .sign(getJwtSecret());
}

export async function verifySessionToken(token: string): Promise<SessionPayload | null> {
  try {
    const { payload } = await jwtVerify(token, getJwtSecret(), {
      algorithms: ["HS256"],
    });
    if (!payload.userId || !payload.role || !payload.username) {
      return null;
    }
    return {
      userId: String(payload.userId),
      username: String(payload.username),
      fullName: String(payload.fullName ?? ""),
      role: payload.role as UserRole,
      organizationId: payload.organizationId ? String(payload.organizationId) : undefined,
      organizationName: payload.organizationName ? String(payload.organizationName) : undefined,
      organizationType: payload.organizationType as SessionPayload["organizationType"],
      sessionVersion: Number(payload.sessionVersion ?? 1),
      rollNumber: payload.rollNumber ? String(payload.rollNumber) : undefined,
    };
  } catch {
    return null;
  }
}
