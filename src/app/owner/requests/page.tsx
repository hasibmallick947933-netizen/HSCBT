"use client";

import * as React from "react";
import { Inbox, CheckCircle2, XCircle, Copy, KeyRound } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { formatDateTimeIST } from "@/lib/utils";

interface PendingOrg {
  _id: string;
  orgCode: string;
  adminCode?: string;
  name: string;
  type: "COACHING_CENTRE" | "PRIVATE_TUTOR";
  ownerName: string;
  email: string;
  phone: string;
  address?: string;
  teachingExperience?: string;
  classesTaught?: string[];
  subjectsTaught?: string[];
  currentStudentCount?: number;
  maxStudentCapacity: number;
  status: string;
  paymentStatus: string;
  subscriptionStatus?: string;
  subscriptionAmountInr?: number;
  paymentReference?: string;
  createdAt: string;
}

export default function OwnerRequestsPage() {
  const [orgs, setOrgs] = React.useState<PendingOrg[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [busyId, setBusyId] = React.useState<string | null>(null);
  const [msg, setMsg] = React.useState<string | null>(null);
  const [issuedCreds, setIssuedCreds] = React.useState<{
    orgName: string;
    orgCode: string;
    adminId: string;
    temporaryPassword: string;
  } | null>(null);
  const [copied, setCopied] = React.useState(false);

  const load = React.useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/owner/organizations?status=PENDING&limit=50", {
        cache: "no-store",
      });
      const json = await res.json();
      setOrgs(json.organizations ?? []);
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    load();
  }, [load]);

  const handleApprove = async (org: PendingOrg) => {
    setBusyId(org._id);
    setMsg(null);
    try {
      const res = await fetch(`/api/owner/organizations/${org._id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "APPROVE_REGISTRATION" }),
      });
      const json = await res.json();
      if (res.ok) {
        setMsg(`Approved "${org.name}" and activated organization workspace.`);
        if (json.generatedCredentials) {
          setIssuedCreds({
            orgName: org.name,
            orgCode: org.orgCode,
            adminId: json.generatedCredentials.adminId,
            temporaryPassword: json.generatedCredentials.temporaryPassword,
          });
          setCopied(false);
        }
        load();
      }
    } finally {
      setBusyId(null);
    }
  };

  const handleReject = async (org: PendingOrg) => {
    setBusyId(org._id);
    setMsg(null);
    try {
      const res = await fetch(`/api/owner/organizations/${org._id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "REJECT_REGISTRATION",
          rejectionReason: "Rejected by Platform Owner",
        }),
      });
      if (res.ok) {
        setMsg(`Rejected registration for "${org.name}".`);
        load();
      }
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-bold text-navy-900">
          <Inbox className="h-6 w-6 text-blue-600" aria-hidden="true" />
          Organization Registration Requests
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Review registered coaching centres &amp; private teachers, verify subscription
          payments, and approve to issue permanent Admin IDs.
        </p>
      </div>

      {msg ? (
        <div
          role="status"
          className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800"
        >
          {msg}
        </div>
      ) : null}

      <Card>
        <CardContent className="p-5">
          {loading ? (
            <p className="text-sm text-slate-500">Loading pending requests...</p>
          ) : orgs.length === 0 ? (
            <p className="py-8 text-center text-sm text-slate-500">
              No pending organization requests right now.
            </p>
          ) : (
            <div className="space-y-4">
              {orgs.map((o) => (
                <div
                  key={o._id}
                  className="rounded-xl border border-slate-200 p-4 space-y-3 bg-white"
                >
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-base font-bold text-navy-900">{o.name}</span>
                        <span className="font-mono text-xs text-slate-500">({o.orgCode})</span>
                        <Badge variant="blue">
                          {o.type === "COACHING_CENTRE" ? "Coaching Centre" : "Private Teacher"}
                        </Badge>
                        <Badge variant={o.paymentStatus === "PAID" ? "success" : "danger"}>
                          {o.paymentStatus === "PAID"
                            ? `₹${(o.subscriptionAmountInr ?? 1000).toLocaleString("en-IN")} Paid`
                            : "Payment Pending"}
                        </Badge>
                        <Badge variant="warning">
                          {o.subscriptionStatus ?? "PENDING"}
                        </Badge>
                      </div>
                      <p className="mt-1 text-xs text-slate-600">
                        Owner/Teacher: <strong>{o.ownerName}</strong> &bull; {o.email} &bull;{" "}
                        {o.phone}
                        {o.address ? ` • ${o.address}` : ""}
                      </p>
                      <p className="mt-1 text-xs text-slate-600">
                        Current Enrolled: <strong>{o.currentStudentCount ?? 0}</strong> &bull;
                        Requested Capacity: <strong>{o.maxStudentCapacity}</strong>
                        {o.paymentReference ? ` • Ref: ${o.paymentReference}` : ""} &bull;
                        Submitted {formatDateTimeIST(o.createdAt)}
                      </p>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      <Button
                        size="sm"
                        disabled={busyId === o._id}
                        onClick={() => handleApprove(o)}
                      >
                        <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                        Approve &amp; Issue Admin ID
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={busyId === o._id}
                        onClick={() => handleReject(o)}
                        className="text-red-600"
                      >
                        <XCircle className="h-4 w-4" aria-hidden="true" />
                        Reject
                      </Button>
                    </div>
                  </div>

                  {(o.classesTaught?.length || o.subjectsTaught?.length) ? (
                    <div className="flex flex-wrap gap-4 border-t border-slate-100 pt-2.5 text-xs">
                      {o.classesTaught?.length ? (
                        <div>
                          <span className="font-semibold text-slate-700">Classes:</span>{" "}
                          {o.classesTaught.join(", ")}
                        </div>
                      ) : null}
                      {o.subjectsTaught?.length ? (
                        <div>
                          <span className="font-semibold text-slate-700">Subjects:</span>{" "}
                          {o.subjectsTaught.join(", ")}
                        </div>
                      ) : null}
                    </div>
                  ) : null}
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <ModalDialog
        open={Boolean(issuedCreds)}
        onClose={() => setIssuedCreds(null)}
        title="Permanent Admin ID & Temporary Password Generated"
        description="Share these login credentials securely. The Admin ID is permanent and cannot be changed."
        maxWidthClass="max-w-md"
      >
        {issuedCreds ? (
          <div className="space-y-4">
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 space-y-2 text-xs">
              <div>
                <span className="text-slate-600">Organization:</span>{" "}
                <strong className="text-navy-900">
                  {issuedCreds.orgName} ({issuedCreds.orgCode})
                </strong>
              </div>
              <div>
                <span className="text-slate-600">Permanent Admin ID:</span>{" "}
                <strong className="font-mono text-sm text-navy-900">
                  {issuedCreds.adminId}
                </strong>
              </div>
              <div>
                <span className="text-slate-600">Temporary Password (First Login):</span>{" "}
                <strong className="font-mono text-sm text-emerald-900">
                  {issuedCreds.temporaryPassword}
                </strong>
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  navigator.clipboard?.writeText(
                    `Organization: ${issuedCreds.orgName}\nPermanent Admin ID: ${issuedCreds.adminId}\nTemporary Password: ${issuedCreds.temporaryPassword}`
                  );
                  setCopied(true);
                }}
              >
                <Copy className="h-4 w-4" aria-hidden="true" />
                {copied ? "Copied!" : "Copy Credentials"}
              </Button>
              <Button type="button" onClick={() => setIssuedCreds(null)}>
                <KeyRound className="h-4 w-4" aria-hidden="true" />
                Done
              </Button>
            </div>
          </div>
        ) : null}
      </ModalDialog>
    </div>
  );
}
