"use client";

import * as React from "react";
import {
  UserPlus,
  Upload,
  Search,
  KeyRound,
  History,
  Pencil,
  Power,
  Trash2,
  Download,
  Copy,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input, Select } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { formatDateTimeIST } from "@/lib/utils";

interface RefItem {
  _id: string;
  name: string;
  code?: string;
}
interface StudentRow {
  _id: string;
  fullName: string;
  username: string;
  email: string;
  rollNumber: string;
  classId?: { _id: string; name: string };
  batchIds?: RefItem[];
  subjectIds?: RefItem[];
  phone?: string;
  guardianName?: string;
  guardianPhone?: string;
  isActive: boolean;
  attemptCount: number;
}

export default function OrgStudentsPage() {
  const [students, setStudents] = React.useState<StudentRow[]>([]);
  const [orgCode, setOrgCode] = React.useState("");
  const [capacity, setCapacity] = React.useState({ used: 0, max: 100, remaining: 100 });
  const [classes, setClasses] = React.useState<RefItem[]>([]);
  const [batches, setBatches] = React.useState<RefItem[]>([]);
  const [subjects, setSubjects] = React.useState<RefItem[]>([]);
  const [loading, setLoading] = React.useState(true);

  const [search, setSearch] = React.useState("");
  const [classFilter, setClassFilter] = React.useState("");
  const [batchFilter, setBatchFilter] = React.useState("");
  const [subjectFilter, setSubjectFilter] = React.useState("");

  const [msg, setMsg] = React.useState<string | null>(null);
  const [err, setErr] = React.useState<string | null>(null);

  const [formOpen, setFormOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<StudentRow | null>(null);
  const [fullName, setFullName] = React.useState("");
  const [rollNumber, setRollNumber] = React.useState("");
  const [username, setUsername] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [classId, setClassId] = React.useState("");
  const [selectedBatches, setSelectedBatches] = React.useState<string[]>([]);
  const [selectedSubjects, setSelectedSubjects] = React.useState<string[]>([]);
  const [phone, setPhone] = React.useState("");
  const [saving, setSaving] = React.useState(false);

  const [bulkOpen, setBulkOpen] = React.useState(false);
  const [bulkFile, setBulkFile] = React.useState<File | null>(null);
  const [bulkResult, setBulkResult] = React.useState<{
    createdCount: number;
    skippedCount: number;
    errors: { row: number; reason: string }[];
    createdCredentials?: {
      fullName: string;
      studentId: string;
      temporaryPassword: string;
    }[];
  } | null>(null);

  const [resetTarget, setResetTarget] = React.useState<StudentRow | null>(null);
  const [newPassword, setNewPassword] = React.useState("");
  const [issuedCreds, setIssuedCreds] = React.useState<{
    fullName: string;
    studentId: string;
    temporaryPassword: string;
  } | null>(null);
  const [copiedCreds, setCopiedCreds] = React.useState(false);

  const [historyTarget, setHistoryTarget] = React.useState<StudentRow | null>(null);
  const [historyRows, setHistoryRows] = React.useState<
    {
      _id: string;
      attemptNumber: number;
      status: string;
      startedAt: string;
      submissionReason?: string;
      violationCount: number;
      examinationId?: { title?: string };
      result?: { totalScore: number; maxScore: number; percentage: number } | null;
    }[]
  >([]);

  const loadData = React.useCallback(async () => {
    setLoading(true);
    try {
      const p = new URLSearchParams();
      if (search.trim()) p.set("search", search.trim());
      if (classFilter) p.set("classId", classFilter);
      if (batchFilter) p.set("batchId", batchFilter);
      if (subjectFilter) p.set("subjectId", subjectFilter);

      const [stRes, cRes, bRes, sRes] = await Promise.all([
        fetch(`/api/org/students?${p.toString()}`, { cache: "no-store" }),
        fetch("/api/org/classes", { cache: "no-store" }),
        fetch("/api/org/batches", { cache: "no-store" }),
        fetch("/api/org/subjects", { cache: "no-store" }),
      ]);
      const [stJ, cJ, bJ, sJ] = await Promise.all([
        stRes.json(),
        cRes.json(),
        bRes.json(),
        sRes.json(),
      ]);
      setStudents(stJ.students ?? []);
      if (stJ.organizationCode) setOrgCode(stJ.organizationCode);
      if (stJ.capacity) setCapacity(stJ.capacity);
      setClasses(cJ.classes ?? []);
      setBatches(bJ.batches ?? []);
      setSubjects(sJ.subjects ?? []);
    } finally {
      setLoading(false);
    }
  }, [search, classFilter, batchFilter, subjectFilter]);

  React.useEffect(() => {
    const t = setTimeout(loadData, 150);
    return () => clearTimeout(t);
  }, [loadData]);

  const openCreate = () => {
    const defaultClassId = classes[0]?._id ?? "";
    const defaultBatchIds = batches[0]?._id ? [batches[0]._id] : [];
    setEditing(null);
    setFullName("");
    setRollNumber("");
    setUsername("");
    setPassword("");
    setEmail("");
    setClassId(defaultClassId);
    setSelectedBatches(defaultBatchIds);
    setSelectedSubjects(subjects.map((s) => s._id));
    setPhone("");
    setErr(null);
    setFormOpen(true);
  };

  const openEdit = (s: StudentRow) => {
    setEditing(s);
    setFullName(s.fullName);
    setRollNumber(s.rollNumber);
    setUsername(s.username);
    setEmail(s.email ?? "");
    setClassId(s.classId?._id ?? classes[0]?._id ?? "");
    setSelectedBatches((s.batchIds ?? []).map((b) => b._id));
    setSelectedSubjects((s.subjectIds ?? []).map((sub) => sub._id));
    setPhone(s.phone ?? "");
    setErr(null);
    setFormOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setErr(null);
    setMsg(null);
    try {
      const url = editing ? `/api/org/students/${editing._id}` : "/api/org/students";
      const method = editing ? "PATCH" : "POST";
      const payload: Record<string, unknown> = {
        fullName,
        email,
        classId,
        batchIds: selectedBatches,
        subjectIds: selectedSubjects,
        phone,
      };
      if (!editing && password.trim()) {
        payload.password = password.trim();
      }

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) {
        setErr(json.error || "Failed to save student.");
        return;
      }
      setFormOpen(false);
      if (editing) {
        setMsg(`Updated ${fullName}.`);
      } else {
        setMsg(`Enrolled ${fullName} with permanent Student ID: ${json.studentId}`);
        if (json.studentId && json.temporaryPassword) {
          setIssuedCreds({
            fullName,
            studentId: json.studentId,
            temporaryPassword: json.temporaryPassword,
          });
          setCopiedCreds(false);
        }
      }
      loadData();
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (s: StudentRow) => {
    await fetch(`/api/org/students/${s._id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isActive: !s.isActive }),
    });
    loadData();
  };

  const handleDelete = async (s: StudentRow) => {
    await fetch(`/api/org/students/${s._id}`, { method: "DELETE" });
    setMsg(`Removed ${s.fullName}.`);
    loadData();
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetTarget) return;
    const res = await fetch(`/api/org/students/${resetTarget._id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(
        newPassword.trim()
          ? { newPassword: newPassword.trim() }
          : { generateTempPassword: true }
      ),
    });
    const json = await res.json();
    if (res.ok) {
      setMsg(`Temporary password reset for ${resetTarget.fullName} (${resetTarget.rollNumber}).`);
      if (json.temporaryPassword) {
        setIssuedCreds({
          fullName: resetTarget.fullName,
          studentId: json.studentId ?? resetTarget.rollNumber,
          temporaryPassword: json.temporaryPassword,
        });
        setCopiedCreds(false);
      }
      setResetTarget(null);
      setNewPassword("");
    }
  };

  const openHistory = async (s: StudentRow) => {
    setHistoryTarget(s);
    const res = await fetch(`/api/org/students/${s._id}`, { cache: "no-store" });
    const json = await res.json();
    setHistoryRows(json.history ?? []);
  };

  const handleBulkUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bulkFile) return;
    const fd = new FormData();
    fd.append("file", bulkFile);
    const res = await fetch("/api/org/students/bulk", { method: "POST", body: fd });
    const json = await res.json();
    setBulkResult(json);
    loadData();
  };

  const downloadTemplate = () => {
    const clsName = classes[0]?.name ?? "Class 11";
    const batchCode = batches[0]?.code ?? "";
    const csv = [
      "fullName,class,batchCode,phone,email,password",
      `Aarav Sharma,${clsName},${batchCode},9876543210,aarav@example.com,`,
      `Priya Nair,${clsName},${batchCode},9876543211,priya@example.com,`,
    ].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "students-import-template.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  const capPct =
    capacity.max > 0 ? Math.min(100, Math.round((capacity.used / capacity.max) * 100)) : 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-navy-900">
            Student Management &amp; Capacity
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Capacity used: <strong>{capacity.used}</strong> /{" "}
            <strong>{capacity.max}</strong> ({capacity.remaining} slots remaining)
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={() => setBulkOpen(true)}>
            <Upload className="h-4 w-4" aria-hidden="true" />
            Bulk CSV / Excel
          </Button>
          <Button
            onClick={openCreate}
            disabled={capacity.remaining <= 0 || classes.length === 0}
          >
            <UserPlus className="h-4 w-4" aria-hidden="true" />
            Add Student
          </Button>
        </div>
      </div>

      {/* Capacity Meter */}
      <Card>
        <CardContent className="p-4 space-y-2">
          <div className="flex justify-between text-xs font-medium text-slate-700">
            <span>Organization Student Quota</span>
            <span>{capPct}% utilized</span>
          </div>
          <div className="h-2.5 w-full rounded-full bg-slate-100 overflow-hidden">
            <div
              className={`h-full rounded-full ${
                capPct >= 95 ? "bg-red-600" : "bg-blue-600"
              }`}
              style={{ width: `${capPct}%` }}
            />
          </div>
          {classes.length === 0 ? (
            <p className="text-xs text-amber-700">
              Add at least one Class in Subjects, Classes &amp; Batches before enrolling students.
            </p>
          ) : null}
        </CardContent>
      </Card>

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

      <Card>
        <CardContent className="p-4">
          <search>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
                <Input
                  type="search"
                  aria-label="Search students"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search name or roll no..."
                  className="pl-9"
                />
              </div>
              <Select
                aria-label="Filter by Class"
                value={classFilter}
                onChange={(e) => setClassFilter(e.target.value)}
              >
                <option value="">All Classes</option>
                {classes.map((c) => (
                  <option key={c._id} value={c._id}>
                    {c.name}
                  </option>
                ))}
              </Select>
              <Select
                aria-label="Filter by Batch"
                value={batchFilter}
                onChange={(e) => setBatchFilter(e.target.value)}
              >
                <option value="">All Batches</option>
                {batches.map((b) => (
                  <option key={b._id} value={b._id}>
                    {b.name} ({b.code})
                  </option>
                ))}
              </Select>
              <Select
                aria-label="Filter by Subject"
                value={subjectFilter}
                onChange={(e) => setSubjectFilter(e.target.value)}
              >
                <option value="">All Subjects</option>
                {subjects.map((s) => (
                  <option key={s._id} value={s._id}>
                    {s.name}
                  </option>
                ))}
              </Select>
            </div>
          </search>
        </CardContent>
      </Card>

      <Card>
        <div tabIndex={0} role="region" aria-label="Organization students table" className="table-region">
          <table className="text-left text-xs sm:text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                <th scope="col" className="px-4 py-3">Roll No</th>
                <th scope="col" className="px-4 py-3">Student</th>
                <th scope="col" className="px-4 py-3">Class</th>
                <th scope="col" className="px-4 py-3">Batches</th>
                <th scope="col" className="px-4 py-3">Subjects</th>
                <th scope="col" className="px-4 py-3">Status</th>
                <th scope="col" className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-slate-500">
                    Loading students...
                  </td>
                </tr>
              ) : students.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-slate-500">
                    No students enrolled yet.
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
                      <div className="text-xs text-slate-500">@{s.username}</div>
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant="blue">{s.classId?.name ?? "—"}</Badge>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap gap-1">
                        {(s.batchIds ?? []).map((b) => (
                          <Badge key={b._id} variant="neutral">
                            {b.code || b.name}
                          </Badge>
                        ))}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      {(s.subjectIds ?? []).map((sub) => sub.name).join(", ") || "All"}
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant={s.isActive ? "success" : "danger"}>
                        {s.isActive ? "Active" : "Inactive"}
                      </Badge>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex justify-end gap-1">
                        <Button variant="ghost" size="sm" onClick={() => openHistory(s)} aria-label="Exam history">
                          <History className="h-4 w-4" aria-hidden="true" />
                        </Button>
                        <Button variant="ghost" size="sm" onClick={() => openEdit(s)} aria-label="Edit student">
                          <Pencil className="h-4 w-4" aria-hidden="true" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => {
                            setResetTarget(s);
                            setNewPassword("");
                          }}
                          aria-label="Reset password"
                        >
                          <KeyRound className="h-4 w-4" aria-hidden="true" />
                        </Button>
                        <Button variant="ghost" size="sm" onClick={() => handleToggleActive(s)} aria-label="Toggle active">
                          <Power className={`h-4 w-4 ${s.isActive ? "text-emerald-600" : "text-slate-400"}`} aria-hidden="true" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleDelete(s)}
                          aria-label="Delete student"
                          className="text-red-600"
                        >
                          <Trash2 className="h-4 w-4" aria-hidden="true" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Add / Edit Student Modal */}
      <ModalDialog
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editing ? "Edit Student" : "Enroll New Student"}
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label htmlFor="os-name" className="text-sm font-medium text-slate-800">
                Student Full Name *
              </label>
              <Input
                id="os-name"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Full name"
              />
            </div>

            {editing ? (
              <div className="space-y-1.5">
                <label htmlFor="os-roll" className="text-sm font-medium text-slate-800">
                  Permanent Student ID (Read-Only)
                </label>
                <Input
                  id="os-roll"
                  disabled
                  value={rollNumber}
                  className="bg-slate-100 font-mono text-slate-700"
                />
              </div>
            ) : (
              <div className="rounded-lg border border-blue-200 bg-blue-50/70 p-3 text-xs text-blue-900">
                <p className="font-semibold">
                  Permanent Unique Student ID:{" "}
                  <code className="font-mono">STD-{orgCode || "ORG"}-XXXX</code>
                </p>
                <p className="mt-0.5 text-blue-700">
                  Auto-generated server-side &amp; permanently locked on save.
                </p>
              </div>
            )}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label htmlFor="os-cls" className="text-sm font-medium text-slate-800">
                Class *
              </label>
              <Select
                id="os-cls"
                required
                value={classId}
                onChange={(e) => setClassId(e.target.value)}
              >
                {classes.map((c) => (
                  <option key={c._id} value={c._id}>
                    {c.name}
                  </option>
                ))}
              </Select>
            </div>
            <div className="space-y-1.5">
              <label htmlFor="os-phone" className="text-sm font-medium text-slate-800">
                Mobile Number (Optional)
              </label>
              <Input
                id="os-phone"
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+91 98XXXXXXXX"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label htmlFor="os-email" className="text-sm font-medium text-slate-800">
                Email Address (Optional)
              </label>
              <Input
                id="os-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="student@example.com"
              />
            </div>
            {!editing ? (
              <div className="space-y-1.5">
                <label htmlFor="os-pass" className="text-sm font-medium text-slate-800">
                  Initial Password (Optional — auto-generated if blank)
                </label>
                <Input
                  id="os-pass"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Leave blank for secure random password"
                />
              </div>
            ) : (
              <div className="space-y-1.5">
                <span className="block text-sm font-medium text-slate-800">Login Handle</span>
                <p className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-xs text-slate-600">
                  {rollNumber} (@{username})
                </p>
              </div>
            )}
          </div>

          <fieldset className="rounded-lg border border-slate-200 p-3 space-y-2">
            <legend className="px-1 text-xs font-semibold text-slate-700">Batches</legend>
            <div className="grid gap-2 sm:grid-cols-2">
              {batches.map((b) => (
                <label key={b._id} className="flex items-center gap-2 text-sm cursor-pointer">
                  <input
                    type="checkbox"
                    checked={selectedBatches.includes(b._id)}
                    onChange={(e) => {
                      const nextBatches = e.target.checked
                        ? [...selectedBatches, b._id]
                        : selectedBatches.filter((id) => id !== b._id);
                      setSelectedBatches(nextBatches);
                    }}
                    className="h-4 w-4"
                  />
                  <span>{b.name}</span>
                </label>
              ))}
            </div>
          </fieldset>

          <fieldset className="rounded-lg border border-slate-200 p-3 space-y-2">
            <legend className="px-1 text-xs font-semibold text-slate-700">
              Enrolled Subjects
            </legend>
            <div className="grid gap-2 sm:grid-cols-3">
              {subjects.map((sub) => (
                <label key={sub._id} className="flex items-center gap-2 text-sm cursor-pointer">
                  <input
                    type="checkbox"
                    checked={selectedSubjects.includes(sub._id)}
                    onChange={(e) =>
                      setSelectedSubjects((prev) =>
                        e.target.checked
                          ? [...prev, sub._id]
                          : prev.filter((id) => id !== sub._id)
                      )
                    }
                    className="h-4 w-4"
                  />
                  <span>{sub.name}</span>
                </label>
              ))}
            </div>
          </fieldset>

          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setFormOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? "Saving..." : editing ? "Save Changes" : "Enroll Student"}
            </Button>
          </div>
        </form>
      </ModalDialog>

      {/* Bulk Import Modal */}
      <ModalDialog
        open={bulkOpen}
        onClose={() => setBulkOpen(false)}
        title="Bulk Import Students (CSV / Excel)"
      >
        <form onSubmit={handleBulkUpload} className="space-y-4">
          <p className="text-xs text-slate-600">
            Permanent, platform-wide unique Student IDs (<code className="font-mono">STD-...</code>)
            and secure temporary passwords are generated automatically for every imported student.
          </p>
          <Button type="button" variant="outline" size="sm" onClick={downloadTemplate}>
            <Download className="h-4 w-4" aria-hidden="true" />
            Download CSV Template
          </Button>
          <Input
            type="file"
            accept=".csv,.xlsx,.xls"
            required
            onChange={(e) => setBulkFile(e.target.files?.[0] ?? null)}
          />
          {bulkResult ? (
            <div className="rounded-lg bg-slate-50 border p-3 text-xs space-y-2 max-h-60 overflow-y-auto">
              <p className="font-semibold">
                Created {bulkResult.createdCount}, Skipped {bulkResult.skippedCount}
              </p>
              {bulkResult.createdCredentials?.length ? (
                <div className="space-y-1 border-t border-slate-200 pt-2">
                  <p className="font-semibold text-emerald-800">
                    Generated Student Credentials (share securely):
                  </p>
                  {bulkResult.createdCredentials.map((c) => (
                    <div key={c.studentId} className="font-mono text-[11px] text-slate-700">
                      {c.fullName}: <strong>{c.studentId}</strong> /{" "}
                      <strong>{c.temporaryPassword}</strong>
                    </div>
                  ))}
                </div>
              ) : null}
              {bulkResult.errors?.map((er, i) => (
                <p key={i} className="text-red-600">
                  Row {er.row}: {er.reason}
                </p>
              ))}
            </div>
          ) : null}
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setBulkOpen(false)}>
              Close
            </Button>
            <Button type="submit">Import</Button>
          </div>
        </form>
      </ModalDialog>

      {/* Reset Password Modal */}
      <ModalDialog
        open={Boolean(resetTarget)}
        onClose={() => setResetTarget(null)}
        title={`Reset Password — ${resetTarget?.fullName ?? ""}`}
        maxWidthClass="max-w-md"
      >
        <form onSubmit={handleResetPassword} className="space-y-4">
          <p className="text-xs text-slate-600">
            Student ID: <strong className="font-mono">{resetTarget?.rollNumber}</strong>
          </p>
          <Input
            type="password"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            placeholder="Leave blank to auto-generate secure temporary password"
          />
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setResetTarget(null)}>
              Cancel
            </Button>
            <Button type="submit">Generate / Reset Password</Button>
          </div>
        </form>
      </ModalDialog>

      {/* Issued Student Credentials Modal */}
      <ModalDialog
        open={Boolean(issuedCreds)}
        onClose={() => setIssuedCreds(null)}
        title="Student Login Credentials"
        description="Provide these credentials to the student. They can change their password after logging in."
        maxWidthClass="max-w-md"
      >
        {issuedCreds ? (
          <div className="space-y-4 text-xs">
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 space-y-2">
              <div>
                <span className="text-slate-600">Student Name:</span>{" "}
                <strong className="text-navy-900">{issuedCreds.fullName}</strong>
              </div>
              <div>
                <span className="text-slate-600">Permanent Student ID:</span>{" "}
                <strong className="font-mono text-sm text-navy-900">
                  {issuedCreds.studentId}
                </strong>
              </div>
              <div>
                <span className="text-slate-600">Temporary Initial Password:</span>{" "}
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
                    `Student Name: ${issuedCreds.fullName}\nStudent ID: ${issuedCreds.studentId}\nTemporary Password: ${issuedCreds.temporaryPassword}`
                  );
                  setCopiedCreds(true);
                }}
              >
                <Copy className="h-4 w-4" aria-hidden="true" />
                {copiedCreds ? "Copied!" : "Copy Credentials"}
              </Button>
              <Button type="button" onClick={() => setIssuedCreds(null)}>
                Done
              </Button>
            </div>
          </div>
        ) : null}
      </ModalDialog>

      {/* Exam History Modal */}
      <ModalDialog
        open={Boolean(historyTarget)}
        onClose={() => setHistoryTarget(null)}
        title={`Exam History — ${historyTarget?.fullName ?? ""}`}
      >
        <div className="space-y-3">
          {historyRows.length === 0 ? (
            <p className="text-sm text-slate-500">No examination attempts yet.</p>
          ) : (
            historyRows.map((h) => (
              <div key={h._id} className="rounded-lg border p-3 text-xs space-y-1">
                <div className="flex justify-between">
                  <span className="font-semibold text-navy-900">
                    {h.examinationId?.title ?? "Exam"} (Attempt #{h.attemptNumber})
                  </span>
                  <Badge variant={h.status === "SUBMITTED" ? "success" : "danger"}>
                    {h.status}
                  </Badge>
                </div>
                <p className="text-slate-500">
                  {formatDateTimeIST(h.startedAt)} &bull; Score:{" "}
                  {h.result ? `${h.result.totalScore}/${h.result.maxScore}` : "Pending"} &bull;
                  Violations: {h.violationCount}
                </p>
              </div>
            ))
          )}
        </div>
      </ModalDialog>
    </div>
  );
}
