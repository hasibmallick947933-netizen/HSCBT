import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { verifyRazorpaySignature } from "@/lib/razorpay";
import { csrfForbiddenResponse, verifyCsrfOrigin } from "@/lib/security";

const verifyPaymentSchema = z.object({
  razorpay_order_id: z.string().trim().min(1, "razorpay_order_id is required."),
  razorpay_payment_id: z.string().trim().min(1, "razorpay_payment_id is required."),
  razorpay_signature: z.string().trim().min(1, "razorpay_signature is required."),
});

export async function POST(req: NextRequest) {
  if (!verifyCsrfOrigin(req)) return csrfForbiddenResponse();

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      { verified: false, error: "Invalid JSON payload." },
      { status: 400 }
    );
  }

  const parsed = verifyPaymentSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        verified: false,
        error:
          parsed.error.issues[0]?.message ??
          "Missing required fields: razorpay_order_id, razorpay_payment_id, razorpay_signature.",
      },
      { status: 400 }
    );
  }

  const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = parsed.data;
  const result = verifyRazorpaySignature({
    orderId: razorpay_order_id,
    paymentId: razorpay_payment_id,
    signature: razorpay_signature,
  });

  if (result.missingSecret) {
    return NextResponse.json(
      { verified: false, error: result.error },
      { status: 500 }
    );
  }

  if (!result.verified) {
    return NextResponse.json(
      {
        verified: false,
        error: result.error ?? "Payment signature mismatch.",
      },
      { status: 400 }
    );
  }

  return NextResponse.json(
    {
      ok: true,
      verified: true,
      razorpay_order_id,
      razorpay_payment_id,
    },
    { status: 200 }
  );
}
