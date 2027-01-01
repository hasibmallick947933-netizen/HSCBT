import type { OrgPaymentStatus, SubscriptionStatus } from "@/models/Organization";

export const MONTHLY_SUBSCRIPTION_INR = 1000;
export const SUBSCRIPTION_PERIOD_DAYS = 30;

export type SubscriptionPlanId = "M1_30" | "M1_50" | "M2_50" | "M3_50" | string;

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

export const SUBSCRIPTION_PLAN_ID_REGEX = /^M([1-9]|[12][0-9]|3[0-6])_(30|50)$|^M[1-3]_100$/;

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

export function calculateSubscriptionPlan(
  durationMonthsInput: number,
  capacityInput: 30 | 50
): SubscriptionTier {
  const months = Math.max(1, Math.min(36, Math.floor(durationMonthsInput || 1)));
  const capacity: 30 | 50 = capacityInput === 50 ? 50 : 30;

  if (capacity === 30) {
    if (months === 1) return SUBSCRIPTION_TIERS[0];
    return {
      id: `M${months}_30`,
      name: `Custom Plan — ${months} Months (Up to 30 Students)`,
      shortLabel: `${months} Months · Up to 30 students`,
      amountInr: 1000 * months,
      durationMonths: months,
      durationDays: months * 30,
      maxStudents: 30,
    };
  }

  if (months === 1) return SUBSCRIPTION_TIERS[1];
  if (months === 2) return SUBSCRIPTION_TIERS[2];
  if (months === 3) return SUBSCRIPTION_TIERS[3];

  return {
    id: `M${months}_50`,
    name: `Multi-Month Plan — ${months} Months (Up to 50 Students)`,
    shortLabel: `${months} Months · Up to 50 students`,
    amountInr: 1500 * months - 500,
    durationMonths: months,
    durationDays: months * 30,
    maxStudents: 50,
    badge: "₹500 Off",
  };
}

export function getSubscriptionTier(
  planId?: string | null,
  fallbackMaxCapacity?: number
): SubscriptionTier {
  if (planId) {
    const exact = SUBSCRIPTION_TIERS.find((t) => t.id === planId);
    if (exact) return exact;
    const dynamicMatch = /^M(\d+)_(30|50)$/.exec(planId);
    if (dynamicMatch) {
      const m = Number(dynamicMatch[1]);
      const cap = Number(dynamicMatch[2]) as 30 | 50;
      if (m >= 1 && m <= 36) {
        return calculateSubscriptionPlan(m, cap);
      }
    }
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
