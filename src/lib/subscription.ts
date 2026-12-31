import type { OrgPaymentStatus, SubscriptionStatus } from "@/models/Organization";

export const MONTHLY_SUBSCRIPTION_INR = 1000;
export const SUBSCRIPTION_PERIOD_DAYS = 30;

export type SubscriptionPlanId = "M1_30" | "M1_50" | "M2_50" | "M3_50";

export interface SubscriptionTier {
  id: SubscriptionPlanId;
  name: string;
  shortLabel: string;
  amountInr: number;
  durationMonths: number;
  durationDays: number;
  maxStudents: number;
  badge?: string;
}

export const DEFAULT_SUBSCRIPTION_TIER_ID: SubscriptionPlanId = "M1_30";

export const SUBSCRIPTION_TIERS: readonly SubscriptionTier[] = [
  {
    id: "M1_30",
    name: "Starter Plan — 1 Month (Up to 30 Students)",
    shortLabel: "1 Month · Up to 30 students",
    amountInr: 1000,
    durationMonths: 1,
    durationDays: 30,
    maxStudents: 30,
  },
  {
    id: "M1_50",
    name: "Standard Plan — 1 Month (Up to 50 Students)",
    shortLabel: "1 Month · Up to 50 students",
    amountInr: 1500,
    durationMonths: 1,
    durationDays: 30,
    maxStudents: 50,
  },
  {
    id: "M2_50",
    name: "Pro Plan — 2 Months (Up to 50 Students)",
    shortLabel: "2 Months · Up to 50 students",
    amountInr: 2399,
    durationMonths: 2,
    durationDays: 60,
    maxStudents: 50,
    badge: "Save ₹601",
  },
  {
    id: "M3_50",
    name: "Quarterly Plan — 3 Months (Up to 50 Students)",
    shortLabel: "3 Months · Up to 50 students",
    amountInr: 3000,
    durationMonths: 3,
    durationDays: 90,
    maxStudents: 50,
    badge: "Best Value",
  },
] as const;

export function getSubscriptionTier(
  planId?: string | null,
  fallbackMaxCapacity?: number
): SubscriptionTier {
  if (planId) {
    const exact = SUBSCRIPTION_TIERS.find((t) => t.id === planId);
    if (exact) return exact;
    if (planId === "M1_100") return SUBSCRIPTION_TIERS[1];
    if (planId === "M2_100") return SUBSCRIPTION_TIERS[2];
    if (planId === "M3_100") return SUBSCRIPTION_TIERS[3];
    if (planId === "MONTHLY_1000") {
      return fallbackMaxCapacity && fallbackMaxCapacity > 30
        ? SUBSCRIPTION_TIERS[1]
        : SUBSCRIPTION_TIERS[0];
    }
  }
  if (fallbackMaxCapacity && fallbackMaxCapacity > 30) {
    return SUBSCRIPTION_TIERS[1];
  }
  return SUBSCRIPTION_TIERS[0];
}

export function recommendTierForStudentCount(count: number): SubscriptionTier {
  return count > 30 ? SUBSCRIPTION_TIERS[1] : SUBSCRIPTION_TIERS[0];
}

export function formatInr(amount: number): string {
  return `₹${amount.toLocaleString("en-IN")}`;
}

export interface SubscriptionSnapshot {
  isActive: boolean;
  effectiveStatus: SubscriptionStatus;
  paymentStatus: OrgPaymentStatus;
  amountInr: number;
  planId: SubscriptionPlanId;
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
  maxStudentCapacity?: number;
}): SubscriptionSnapshot {
  const now = new Date();
  const tier = getSubscriptionTier(org.subscriptionPlan, org.maxStudentCapacity);
  const amountInr = org.subscriptionAmountInr ?? tier.amountInr;
  const planName = org.planPlaceholder || tier.name;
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
    ? tier.durationDays
    : 0;

  return {
    isActive,
    effectiveStatus,
    paymentStatus,
    amountInr,
    planId: tier.id,
    planName,
    startDate: start?.toISOString(),
    expiryDate: expiry?.toISOString(),
    daysRemaining,
  };
}
