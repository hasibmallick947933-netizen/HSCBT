import crypto from "node:crypto";
import { MONTHLY_SUBSCRIPTION_INR } from "./subscription";
import { verifyRazorpaySignature } from "./razorpay";

export interface GatewayOrderInput {
  organizationId: string;
  organizationName: string;
  email: string;
  amountInr: number;
  purpose: "INITIAL_SUBSCRIPTION" | "MONTHLY_RENEWAL";
}

export interface GatewayOrderResult {
  provider: string;
  orderId: string;
  amountInr: number;
  currency: "INR";
  checkoutSignature: string;
}

export interface GatewayVerifyInput {
  organizationId: string;
  orderId: string;
  paymentId: string;
  amountInr?: number;
  checkoutSignature?: string;
  razorpaySignature?: string;
}

export interface GatewayVerifyResult {
  verified: boolean;
  provider: string;
  transactionReference: string;
  error?: string;
}

/**
 * Modular payment gateway abstraction.
 * Replace or extend this adapter with Razorpay, Cashfree, or Stripe without changing callers.
 */
export interface PaymentGatewayAdapter {
  readonly providerName: string;
  createOrder(input: GatewayOrderInput): Promise<GatewayOrderResult>;
  verifyPayment(input: GatewayVerifyInput): Promise<GatewayVerifyResult>;
}

function getGatewaySecret(): string {
  return process.env.AUTH_SECRET || "dev-hscbt-modular-payment-secret";
}

function signOrder(orderId: string, organizationId: string, amountInr: number): string {
  return crypto
    .createHmac("sha256", getGatewaySecret())
    .update(`${orderId}:${organizationId}:${amountInr}`)
    .digest("hex");
}

class ModularCheckoutGateway implements PaymentGatewayAdapter {
  readonly providerName = "HSCBT_MODULAR_GATEWAY";

  async createOrder(input: GatewayOrderInput): Promise<GatewayOrderResult> {
    const orderId = `ORD-HSCBT-${crypto.randomBytes(4).toString("hex").toUpperCase()}`;
    const amountInr = input.amountInr || MONTHLY_SUBSCRIPTION_INR;
    return {
      provider: this.providerName,
      orderId,
      amountInr,
      currency: "INR",
      checkoutSignature: signOrder(orderId, input.organizationId, amountInr),
    };
  }

  async verifyPayment(input: GatewayVerifyInput): Promise<GatewayVerifyResult> {
    if (input.razorpaySignature) {
      const rzp = verifyRazorpaySignature({
        orderId: input.orderId,
        paymentId: input.paymentId,
        signature: input.razorpaySignature,
      });
      if (!rzp.verified) {
        return {
          verified: false,
          provider: "RAZORPAY",
          transactionReference: input.paymentId,
          error: rzp.error ?? "Razorpay payment signature mismatch.",
        };
      }
      return {
        verified: true,
        provider: "RAZORPAY",
        transactionReference: input.paymentId.trim(),
      };
    }

    const expectedSig = signOrder(
      input.orderId,
      input.organizationId,
      input.amountInr ?? MONTHLY_SUBSCRIPTION_INR
    );
    if (
      !input.checkoutSignature ||
      input.checkoutSignature.length !== expectedSig.length ||
      !crypto.timingSafeEqual(
        Buffer.from(input.checkoutSignature),
        Buffer.from(expectedSig)
      )
    ) {
      return {
        verified: false,
        provider: this.providerName,
        transactionReference: input.paymentId,
        error: "Payment order signature mismatch.",
      };
    }

    if (!input.paymentId || input.paymentId.trim().length < 6) {
      return {
        verified: false,
        provider: this.providerName,
        transactionReference: input.paymentId,
        error: "Invalid payment transaction reference.",
      };
    }

    return {
      verified: true,
      provider: this.providerName,
      transactionReference: input.paymentId.trim().toUpperCase(),
    };
  }
}

export const paymentGateway: PaymentGatewayAdapter = new ModularCheckoutGateway();
