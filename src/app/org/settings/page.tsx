"use client";

import * as React from "react";
import { Settings, CreditCard, ShieldCheck, KeyRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Select } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { formatDateTimeIST } from "@/lib/utils";

interface SubscriptionInfo {
  isActive: boolean;
  effectiveStatus: string;
  paymentStatus: string;
  amountInr: number;
  planName: string;
  startDate?: string;
  expiryDate?: string;
  daysRemaining: number;
}

interface RenewalOrder {
  provider: string;
  orderId: string;
  amountInr: number;
  checkoutSignature: string;
}

export default function OrgSettingsPage() {
  const [orgCode, setOrgCode] = React.useState("");
  const [adminCode, setAdminCode] = React.useState("");
  const [defaultPolicy, setDefaultPolicy] = React.useState("SUBMIT_AFTER_1");
  const [tagline, setTagline] = React.useState("");
  const [currentPassword, setCurrentPassword] = React.useState("");
  const [newPassword, setNewPassword] = React.useState("");
  const [subscription, setSubscription] = React.useState<SubscriptionInfo | null>(null);
  const [renewalOrder, setRenewalOrder] = React.useState<RenewalOrder | null>(null);
  const [renewalRef, setRenewalRef] = React.useState("");
  const [renewing, setRenewing] = React.useState(false);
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
      if (sj.subscription) setSubscription(sj.subscription);
      if (sj.checkoutOrder) {
        setRenewalOrder(sj.checkoutOrder);
        setRenewalRef(`TXN-${sj.checkoutOrder.orderId.replace("ORD-", "")}`);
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

  const handleRenewSubscription = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!renewalOrder) return;
    setRenewing(true);
    setMsg(null);
    setErr(null);
    try {
      const res = await fetch("/api/org/subscription/renew", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orderId: renewalOrder.orderId,
          paymentId: renewalRef.trim(),
          checkoutSignature: renewalOrder.checkoutSignature,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setErr(json.error || "Renewal payment verification failed.");
        return;
      }
      setMsg("Monthly subscription renewed for 30 days (₹1,000/month)!");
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
                Monthly SaaS Subscription (₹1,000 / month)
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

            {renewalOrder ? (
              <form
                onSubmit={handleRenewSubscription}
                className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-3"
              >
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-navy-900">
                    Extend / Renew Subscription (+30 Days)
                  </span>
                  <span className="font-mono text-slate-500">{renewalOrder.provider}</span>
                </div>
                <div className="space-y-1">
                  <label htmlFor="renew-ref" className="text-xs font-medium text-slate-700">
                    Payment Reference ID (Order {renewalOrder.orderId})
                  </label>
                  <Input
                    id="renew-ref"
                    required
                    minLength={6}
                    value={renewalRef}
                    onChange={(e) => setRenewalRef(e.target.value)}
                  />
                </div>
                <Button type="submit" disabled={renewing} className="w-full">
                  <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                  {renewing ? "Processing Renewal..." : "Pay ₹1,000 & Renew Monthly Plan"}
                </Button>
              </form>
            ) : null}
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
