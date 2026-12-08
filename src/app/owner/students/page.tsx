"use client";

import * as React from "react";
import { Users, Search, Power } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

interface OwnerStudentRow {
  _id: string;
  fullName: string;
  rollNumber: string;
  isActive: boolean;
  organizationId?: { name?: string; orgCode?: string; type?: string };
  classId?: { name?: string };
  userId?: { username?: string; permanentId?: string };
}

export default function OwnerStudentsPage() {
  const [students, setStudents] = React.useState<OwnerStudentRow[]>([]);
  const [search, setSearch] = React.useState("");
  const [loading, setLoading] = React.useState(true);
  const [msg, setMsg] = React.useState<string | null>(null);

  const load = React.useCallback(async () => {
    setLoading(true);
    try {
      const qs = search.trim() ? `?search=${encodeURIComponent(search.trim())}` : "";
      const res = await fetch(`/api/owner/students${qs}`, { cache: "no-store" });
      const json = await res.json();
      setStudents(json.students ?? []);
    } finally {
      setLoading(false);
    }
  }, [search]);

  React.useEffect(() => {
    const t = setTimeout(load, 150);
    return () => clearTimeout(t);
  }, [load]);

  const toggleStudentActive = async (s: OwnerStudentRow) => {
    const res = await fetch("/api/owner/students", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ studentId: s._id, isActive: !s.isActive }),
    });
    if (res.ok) {
      setMsg(
        `Student "${s.fullName}" (${s.rollNumber}) ${!s.isActive ? "activated" : "suspended"}.`
      );
      load();
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-bold text-navy-900">
          <Users className="h-6 w-6 text-blue-600" aria-hidden="true" />
          Platform Student Overview
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Cross-tenant directory of students enrolled across all organizations, with emergency account status controls.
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
        <CardContent className="p-4">
          <div className="relative max-w-md">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <Input
              type="search"
              aria-label="Search students across organizations"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search student name or Student ID..."
              className="pl-9"
            />
          </div>
        </CardContent>
      </Card>

      <Card>
        <div tabIndex={0} role="region" aria-label="Platform students table" className="table-region">
          <table className="text-left text-xs sm:text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                <th scope="col" className="px-4 py-3">Unique Student ID</th>
                <th scope="col" className="px-4 py-3">Student</th>
                <th scope="col" className="px-4 py-3">Organization</th>
                <th scope="col" className="px-4 py-3">Class</th>
                <th scope="col" className="px-4 py-3">Status</th>
                <th scope="col" className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                    Loading students...
                  </td>
                </tr>
              ) : students.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                    No students found.
                  </td>
                </tr>
              ) : (
                students.map((s) => (
                  <tr key={s._id}>
                    <td className="px-4 py-3 font-mono text-xs font-semibold text-navy-900">
                      {s.rollNumber}
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-medium text-navy-900">{s.fullName}</div>
                      <div className="text-xs text-slate-500">@{s.userId?.username}</div>
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant="blue">{s.organizationId?.name ?? "—"}</Badge>
                    </td>
                    <td className="px-4 py-3">{s.classId?.name ?? "—"}</td>
                    <td className="px-4 py-3">
                      <Badge variant={s.isActive ? "success" : "danger"}>
                        {s.isActive ? "Active" : "Suspended"}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => toggleStudentActive(s)}
                      >
                        <Power className="h-3.5 w-3.5" aria-hidden="true" />
                        {s.isActive ? "Suspend" : "Activate"}
                      </Button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
