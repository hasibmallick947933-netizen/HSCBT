import type { OrgPaymentStatus, SubscriptionStatus } from "@/models/Organization";

export const MONTHLY_SUBSCRIPTION_INR = 1000;
export const SUBSCRIPTION_PERIOD_DAYS = 30;

export interface SubscriptionSnapshot {
  isActive: boolean;
  effectiveStatus: SubscriptionStatus;
  paymentStatus: OrgPaymentStatus;
  amountInr: number;
  planName: string;
  startDate?: string;
  expiryDate?: string;
  daysRemaining: number;
}

export function addDays(date: Date, days: number): Date {
  return new Date(date.getTime() + days * 24 * 60 * 60 * 1000);
}

export function computeSubscriptionSnapshot(org: {
  paymentStatus?: OrgPaymentStatus;
  subscriptionPlan?: string;
  subscriptionAmountInr?: number;
  subscriptionStatus?: SubscriptionStatus;
  subscriptionStartDate?: Date | string;
  subscriptionExpiryDate?: Date | string;
  planPlaceholder?: string;
}): SubscriptionSnapshot {
  const now = new Date();
  const amountInr = org.subscriptionAmountInr ?? MONTHLY_SUBSCRIPTION_INR;
  const planName = org.planPlaceholder || "Monthly SaaS Plan (₹1,000/month)";
  const paymentStatus: OrgPaymentStatus = org.paymentStatus ?? "UNPAID";

  const start = org.subscriptionStartDate ? new Date(org.subscriptionStartDate) : undefined;
  const expiry = org.subscriptionExpiryDate ? new Date(org.subscriptionExpiryDate) : undefined;

  let effectiveStatus: SubscriptionStatus = org.subscriptionStatus ?? "ACTIVE";

  if (paymentStatus === "UNPAID" && effectiveStatus === "ACTIVE") {
    effectiveStatus = "EXPIRED";
  }

  if (effectiveStatus === "ACTIVE" && expiry && expiry.getTime() <= now.getTime()) {
    effectiveStatus = "EXPIRED";
  }

  const isActive =
    effectiveStatus === "ACTIVE" &&
    paymentStatus !== "UNPAID" &&
    (!expiry || expiry.getTime() > now.getTime());

  const daysRemaining = expiry
    ? Math.max(0, Math.ceil((expiry.getTime() - now.getTime()) / (24 * 60 * 60 * 1000)))
    : isActive
    ? SUBSCRIPTION_PERIOD_DAYS
    : 0;

  return {
    isActive,
    effectiveStatus,
    paymentStatus,
    amountInr,
    planName,
    startDate: start?.toISOString(),
    expiryDate: expiry?.toISOString(),
    daysRemaining,
  };
}
