"use client";

import * as React from "react";
import { CreditCard } from "lucide-react";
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
  maxStudentCapacity: number;
  paymentStatus: "PAID" | "UNPAID" | "TRIAL";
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
  assignedCapacity: number;
  status: string;
  paymentReference?: string;
  gatewayProvider?: string;
  paymentMethodPlaceholder: string;
  recordedAt: string;
  organizationId?: { name?: string; orgCode?: string };
}

export default function OwnerPaymentsPage() {
  const [orgs, setOrgs] = React.useState<PaymentOrg[]>([]);
  const [records, setRecords] = React.useState<PaymentLog[]>([]);
  const [selectedOrg, setSelectedOrg] = React.useState<PaymentOrg | null>(null);
  const [status, setStatus] = React.useState<"PAID" | "UNPAID" | "TRIAL">("PAID");
  const [capacity, setCapacity] = React.useState(100);
  const [planName, setPlanName] = React.useState("");
  const [refCode, setRefCode] = React.useState("");
  const [msg, setMsg] = React.useState<string | null>(null);

  const load = React.useCallback(async () => {
    const res = await fetch("/api/owner/payments", { cache: "no-store" });
    const json = await res.json();
    setOrgs(json.organizations ?? []);
    setRecords(json.records ?? []);
  }, []);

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
          Subscriptions &amp; Payment History (₹1,000 / Month)
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Monitor ₹1,000/month SaaS subscriptions, start/expiry dates, student capacities, and modular gateway payment records.
        </p>
      </div>

      {msg ? (
        <div role="status" className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          {msg}
        </div>
      ) : null}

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
                  <th scope="col" className="px-4 py-3">Plan (₹1,000/mo)</th>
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
                        ₹{o.subscriptionAmountInr ?? 1000}/mo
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
