import { NextRequest, NextResponse } from "next/server";
import DOMPurify from "isomorphic-dompurify";

interface RateBucket {
  count: number;
  resetAt: number;
}

declare global {
  // eslint-disable-next-line no-var
  var _rateBuckets: Map<string, RateBucket> | undefined;
}

const buckets = global._rateBuckets ?? new Map<string, RateBucket>();
global._rateBuckets = buckets;

export function checkRateLimit(
  key: string,
  maxRequests = 80,
  windowMs = 60_000
): { allowed: boolean; remaining: number; resetAt: number } {
  const now = Date.now();
  const existing = buckets.get(key);
  if (!existing || existing.resetAt <= now) {
    const bucket = { count: 1, resetAt: now + windowMs };
    buckets.set(key, bucket);
    return { allowed: true, remaining: maxRequests - 1, resetAt: bucket.resetAt };
  }
  if (existing.count >= maxRequests) {
    return { allowed: false, remaining: 0, resetAt: existing.resetAt };
  }
  existing.count += 1;
  return {
    allowed: true,
    remaining: Math.max(0, maxRequests - existing.count),
    resetAt: existing.resetAt,
  };
}

export function getClientIp(req: NextRequest): string {
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0].trim();
  return req.headers.get("x-real-ip") ?? "127.0.0.1";
}

export function verifyCsrfOrigin(req: NextRequest): boolean {
  const method = req.method.toUpperCase();
  if (method === "GET" || method === "HEAD" || method === "OPTIONS") return true;
  const origin = req.headers.get("origin");
  const host = req.headers.get("host");
  if (!origin) {
    return req.headers.get("sec-fetch-site") !== "cross-site";
  }
  try {
    const originHost = new URL(origin).host;
    if (host && originHost === host) return true;
    const configured = process.env.NEXT_PUBLIC_APP_URL;
    if (configured && new URL(configured).host === originHost) return true;
    return false;
  } catch {
    return false;
  }
}

export function csrfForbiddenResponse(): NextResponse {
  return NextResponse.json(
    { error: "CSRF validation failed: cross-origin mutation rejected." },
    { status: 403 }
  );
}

export function sanitizeHtmlContent(input: string): string {
  return DOMPurify.sanitize(input, {
    ALLOWED_TAGS: [
      "b",
      "i",
      "u",
      "em",
      "strong",
      "sub",
      "sup",
      "br",
      "p",
      "span",
      "ul",
      "ol",
      "li",
      "code",
      "pre",
      "table",
      "thead",
      "tbody",
      "tr",
      "th",
      "td",
    ],
    ALLOWED_ATTR: ["class"],
  });
}

export function escapeRegex(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
