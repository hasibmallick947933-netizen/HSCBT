"use client";

import * as React from "react";
import { Settings, CreditCard, KeyRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Select } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  RazorpayCheckoutButton,
  type RazorpaySuccessResponse,
} from "@/components/payments/razorpay-checkout-button";
import {
  SUBSCRIPTION_TIERS,
  calculateSubscriptionPlan,
  getSubscriptionTier,
  formatInr,
  type SubscriptionPlanId,
} from "@/lib/subscription";
import { formatDateTimeIST } from "@/lib/utils";

interface SubscriptionInfo {
  isActive: boolean;
  effectiveStatus: string;
  paymentStatus: string;
  amountInr: number;
  planId?: SubscriptionPlanId;
  planName: string;
  startDate?: string;
  expiryDate?: string;
  daysRemaining: number;
}

export default function OrgSettingsPage() {
  const [orgCode, setOrgCode] = React.useState("");
  const [adminCode, setAdminCode] = React.useState("");
  const [defaultPolicy, setDefaultPolicy] = React.useState("SUBMIT_AFTER_1");
  const [tagline, setTagline] = React.useState("");
  const [currentPassword, setCurrentPassword] = React.useState("");
  const [newPassword, setNewPassword] = React.useState("");
  const [subscription, setSubscription] = React.useState<SubscriptionInfo | null>(null);
  const [selectedPlanId, setSelectedPlanId] = React.useState<SubscriptionPlanId>("M1_30");
  const [activeStudentCount, setActiveStudentCount] = React.useState(0);
  const [useCustomDuration, setUseCustomDuration] = React.useState(false);
  const [customMonths, setCustomMonths] = React.useState(4);
  const [customCapacity, setCustomCapacity] = React.useState<30 | 50>(50);
  const [renewing, setRenewing] = React.useState(false);

  const selectedTier = React.useMemo(
    () => getSubscriptionTier(selectedPlanId),
    [selectedPlanId]
  );

  const applyCustomRenewal = (months: number, capacity: 30 | 50) => {
    const safeMonths = Math.max(1, Math.min(36, Math.floor(months || 1)));
    const safeCap: 30 | 50 = activeStudentCount > 30 ? 50 : capacity;
    const plan = calculateSubscriptionPlan(safeMonths, safeCap);
    setUseCustomDuration(true);
    setCustomMonths(safeMonths);
    setCustomCapacity(safeCap);
    setSelectedPlanId(plan.id);
  };
  const [msg, setMsg] = React.useState<string | null>(null);
  const [err, setErr] = React.useState<string | null>(null);

  const loadAll = React.useCallback(async () => {
    const [setRes, subRes] = await Promise.all([
      fetch("/api/org/settings", { cache: "no-store" }),
      fetch("/api/org/subscription/renew", { cache: "no-store" }),
    ]);
    if (setRes.ok) {
      const j = await setRes.json();
      if (j.organization) {
        setOrgCode(j.organization.orgCode ?? "");
        setAdminCode(j.organization.adminCode ?? "");
      }
      if (j.settings) {
        setDefaultPolicy(j.settings.defaultViolationPolicy ?? "SUBMIT_AFTER_1");
        setTagline(j.settings.tagline ?? "");
      }
      if (j.subscription) setSubscription(j.subscription);
    }
    if (subRes.ok) {
      const sj = await subRes.json();
      if (sj.subscription) {
        setSubscription(sj.subscription);
        if (sj.subscription.planId) {
          setSelectedPlanId(sj.subscription.planId);
        }
      }
      if (typeof sj.activeStudentCount === "number") {
        setActiveStudentCount(sj.activeStudentCount);
      }
    }
  }, []);

  React.useEffect(() => {
    loadAll();
  }, [loadAll]);

  const saveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(null);
    setErr(null);
    const res = await fetch("/api/org/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ defaultViolationPolicy: defaultPolicy, tagline }),
    });
    if (res.ok) setMsg("Organization preferences saved.");
    else setErr("Failed to save settings.");
  };

  const changePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(null);
    setErr(null);
    const res = await fetch("/api/auth/change-password", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ currentPassword, newPassword }),
    });
    const json = await res.json();
    if (res.ok) {
      setMsg("Admin password updated successfully.");
      setCurrentPassword("");
      setNewPassword("");
    } else setErr(json.error || "Failed to update password.");
  };

  const handleRazorpayRenewalSuccess = async (rzpResponse: RazorpaySuccessResponse) => {
    setRenewing(true);
    setMsg(null);
    setErr(null);
    try {
      const res = await fetch("/api/org/subscription/renew", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          planId: selectedTier.id,
          razorpay_order_id: rzpResponse.razorpay_order_id,
          razorpay_payment_id: rzpResponse.razorpay_payment_id,
          razorpay_signature: rzpResponse.razorpay_signature,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setErr(json.error || "Renewal payment verification failed.");
        return;
      }
      setMsg(
        `Subscription renewed via Razorpay: ${selectedTier.name} (${formatInr(selectedTier.amountInr)})!`
      );
      loadAll();
    } finally {
      setRenewing(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="flex items-center gap-2 text-2xl font-bold text-navy-900">
          <Settings className="h-6 w-6 text-blue-600" aria-hidden="true" />
          Organization Settings &amp; Subscription
        </h1>
        <div className="flex flex-wrap gap-2 text-xs">
          {orgCode ? (
            <span className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-mono font-semibold text-navy-900">
              Org Code: {orgCode}
            </span>
          ) : null}
          {adminCode ? (
            <span className="rounded-lg border border-blue-200 bg-blue-50 px-3 py-1.5 font-mono font-semibold text-blue-900">
              Permanent Admin ID: {adminCode}
            </span>
          ) : null}
        </div>
      </div>

      {msg ? (
        <div role="status" className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          {msg}
        </div>
      ) : null}
      {err ? (
        <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          {err}
        </div>
      ) : null}

      {/* Monthly Subscription Section */}
      {subscription ? (
        <Card className={subscription.isActive ? "border-emerald-200" : "border-red-300"}>
          <CardHeader>
            <CardTitle className="flex items-center justify-between gap-2">
              <span className="flex items-center gap-2">
                <CreditCard className="h-5 w-5 text-blue-600" aria-hidden="true" />
                SaaS Subscription ({formatInr(subscription.amountInr)})
              </span>
              <Badge variant={subscription.isActive ? "success" : "danger"}>
                {subscription.effectiveStatus}
              </Badge>
            </CardTitle>
          </CardHeader>
          <CardContent className="grid gap-6 lg:grid-cols-2">
            <div className="space-y-2 text-xs sm:text-sm text-slate-700">
              <p>
                Plan: <strong>{subscription.planName}</strong>
              </p>
              <p>
                Payment Status: <strong>{subscription.paymentStatus}</strong>
              </p>
              <p>
                Start Date:{" "}
                <strong>
                  {subscription.startDate ? formatDateTimeIST(subscription.startDate) : "—"}
                </strong>
              </p>
              <p>
                Expiry Date:{" "}
                <strong>
                  {subscription.expiryDate ? formatDateTimeIST(subscription.expiryDate) : "—"}
                </strong>{" "}
                ({subscription.daysRemaining} days remaining)
              </p>
              {!subscription.isActive ? (
                <p className="rounded-lg bg-red-50 border border-red-200 p-2.5 text-xs text-red-800">
                  Subscription expired. Creating examinations, adding questions, and enrolling
                  new students are disabled until renewed. Existing records remain safe.
                </p>
              ) : null}
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-3">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-navy-900">
                  Extend / Upgrade Subscription
                </span>
                <span className="font-mono text-slate-500">RAZORPAY</span>
              </div>
              <div className="grid gap-2 sm:grid-cols-2">
                {SUBSCRIPTION_TIERS.map((tier) => {
                  const active = !useCustomDuration && selectedPlanId === tier.id;
                  const tooSmall = activeStudentCount > tier.maxStudents;
                  return (
                    <button
                      key={tier.id}
                      type="button"
                      disabled={tooSmall}
                      onClick={() => {
                        setUseCustomDuration(false);
                        setSelectedPlanId(tier.id);
                      }}
                      className={`rounded-lg border p-2.5 text-left text-xs transition-colors ${
                        active
                          ? "border-blue-600 bg-blue-50 ring-1 ring-blue-600"
                          : "border-slate-200 bg-white hover:border-slate-300"
                      } disabled:opacity-45 disabled:cursor-not-allowed`}
                    >
                      <div className="flex items-center justify-between gap-1 font-bold text-navy-900">
                        <span>{formatInr(tier.amountInr)}</span>
                        {tier.badge ? (
                          <span className="rounded bg-emerald-100 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-800">
                            {tier.badge}
                          </span>
                        ) : null}
                      </div>
                      <p className="mt-0.5 font-medium text-slate-700">
                        {tier.durationMonths} {tier.durationMonths === 1 ? "month" : "months"} ({tier.durationDays}d)
                      </p>
                      <p className="text-[11px] text-slate-500">
                        Up to {tier.maxStudents} students
                      </p>
                    </button>
                  );
                })}
              </div>

              {/* Multi-Month Custom Renewal (4, 5, 6, 7+ months) */}
              <div
                className={`rounded-lg border p-3 text-xs space-y-2.5 ${
                  useCustomDuration
                    ? "border-blue-600 bg-blue-50/70 ring-1 ring-blue-600"
                    : "border-slate-200 bg-white"
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="font-semibold text-navy-900">
                      Custom Multi-Month Plan (4, 5, 6, 7+ Months)
                    </p>
                    <p className="text-[11px] text-slate-500">
                      30 cap: ₹1,000 × mos &bull; 50 cap (4+ mos): ₹1,500 × mos − ₹500
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      if (useCustomDuration) {
                        setUseCustomDuration(false);
                        setSelectedPlanId(activeStudentCount > 30 ? "M1_50" : "M1_30");
                      } else {
                        applyCustomRenewal(customMonths, activeStudentCount > 30 ? 50 : customCapacity);
                      }
                    }}
                    className={`rounded-full px-2.5 py-1 text-[11px] font-semibold border ${
                      useCustomDuration
                        ? "border-blue-600 bg-blue-600 text-white"
                        : "border-slate-300 bg-slate-50 text-slate-700 hover:bg-slate-100"
                    }`}
                  >
                    {useCustomDuration ? "Custom Active" : "Select 4+ Mos"}
                  </button>
                </div>

                {useCustomDuration ? (
                  <div className="space-y-2 pt-1">
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        disabled={activeStudentCount > 30}
                        onClick={() => applyCustomRenewal(customMonths, 30)}
                        className={`rounded border px-2 py-1.5 font-semibold ${
                          customCapacity === 30
                            ? "border-blue-600 bg-blue-600 text-white"
                            : "border-slate-200 bg-white text-slate-700"
                        } disabled:opacity-45 disabled:cursor-not-allowed`}
                      >
                        30 Students (₹1,000/mo)
                      </button>
                      <button
                        type="button"
                        onClick={() => applyCustomRenewal(customMonths, 50)}
                        className={`rounded border px-2 py-1.5 font-semibold ${
                          customCapacity === 50
                            ? "border-blue-600 bg-blue-600 text-white"
                            : "border-slate-200 bg-white text-slate-700"
                        }`}
                      >
                        50 Students
                      </button>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {[4, 5, 6, 7, 12].map((m) => (
                        <button
                          key={m}
                          type="button"
                          onClick={() => applyCustomRenewal(m, customCapacity)}
                          className={`rounded border px-2 py-1 font-semibold ${
                            customMonths === m
                              ? "border-blue-600 bg-blue-600 text-white"
                              : "border-slate-200 bg-white text-slate-700"
                          }`}
                        >
                          {m}m
                        </button>
                      ))}
                      <Input
                        type="number"
                        aria-label="Custom months"
                        min={1}
                        max={36}
                        value={customMonths}
                        onChange={(e) => applyCustomRenewal(Number(e.target.value), customCapacity)}
                        className="h-7 w-16 bg-white px-2 text-xs font-bold"
                      />
                      <span className="ml-auto font-bold text-navy-900">
                        {formatInr(selectedTier.amountInr)} ({selectedTier.durationDays}d)
                      </span>
                    </div>
                  </div>
                ) : null}
              </div>
              <RazorpayCheckoutButton
                amountPaise={selectedTier.amountInr * 100}
                receipt={`ren_${orgCode || "org"}_${Date.now()}`.slice(0, 40)}
                description={`HSCBT ${selectedTier.name}`}
                notes={{
                  orgCode: orgCode || "ORG",
                  planId: selectedTier.id,
                  purpose: "MONTHLY_RENEWAL",
                }}
                buttonLabel={`Pay ${formatInr(selectedTier.amountInr)} & Renew (+${selectedTier.durationDays} days)`}
                busyLabel={renewing ? "Updating Subscription..." : "Opening Razorpay Checkout..."}
                disabled={renewing}
                className="w-full rounded-lg"
                onPaymentSuccess={handleRazorpayRenewalSuccess}
                onPaymentError={(message) => setErr(message)}
              />
            </div>
          </CardContent>
        </Card>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Default Examination Preferences</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={saveSettings} className="space-y-4">
              <div className="space-y-1">
                <label className="text-sm font-medium">Default Anti-Cheating Policy</label>
                <Select
                  value={defaultPolicy}
                  onChange={(e) => setDefaultPolicy(e.target.value)}
                >
                  <option value="SUBMIT_AFTER_1">Strict: Auto-submit on 1st violation</option>
                  <option value="SUBMIT_AFTER_2">Auto-submit on 2nd violation</option>
                  <option value="SUBMIT_AFTER_3">Auto-submit on 3rd violation</option>
                  <option value="WARNING_ONLY">Warning only</option>
                </Select>
              </div>
              <div className="space-y-1">
                <label className="text-sm font-medium">Organization Tagline</label>
                <Input value={tagline} onChange={(e) => setTagline(e.target.value)} />
              </div>
              <Button type="submit">Save Preferences</Button>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <KeyRound className="h-4 w-4 text-blue-600" aria-hidden="true" />
              Change Admin Password
            </CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={changePassword} className="space-y-4">
              <Input
                type="password"
                required
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                placeholder="Current / temporary password"
              />
              <Input
                type="password"
                required
                minLength={6}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="New password (min 6 chars)"
              />
              <Button type="submit">Update Password</Button>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
