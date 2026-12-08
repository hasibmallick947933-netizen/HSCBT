import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  getRazorpayClient,
  getRazorpayCredentials,
  isRazorpayAuthError,
} from "@/lib/razorpay";
import { csrfForbiddenResponse, verifyCsrfOrigin } from "@/lib/security";

const createOrderSchema = z.object({
  amount: z
    .number({ invalid_type_error: "Amount must be a number in paise." })
    .finite()
    .int("Amount must be an integer in paise."),
  currency: z
    .string()
    .trim()
    .min(3)
    .max(10)
    .transform((c) => c.toUpperCase())
    .optional(),
  receipt: z.string().trim().min(1).max(40).optional(),
  notes: z.record(z.string(), z.string()).optional(),
});

export async function POST(req: NextRequest) {
  if (!verifyCsrfOrigin(req)) return csrfForbiddenResponse();

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const parsed = createOrderSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid order request payload." },
      { status: 400 }
    );
  }

  const { amount, currency = "INR", receipt, notes } = parsed.data;
  if (amount < 100) {
    return NextResponse.json(
      { error: "Minimum order amount is 100 paise (₹1.00)." },
      { status: 400 }
    );
  }

  const creds = getRazorpayCredentials();
  const client = getRazorpayClient();
  if (!creds || !client) {
    return NextResponse.json(
      { error: "Razorpay credentials are missing or invalid." },
      { status: 401 }
    );
  }

  try {
    const order = await client.orders.create({
      amount,
      currency,
      receipt: receipt ?? `rcpt_${Date.now()}`,
      notes,
    });

    return NextResponse.json(
      {
        order_id: order.id,
        amount: Number(order.amount),
        currency: order.currency,
        receipt: order.receipt,
        key_id: creds.keyId,
      },
      { status: 200 }
    );
  } catch (err) {
    if (isRazorpayAuthError(err)) {
      return NextResponse.json(
        { error: "Razorpay authentication failed. Check API key configuration." },
        { status: 401 }
      );
    }

    console.error("[POST /api/create-order] Razorpay error:", err);
    return NextResponse.json(
      { error: "Unable to create Razorpay order right now." },
      { status: 500 }
    );
  }
}
