"use client";

import * as React from "react";
import { CreditCard, Loader2 } from "lucide-react";
import { postJsonWithRetry } from "@/lib/safe-fetch";

export interface RazorpaySuccessResponse {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
}

interface RazorpayFailureEvent {
  error?: {
    code?: string;
    description?: string;
    source?: string;
    step?: string;
    reason?: string;
  };
}

interface RazorpayCheckoutOptions {
  key: string;
  amount: number;
  currency: string;
  name: string;
  description: string;
  order_id: string;
  prefill?: {
    name?: string;
    email?: string;
    contact?: string;
  };
  notes?: Record<string, string>;
  theme?: {
    color?: string;
  };
  modal?: {
    ondismiss?: () => void;
  };
  handler: (response: RazorpaySuccessResponse) => void;
}

interface RazorpayInstance {
  open: () => void;
  on: (event: "payment.failed", cb: (response: RazorpayFailureEvent) => void) => void;
}

declare global {
  interface Window {
    Razorpay?: new (options: RazorpayCheckoutOptions) => RazorpayInstance;
  }
}

const CHECKOUT_SCRIPT_URL = "https://checkout.razorpay.com/v1/checkout.js";

function loadRazorpayCheckoutScript(): Promise<boolean> {
  if (typeof window === "undefined") return Promise.resolve(false);
  if (window.Razorpay) return Promise.resolve(true);

  return new Promise((resolve) => {
    const existing = document.querySelector<HTMLScriptElement>(
      `script[src="${CHECKOUT_SCRIPT_URL}"]`
    );
    if (existing) {
      if (window.Razorpay) {
        resolve(true);
        return;
      }
      const onLoad = () => resolve(Boolean(window.Razorpay));
      const onError = () => resolve(false);
      existing.addEventListener("load", onLoad, { once: true });
      existing.addEventListener("error", onError, { once: true });
      return;
    }

    const script = document.createElement("script");
    script.src = CHECKOUT_SCRIPT_URL;
    script.async = true;
    script.onload = () => resolve(Boolean(window.Razorpay));
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

export interface RazorpayCheckoutButtonProps {
  amountPaise: number;
  currency?: string;
  receipt?: string;
  name?: string;
  description: string;
  prefill?: {
    name?: string;
    email?: string;
    contact?: string;
  };
  notes?: Record<string, string>;
  buttonLabel: string;
  busyLabel?: string;
  disabled?: boolean;
  className?: string;
  onPaymentSuccess: (res: RazorpaySuccessResponse) => Promise<void> | void;
  onPaymentError?: (message: string) => void;
}

/**
 * Reusable Razorpay Standard Web Checkout button.
 * Calls POST /api/create-order, opens checkout.js modal, verifies signature via
 * POST /api/verify-payment, and handles modal dismissal & payment.failed events.
 */
export function RazorpayCheckoutButton({
  amountPaise,
  currency = "INR",
  receipt,
  name = "HSCBT",
  description,
  prefill,
  notes,
  buttonLabel,
  busyLabel = "Opening Razorpay Checkout...",
  disabled = false,
  className = "",
  onPaymentSuccess,
  onPaymentError,
}: RazorpayCheckoutButtonProps) {
  const [busy, setBusy] = React.useState(false);
  const [localError, setLocalError] = React.useState<string | null>(null);

  const reportError = (msg: string) => {
    setLocalError(msg);
    onPaymentError?.(msg);
  };

  const handlePayClick = async () => {
    setLocalError(null);

    if (!Number.isFinite(amountPaise) || amountPaise < 100) {
      reportError("Minimum payable amount is ₹1 (100 paise).");
      return;
    }

    setBusy(true);
    try {
      const scriptReady = await loadRazorpayCheckoutScript();
      if (!scriptReady || !window.Razorpay) {
        reportError("Unable to load Razorpay Checkout script. Check your internet connection.");
        setBusy(false);
        return;
      }

      const { res: orderRes, data: orderJson } = await postJsonWithRetry("/api/create-order", {
        amount: Math.round(amountPaise),
        currency,
        receipt,
        notes,
      });
      if (!orderRes.ok || !orderJson || !orderJson.order_id) {
        const msg =
          orderJson && typeof orderJson.error === "string"
            ? orderJson.error
            : `Unable to create Razorpay order (HTTP ${orderRes.status}).`;
        reportError(msg);
        setBusy(false);
        return;
      }

      const checkoutKey =
        (typeof orderJson.key_id === "string" && orderJson.key_id.trim()) ||
        process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID?.trim();
      if (!checkoutKey) {
        reportError("Razorpay public key (RAZORPAY_KEY_ID) is not configured.");
        setBusy(false);
        return;
      }

      const rzp = new window.Razorpay({
        key: checkoutKey,
        amount: Number(orderJson.amount),
        currency: String(orderJson.currency || currency),
        name,
        description,
        order_id: String(orderJson.order_id),
        prefill,
        notes,
        theme: { color: "#194350" },
        modal: {
          ondismiss: () => {
            setBusy(false);
            reportError("Payment cancelled. Checkout modal was dismissed before completion.");
          },
        },
        handler: async (response: RazorpaySuccessResponse) => {
          try {
            const { res: verifyRes, data: verifyJson } = await postJsonWithRetry(
              "/api/verify-payment",
              {
                razorpay_order_id: response.razorpay_order_id,
                razorpay_payment_id: response.razorpay_payment_id,
                razorpay_signature: response.razorpay_signature,
              }
            );
            if (!verifyRes.ok || !verifyJson || !verifyJson.verified) {
              const msg =
                verifyJson && typeof verifyJson.error === "string"
                  ? verifyJson.error
                  : `Payment verification failed (HTTP ${verifyRes.status}). Payment not confirmed.`;
              reportError(msg);
              return;
            }
            await onPaymentSuccess(response);
          } catch {
            reportError("Network error while verifying Razorpay payment signature.");
          } finally {
            setBusy(false);
          }
        },
      });

      rzp.on("payment.failed", (failedEvent: RazorpayFailureEvent) => {
        setBusy(false);
        const reason =
          failedEvent.error?.description ||
          failedEvent.error?.reason ||
          "Payment failed inside Razorpay Checkout.";
        reportError(reason);
      });

      rzp.open();
    } catch (err) {
      const detail = err instanceof Error && err.message ? ` (${err.message})` : "";
      reportError(`Unable to initialize Razorpay Checkout${detail}.`);
      setBusy(false);
    }
  };

  return (
    <div className="space-y-2">
      <button
        type="button"
        onClick={handlePayClick}
        disabled={disabled || busy}
        className={`inline-flex items-center justify-center gap-2 rounded-full bg-[#194350] px-6 py-3 text-sm font-semibold text-white shadow-sm hover:bg-[#12323c] disabled:opacity-50 transition-colors cursor-pointer ${className}`}
      >
        {busy ? (
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
        ) : (
          <CreditCard className="h-4 w-4" aria-hidden="true" />
        )}
        <span>{busy ? busyLabel : buttonLabel}</span>
      </button>

      {!onPaymentError && localError ? (
        <p
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700"
        >
          {localError}
        </p>
      ) : null}
    </div>
  );
}
