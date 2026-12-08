import crypto from "node:crypto";
import Razorpay from "razorpay";

export interface RazorpayCredentials {
  keyId: string;
  keySecret: string;
}

/**
 * Read Razorpay API credentials strictly from server environment variables.
 * KEY_SECRET must never be exposed to client bundles.
 */
export function getRazorpayCredentials(): RazorpayCredentials | null {
  const keyId = process.env.RAZORPAY_KEY_ID?.trim() || "";
  const keySecret = process.env.RAZORPAY_KEY_SECRET?.trim() || "";
  if (!keyId || !keySecret) return null;
  return { keyId, keySecret };
}

/**
 * Instantiate the official Razorpay Node SDK client using environment credentials.
 */
export function getRazorpayClient(): Razorpay | null {
  const creds = getRazorpayCredentials();
  if (!creds) return null;
  return new Razorpay({
    key_id: creds.keyId,
    key_secret: creds.keySecret,
  });
}

/**
 * Detect Razorpay authentication / invalid-key errors so endpoints can return HTTP 401.
 */
export function isRazorpayAuthError(err: unknown): boolean {
  if (!err || typeof err !== "object") return false;
  const e = err as {
    statusCode?: number;
    response?: { status?: number };
    error?: { code?: string; description?: string; reason?: string };
    message?: string;
  };
  if (e.statusCode === 401 || e.response?.status === 401) return true;
  const desc = (e.error?.description || e.message || "").toLowerCase();
  return (
    desc.includes("authentication failed") ||
    desc.includes("invalid key") ||
    desc.includes("unauthorized")
  );
}

/**
 * Verify Razorpay checkout signature using HMAC-SHA256(order_id + "|" + payment_id, KEY_SECRET).
 */
export function verifyRazorpaySignature(input: {
  orderId: string;
  paymentId: string;
  signature: string;
}): { verified: boolean; missingSecret?: boolean; error?: string } {
  const creds = getRazorpayCredentials();
  if (!creds) {
    return {
      verified: false,
      missingSecret: true,
      error: "Razorpay credentials are not configured on the server.",
    };
  }

  const orderId = input.orderId.trim();
  const paymentId = input.paymentId.trim();
  const signature = input.signature.trim();

  if (!orderId || !paymentId || !signature) {
    return {
      verified: false,
      error: "Missing Razorpay order_id, payment_id, or signature.",
    };
  }

  const expectedSignature = crypto
    .createHmac("sha256", creds.keySecret)
    .update(`${orderId}|${paymentId}`)
    .digest("hex");

  const sigBuf = Buffer.from(signature, "utf8");
  const expectedBuf = Buffer.from(expectedSignature, "utf8");

  if (
    sigBuf.length !== expectedBuf.length ||
    !crypto.timingSafeEqual(sigBuf, expectedBuf)
  ) {
    return {
      verified: false,
      error: "Invalid Razorpay payment signature.",
    };
  }

  return { verified: true };
}
