"use client";

import * as React from "react";
import { CreditCard, Search, ShieldCheck, IndianRupee, Building2, CalendarDays } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/input";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { formatDateTimeIST } from "@/lib/utils";

interface PaymentOrg {
  _id: string;
  name: string;
  orgCode: string;
  adminCode?: string;
  type?: "COACHING_CENTRE" | "PRIVATE_TUTOR";
  ownerName?: string;
  email?: string;
  maxStudentCapacity: number;
  paymentStatus: "PAID" | "UNPAID" | "TRIAL";
  subscriptionPlan?: string;
  subscriptionStatus?: string;
  subscriptionAmountInr?: number;
  subscriptionStartDate?: string;
  subscriptionExpiryDate?: string;
  planPlaceholder: string;
  paymentReference?: string;
}

interface PaymentLog {
  _id: string;
  planName: string;
  amountInr?: number;
  billingCycle?: string;
  assignedCapacity: number;
  status: string;
  periodStart?: string;
  periodEnd?: string;
  paymentReference?: string;
  gatewayProvider?: string;
  gatewayOrderId?: string;
  gatewayPaymentId?: string;
  paymentMethodPlaceholder: string;
  notes?: string;
  recordedAt: string;
  organizationId?: {
    _id?: string;
    name?: string;
    orgCode?: string;
    type?: "COACHING_CENTRE" | "PRIVATE_TUTOR";
    ownerName?: string;
    email?: string;
    phone?: string;
    subscriptionPlan?: string;
  };
}

interface PlanBreakdownItem {
  planId: string;
  planName: string;
  amountInr: number;
  durationMonths: number;
  maxStudents: number;
  transactionsCount: number;
  organizationsCount: number;
  totalCollectedInr: number;
}

interface RazorpaySummary {
  totalTransactions: number;
  uniqueOrganizations: number;
  totalRevenueInr: number;
  planBreakdown: PlanBreakdownItem[];
}

