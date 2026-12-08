"use client";

import * as React from "react";
import { FileText } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { formatDateTimeIST } from "@/lib/utils";

interface AuditItem {
  _id: string;
  actorRole: string;
  action: string;
  targetType: string;
  details?: string;
  ipAddress?: string;
  createdAt: string;
  organizationId?: { name?: string; orgCode?: string };
  actorUserId?: { fullName?: string; username?: string };
}

export default function OwnerAuditLogsPage() {
  const [logs, setLogs] = React.useState<AuditItem[]>([]);

  React.useEffect(() => {
    fetch("/api/owner/settings?limit=150", { cache: "no-store" })
      .then((r) => r.json())
      .then((j) => setLogs(j.auditLogs ?? []));
  }, []);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-bold text-navy-900">
          <FileText className="h-6 w-6 text-blue-600" aria-hidden="true" />
          Platform Audit Logs
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Immutable security &amp; governance trail across Platform Owner, Organization Admins, and Students.
        </p>
      </div>

      <Card>
        <div tabIndex={0} role="region" aria-label="Platform audit logs table" className="table-region">
          <table className="text-left text-xs">
            <thead className="bg-slate-50 uppercase text-slate-500">
              <tr>
                <th scope="col" className="px-4 py-3">Timestamp</th>
                <th scope="col" className="px-4 py-3">Organization</th>
                <th scope="col" className="px-4 py-3">Actor</th>
                <th scope="col" className="px-4 py-3">Action</th>
                <th scope="col" className="px-4 py-3">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {logs.map((l) => (
                <tr key={l._id}>
                  <td className="px-4 py-2.5 text-slate-500">{formatDateTimeIST(l.createdAt)}</td>
                  <td className="px-4 py-2.5">
                    {l.organizationId ? (
                      <Badge variant="blue">{l.organizationId.name}</Badge>
                    ) : (
                      <Badge variant="neutral">Platform</Badge>
                    )}
                  </td>
                  <td className="px-4 py-2.5 font-medium text-navy-900">
                    {l.actorUserId?.fullName ?? l.actorRole}
                  </td>
                  <td className="px-4 py-2.5">
                    <Badge variant="default">{l.action}</Badge>
                  </td>
                  <td className="px-4 py-2.5 text-slate-600">{l.details ?? "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
