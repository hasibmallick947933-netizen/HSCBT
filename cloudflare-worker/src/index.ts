export interface WorkerEnv {
  RAZORPAY_KEY_ID?: string;
  RAZORPAY_KEY_SECRET?: string;
  ALLOWED_ORIGINS?: string;
}

interface CreateOrderBody {
  amount?: unknown;
  currency?: unknown;
  receipt?: unknown;
  notes?: unknown;
}

interface VerifyPaymentBody {
  razorpay_order_id?: unknown;
  razorpay_payment_id?: unknown;
  razorpay_signature?: unknown;
}

const DEFAULT_ALLOWED_ORIGINS = [
  "https://hscbt.vercel.app",
  "http://localhost:3100",
  "http://localhost:3000",
];

function getAllowedOrigins(env: WorkerEnv): string[] {
  const extra = (env.ALLOWED_ORIGINS || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  return Array.from(new Set([...DEFAULT_ALLOWED_ORIGINS, ...extra]));
}

function corsHeaders(request: Request, env: WorkerEnv): Headers {
  const origin = request.headers.get("Origin");
  const allowed = getAllowedOrigins(env);
  const headers = new Headers({
    "Vary": "Origin",
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Authorization",
  });

  if (origin && (allowed.includes(origin) || origin.endsWith(".vercel.app"))) {
    headers.set("Access-Control-Allow-Origin", origin);
  } else {
    headers.set("Access-Control-Allow-Origin", "https://hscbt.vercel.app");
  }
  return headers;
}

function jsonResponse(
  request: Request,
  env: WorkerEnv,
  body: unknown,
  status = 200
): Response {
  const headers = corsHeaders(request, env);
  headers.set("Content-Type", "application/json; charset=utf-8");
  return new Response(JSON.stringify(body), { status, headers });
}

function hexToBytes(hex: string): Uint8Array<ArrayBuffer> | null {
  const clean = hex.trim();
  if (!clean || clean.length % 2 !== 0 || !/^[0-9a-fA-F]+$/.test(clean)) {
    return null;
  }
  const buffer = new ArrayBuffer(clean.length / 2);
  const bytes = new Uint8Array(buffer);
  for (let i = 0; i < clean.length; i += 2) {
    bytes[i / 2] = parseInt(clean.slice(i, i + 2), 16);
  }
  return bytes;
}

async function handleCreateOrder(request: Request, env: WorkerEnv): Promise<Response> {
  let payload: CreateOrderBody;
  try {
    payload = (await request.json()) as CreateOrderBody;
  } catch {
    return jsonResponse(request, env, { error: "Invalid JSON payload." }, 400);
  }

  const rawAmount = payload?.amount;
  if (
    typeof rawAmount !== "number" ||
    !Number.isFinite(rawAmount) ||
    !Number.isInteger(rawAmount)
  ) {
    return jsonResponse(
      request,
      env,
      { error: "Amount must be an integer in paise." },
      400
    );
  }
  if (rawAmount < 100) {
    return jsonResponse(
      request,
      env,
      { error: "Minimum order amount is 100 paise (₹1.00)." },
      400
    );
  }

  const currency =
    typeof payload.currency === "string" && payload.currency.trim().length >= 3
      ? payload.currency.trim().toUpperCase().slice(0, 10)
      : "INR";
  const receipt =
    typeof payload.receipt === "string" && payload.receipt.trim()
      ? payload.receipt.trim().slice(0, 40)
      : `rcpt_${Date.now()}`;
  const notes =
    payload.notes && typeof payload.notes === "object" && !Array.isArray(payload.notes)
      ? payload.notes
      : undefined;

  const keyId = env.RAZORPAY_KEY_ID?.trim() || "";
  const keySecret = env.RAZORPAY_KEY_SECRET?.trim() || "";
  if (!keyId || !keySecret) {
    return jsonResponse(
      request,
      env,
      { error: "Razorpay credentials are missing or invalid." },
      401
    );
  }

  try {
    const basicAuth = btoa(`${keyId}:${keySecret}`);
    const rzpRes = await fetch("https://api.razorpay.com/v1/orders", {
      method: "POST",
      headers: {
        "Authorization": `Basic ${basicAuth}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        amount: rawAmount,
        currency,
        receipt,
        notes,
      }),
    });

    const rzpText = await rzpRes.text();
    let rzpJson: Record<string, unknown> = {};
    try {
      rzpJson = rzpText ? (JSON.parse(rzpText) as Record<string, unknown>) : {};
    } catch {
      rzpJson = {};
    }

    if (!rzpRes.ok) {
      const errObj = rzpJson.error as { description?: string } | undefined;
      const desc = (errObj?.description || "").toLowerCase();
      if (
        rzpRes.status === 401 ||
        desc.includes("authentication failed") ||
        desc.includes("invalid key")
      ) {
        console.error(
          JSON.stringify({ event: "razorpay_auth_failed", status: rzpRes.status })
        );
        return jsonResponse(
          request,
          env,
          { error: "Razorpay authentication failed. Check API key configuration." },
          401
        );
      }

      console.error(
        JSON.stringify({
          event: "razorpay_create_order_error",
          status: rzpRes.status,
          description: errObj?.description || "unknown",
        })
      );
      return jsonResponse(
        request,
        env,
        { error: "Unable to create Razorpay order right now." },
        500
      );
    }

    console.log(
      JSON.stringify({
        event: "razorpay_order_created",
        order_id: rzpJson.id,
        amount: rzpJson.amount,
        currency: rzpJson.currency,
      })
    );

    return jsonResponse(
      request,
      env,
      {
        order_id: rzpJson.id,
        amount: Number(rzpJson.amount),
        currency: rzpJson.currency,
        receipt: rzpJson.receipt,
        key_id: keyId,
      },
      200
    );
  } catch (err) {
    console.error(
      JSON.stringify({
        event: "razorpay_fetch_exception",
        message: err instanceof Error ? err.message : "unknown",
      })
    );
    return jsonResponse(
      request,
      env,
      { error: "Unable to create Razorpay order right now." },
      500
    );
  }
}

async function handleVerifyPayment(request: Request, env: WorkerEnv): Promise<Response> {
  let payload: VerifyPaymentBody;
  try {
    payload = (await request.json()) as VerifyPaymentBody;
  } catch {
    return jsonResponse(
      request,
      env,
      { verified: false, error: "Invalid JSON payload." },
      400
    );
  }

  const orderId =
    typeof payload?.razorpay_order_id === "string" ? payload.razorpay_order_id.trim() : "";
  const paymentId =
    typeof payload?.razorpay_payment_id === "string" ? payload.razorpay_payment_id.trim() : "";
  const signature =
    typeof payload?.razorpay_signature === "string" ? payload.razorpay_signature.trim() : "";

  if (!orderId || !paymentId || !signature) {
    return jsonResponse(
      request,
      env,
      {
        verified: false,
        error:
          "Missing required fields: razorpay_order_id, razorpay_payment_id, razorpay_signature.",
      },
      400
    );
  }

  const keySecret = env.RAZORPAY_KEY_SECRET?.trim() || "";
  if (!keySecret) {
    return jsonResponse(
      request,
      env,
      {
        verified: false,
        error: "Razorpay credentials are not configured on the server.",
      },
      500
    );
  }

  const sigBytes = hexToBytes(signature);
  if (!sigBytes) {
    return jsonResponse(
      request,
      env,
      { verified: false, error: "Invalid Razorpay payment signature." },
      400
    );
  }

  const encoder = new TextEncoder();
  const cryptoKey = await crypto.subtle.importKey(
    "raw",
    encoder.encode(keySecret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["verify"]
  );

  const valid = await crypto.subtle.verify(
    "HMAC",
    cryptoKey,
    sigBytes,
    encoder.encode(`${orderId}|${paymentId}`)
  );

  if (!valid) {
    console.log(
      JSON.stringify({ event: "razorpay_signature_mismatch", order_id: orderId })
    );
    return jsonResponse(
      request,
      env,
      { verified: false, error: "Invalid Razorpay payment signature." },
      400
    );
  }

  console.log(
    JSON.stringify({
      event: "razorpay_payment_verified",
      order_id: orderId,
      payment_id: paymentId,
    })
  );

  return jsonResponse(
    request,
    env,
    {
      ok: true,
      verified: true,
      razorpay_order_id: orderId,
      razorpay_payment_id: paymentId,
    },
    200
  );
}

const worker = {
  async fetch(request: Request, env: WorkerEnv): Promise<Response> {
    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: corsHeaders(request, env) });
    }

    const url = new URL(request.url);
    const pathname = url.pathname;

    if (request.method === "GET" && (pathname === "/" || pathname === "/api/health")) {
      return jsonResponse(request, env, {
        status: "ok",
        service: "hscbt-worker",
        runtime: "cloudflare-workers",
        razorpayConfigured: Boolean(
          env.RAZORPAY_KEY_ID?.trim() && env.RAZORPAY_KEY_SECRET?.trim()
        ),
        serverTime: new Date().toISOString(),
      });
    }

    if (request.method === "POST" && pathname === "/api/create-order") {
      return handleCreateOrder(request, env);
    }

    if (request.method === "POST" && pathname === "/api/verify-payment") {
      return handleVerifyPayment(request, env);
    }

    return jsonResponse(
      request,
      env,
      { error: "Endpoint not found on HSCBT Cloudflare Worker." },
      404
    );
  },
};

export default worker;