export default function OwnerPaymentsPage() {
  const [orgs, setOrgs] = React.useState<PaymentOrg[]>([]);
  const [records, setRecords] = React.useState<PaymentLog[]>([]);
  const [razorpayRecords, setRazorpayRecords] = React.useState<PaymentLog[]>([]);
  const [razorpaySummary, setRazorpaySummary] = React.useState<RazorpaySummary | null>(null);
  const [rzpPlanFilter, setRzpPlanFilter] = React.useState<string>("ALL");
  const [rzpTypeFilter, setRzpTypeFilter] = React.useState<string>("ALL");
  const [rzpSearch, setRzpSearch] = React.useState("");
  const [selectedOrg, setSelectedOrg] = React.useState<PaymentOrg | null>(null);
  const [status, setStatus] = React.useState<"PAID" | "UNPAID" | "TRIAL">("PAID");
  const [capacity, setCapacity] = React.useState(50);
  const [planName, setPlanName] = React.useState("");
  const [refCode, setRefCode] = React.useState("");
  const [msg, setMsg] = React.useState<string | null>(null);

  const load = React.useCallback(async () => {
    const res = await fetch("/api/owner/payments", { cache: "no-store" });
    const json = await res.json();
    setOrgs(json.organizations ?? []);
    setRecords(json.records ?? []);
    setRazorpayRecords(json.razorpayRecords ?? []);
    setRazorpaySummary(json.razorpaySummary ?? null);
  }, []);

  const filteredRazorpayRecords = React.useMemo(() => {
    const q = rzpSearch.trim().toLowerCase();
    return razorpayRecords.filter((r) => {
      if (rzpTypeFilter !== "ALL" && r.organizationId?.type !== rzpTypeFilter) {
        return false;
      }
      if (rzpPlanFilter !== "ALL") {
        if (rzpPlanFilter === "CUSTOM_MULTI") {
          const presetPlans = (razorpaySummary?.planBreakdown ?? []).filter(
            (p) => p.planId !== "CUSTOM_MULTI"
          );
          const matchesAnyPreset = presetPlans.some((p) => {
            if (r.planName && r.planName === p.planName) return true;
            if (typeof r.amountInr === "number" && r.amountInr === p.amountInr) {
              return p.maxStudents === 30
                ? !r.assignedCapacity || r.assignedCapacity <= 30
                : !r.assignedCapacity || r.assignedCapacity > 30;
            }
            return false;
          });
          if (matchesAnyPreset) return false;
        } else {
          const selectedTier = razorpaySummary?.planBreakdown.find(
            (p) => p.planId === rzpPlanFilter
          );
          if (selectedTier) {
            const matchesPlan =
              (r.planName && r.planName === selectedTier.planName) ||
              (typeof r.amountInr === "number" &&
                r.amountInr === selectedTier.amountInr &&
                (selectedTier.maxStudents === 30
                  ? !r.assignedCapacity || r.assignedCapacity <= 30
                  : !r.assignedCapacity || r.assignedCapacity > 30));
            if (!matchesPlan) return false;
          }
        }
      }
      if (!q) return true;
      return [
        r.organizationId?.name,
        r.organizationId?.orgCode,
        r.organizationId?.ownerName,
        r.organizationId?.email,
        r.planName,
        r.gatewayPaymentId,
        r.gatewayOrderId,
        r.paymentReference,
      ]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(q));
    });
  }, [razorpayRecords, razorpaySummary, rzpPlanFilter, rzpTypeFilter, rzpSearch]);

  React.useEffect(() => {
    load();
  }, [load]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedOrg) return;
    const res = await fetch("/api/owner/payments", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        organizationId: selectedOrg._id,
        status,
        assignedCapacity: Number(capacity),
        planName,
        paymentReference: refCode,
      }),
    });
    if (res.ok) {
      setMsg(`Updated payment & capacity record for ${selectedOrg.name}.`);
      setSelectedOrg(null);
      load();
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-bold text-navy-900">
          <CreditCard className="h-6 w-6 text-blue-600" aria-hidden="true" />
          Subscriptions &amp; Payment History
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Monitor SaaS plans (₹1,000–₹3,000), start/expiry dates, student capacities, and Razorpay payment records.
        </p>
      </div>

      {msg ? (
        <div role="status" className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          {msg}
        </div>
      ) : null}

      <Card className="border-emerald-200/80">
        <CardHeader className="space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <CardTitle className="flex items-center gap-2 text-navy-900">
                <ShieldCheck className="h-5 w-5 text-emerald-600" aria-hidden="true" />
                Razorpay Online Payments (By Plan)
              </CardTitle>
              <p className="mt-1 text-xs text-slate-600">
                Coaching Centres and Private Tuition Teachers who paid online through Razorpay, grouped by plan, amount, and transaction ID.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-right">
                <p className="text-[11px] font-medium uppercase tracking-wide text-emerald-700">
                  Total Razorpay Collected
                </p>
                <p className="flex items-center justify-end gap-0.5 text-lg font-bold text-emerald-900">
                  <IndianRupee className="h-4 w-4" aria-hidden="true" />
                  {(razorpaySummary?.totalRevenueInr ?? 0).toLocaleString("en-IN")}
                </p>
              </div>
              <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-right">
                <p className="text-[11px] font-medium uppercase tracking-wide text-slate-500">
                  Online Paid Orgs / Txns
                </p>
                <p className="text-lg font-bold text-navy-900">
                  {razorpaySummary?.uniqueOrganizations ?? 0}{" "}
                  <span className="text-xs font-medium text-slate-500">
                    ({razorpaySummary?.totalTransactions ?? 0} txns)
                  </span>
                </p>
              </div>
            </div>
          </div>

          {/* Plan breakdown pills (clickable filter) */}
          <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
            <button
              type="button"
              onClick={() => setRzpPlanFilter("ALL")}
              className={`rounded-xl border p-3 text-left transition-colors ${
                rzpPlanFilter === "ALL"
                  ? "border-navy-600 bg-navy-50/70"
                  : "border-slate-200 bg-white hover:bg-slate-50"
              }`}
            >
              <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                All Razorpay Plans
              </div>
              <div className="mt-1 text-base font-bold text-navy-900">
                {razorpaySummary?.totalTransactions ?? 0} Payments
              </div>
              <div className="text-xs text-slate-600">
                ₹{(razorpaySummary?.totalRevenueInr ?? 0).toLocaleString("en-IN")} total
              </div>
            </button>
            {(razorpaySummary?.planBreakdown ?? []).map((plan) => (
              <button
                key={plan.planId}
                type="button"
                onClick={() =>
                  setRzpPlanFilter((cur) => (cur === plan.planId ? "ALL" : plan.planId))
                }
                className={`rounded-xl border p-3 text-left transition-colors ${
                  rzpPlanFilter === plan.planId
                    ? "border-emerald-600 bg-emerald-50/80"
                    : "border-slate-200 bg-white hover:bg-slate-50"
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="text-xs font-bold text-navy-900">
                    {plan.planId === "CUSTOM_MULTI"
                      ? "Custom 4+ Mos"
                      : `₹${plan.amountInr.toLocaleString("en-IN")}`}
                  </span>
                  <Badge variant={plan.transactionsCount > 0 ? "success" : "neutral"}>
                    {plan.planId === "CUSTOM_MULTI"
                      ? "30 / 50 Cap"
                      : `${plan.durationMonths} ${plan.durationMonths === 1 ? "Mo" : "Mos"} · ${plan.maxStudents} Cap`}
                  </Badge>
                </div>
                <div className="mt-1 truncate text-[11px] text-slate-500">{plan.planName}</div>
                <div className="mt-1 text-xs font-semibold text-emerald-800">
                  {plan.organizationsCount} paid ({plan.transactionsCount} txns · ₹
                  {plan.totalCollectedInr.toLocaleString("en-IN")})
                </div>
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="relative min-w-[220px] flex-1">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <Input
                value={rzpSearch}
                onChange={(e) => setRzpSearch(e.target.value)}
                placeholder="Search by org, teacher, email, pay_..., order_..."
                className="pl-9"
              />
            </div>
            <Select
              aria-label="Filter Razorpay payments by organization type"
              value={rzpTypeFilter}
              onChange={(e) => setRzpTypeFilter(e.target.value)}
              className="w-48"
            >
              <option value="ALL">All Types</option>
              <option value="COACHING_CENTRE">Coaching Centres</option>
              <option value="PRIVATE_TUTOR">Private Tutors</option>
            </Select>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          <div tabIndex={0} role="region" aria-label="Razorpay online payments table" className="table-region">
            <table className="text-left text-xs sm:text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  <th scope="col" className="px-4 py-3">Organization / Tutor</th>
                  <th scope="col" className="px-4 py-3">Plan Purchased</th>
                  <th scope="col" className="px-4 py-3">Amount &amp; Cap</th>
                  <th scope="col" className="px-4 py-3">Razorpay Payment &amp; Order ID</th>
                  <th scope="col" className="px-4 py-3">Validity Window</th>
                  <th scope="col" className="px-4 py-3">Paid On</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredRazorpayRecords.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-8 text-center text-sm text-slate-500">
                      No Razorpay online transactions match your current filters yet.
                    </td>
                  </tr>
                ) : (
                  filteredRazorpayRecords.map((r) => (
                    <tr key={r._id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-1.5 font-semibold text-navy-900">
                          <Building2 className="h-3.5 w-3.5 text-slate-400 shrink-0" aria-hidden="true" />
                          <span>{r.organizationId?.name ?? "Organization"}</span>
                        </div>
                        <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500">
                          <span className="font-mono">{r.organizationId?.orgCode ?? "—"}</span>
                          {r.organizationId?.type ? (
                            <Badge variant={r.organizationId.type === "COACHING_CENTRE" ? "blue" : "warning"}>
                              {r.organizationId.type === "COACHING_CENTRE"
                                ? "Coaching Centre"
                                : "Private Tutor"}
                            </Badge>
                          ) : null}
                        </div>
                        {r.organizationId?.ownerName || r.organizationId?.email ? (
                          <div className="mt-0.5 text-[11px] text-slate-500">
                            {r.organizationId?.ownerName ?? ""}{" "}
                            {r.organizationId?.email ? `(${r.organizationId.email})` : ""}
                          </div>
                        ) : null}
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-medium text-slate-800">{r.planName}</div>
                        <div className="text-[11px] text-slate-500">
                          {r.billingCycle === "MONTHLY"
                            ? "1 Month"
                            : r.billingCycle?.replace("_MONTHS", " Months") ?? "Subscription"}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-bold text-emerald-700">
                          ₹{(r.amountInr ?? 0).toLocaleString("en-IN")}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          Up to {r.assignedCapacity} students
                        </div>
                      </td>
                      <td className="px-4 py-3 font-mono text-[11px] text-slate-700">
                        <div>
                          <span className="text-slate-400">Pay: </span>
                          {r.gatewayPaymentId || r.paymentReference || "—"}
                        </div>
                        {r.gatewayOrderId ? (
                          <div>
                            <span className="text-slate-400">Ord: </span>
                            {r.gatewayOrderId}
                          </div>
                        ) : null}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600">
                        {r.periodStart || r.periodEnd ? (
                          <div className="flex items-start gap-1">
                            <CalendarDays className="mt-0.5 h-3.5 w-3.5 text-slate-400 shrink-0" aria-hidden="true" />
                            <div>
                              <div>{r.periodStart ? formatDateTimeIST(r.periodStart) : "—"}</div>
                              <div className="text-[11px] text-slate-400">
                                to {r.periodEnd ? formatDateTimeIST(r.periodEnd) : "—"}
                              </div>
                            </div>
                          </div>
                        ) : (
                          "—"
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <Badge variant={r.status === "PAID" ? "success" : "warning"}>
                          {r.status} · Razorpay
                        </Badge>
                        <div className="mt-1 text-[11px] text-slate-500">
                          {formatDateTimeIST(r.recordedAt)}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Organization Payment &amp; Capacity Allocation</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <div tabIndex={0} role="region" aria-label="Organization payments table" className="table-region">
            <table className="text-left text-xs sm:text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  <th scope="col" className="px-4 py-3">Organization</th>
                  <th scope="col" className="px-4 py-3">Plan &amp; Fee</th>
                  <th scope="col" className="px-4 py-3">Capacity</th>
                  <th scope="col" className="px-4 py-3">Payment / Sub Status</th>
                  <th scope="col" className="px-4 py-3">Expiry / Ref</th>
                  <th scope="col" className="px-4 py-3 text-right">Update</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {orgs.map((o) => (
                  <tr key={o._id}>
                    <td className="px-4 py-3 font-semibold text-navy-900">
                      {o.name}{" "}
                      <span className="font-mono text-xs font-normal text-slate-500">
                        ({o.orgCode})
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      {o.planPlaceholder}
                      <div className="text-[11px] text-slate-500">
                        ₹{(o.subscriptionAmountInr ?? 1000).toLocaleString("en-IN")}
                      </div>
                    </td>
                    <td className="px-4 py-3 font-semibold">{o.maxStudentCapacity}</td>
                    <td className="px-4 py-3">
                      <Badge
                        variant={
                          o.paymentStatus === "PAID"
                            ? "success"
                            : o.paymentStatus === "UNPAID"
                            ? "danger"
                            : "warning"
                        }
                      >
                        {o.paymentStatus} &bull; {o.subscriptionStatus ?? "ACTIVE"}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-500">
                      <div>
                        {o.subscriptionExpiryDate
                          ? formatDateTimeIST(o.subscriptionExpiryDate)
                          : "—"}
                      </div>
                      <div className="text-[11px]">{o.paymentReference || "—"}</div>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          setSelectedOrg(o);
                          setStatus(o.paymentStatus);
                          setCapacity(o.maxStudentCapacity);
                          setPlanName(o.planPlaceholder);
                          setRefCode(o.paymentReference ?? "");
                        }}
                      >
                        Update
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Recorded Payment History</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          {records.map((r) => (
            <div
              key={r._id}
              className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 p-3 text-xs"
            >
              <div>
                <span className="font-semibold text-navy-900">
                  {r.organizationId?.name ?? "Organization"}
                </span>{" "}
                &bull; {r.planName} &bull; Capacity {r.assignedCapacity} &bull; Ref:{" "}
                {r.paymentReference || "None"}
              </div>
              <div className="flex items-center gap-2">
                <Badge variant={r.status === "PAID" ? "success" : "warning"}>
                  {r.status}
                </Badge>
                <span className="text-slate-400">{formatDateTimeIST(r.recordedAt)}</span>
              </div>
            </div>
          ))}
        </CardContent>
      </Card>

      <ModalDialog
        open={Boolean(selectedOrg)}
        onClose={() => setSelectedOrg(null)}
        title={`Update Payment & Capacity — ${selectedOrg?.name ?? ""}`}
        maxWidthClass="max-w-md"
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="pay-st" className="text-sm font-medium text-slate-800">
              Payment Status
            </label>
            <Select
              id="pay-st"
              value={status}
              onChange={(e) => setStatus(e.target.value as "PAID" | "UNPAID" | "TRIAL")}
            >
              <option value="PAID">Paid</option>
              <option value="UNPAID">Unpaid</option>
              <option value="TRIAL">Trial</option>
            </Select>
          </div>
          <div className="space-y-1.5">
            <label htmlFor="pay-cap" className="text-sm font-medium text-slate-800">
              Assigned Student Capacity
            </label>
            <Input
              id="pay-cap"
              type="number"
              min={1}
              value={capacity}
              onChange={(e) => setCapacity(Number(e.target.value))}
            />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="pay-plan" className="text-sm font-medium text-slate-800">
              Plan Placeholder Label
            </label>
            <Input
              id="pay-plan"
              value={planName}
              onChange={(e) => setPlanName(e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="pay-ref" className="text-sm font-medium text-slate-800">
              Payment Reference / UTR (Optional)
            </label>
            <Input
              id="pay-ref"
              value={refCode}
              onChange={(e) => setRefCode(e.target.value)}
              placeholder="e.g. UTR / Manual Verification ID"
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setSelectedOrg(null)}>
              Cancel
            </Button>
            <Button type="submit">Save Record</Button>
          </div>
        </form>
      </ModalDialog>
    </div>
  );
}
