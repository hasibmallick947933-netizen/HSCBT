"use client";

import * as React from "react";
import { useSearchParams } from "next/navigation";
import {
  Building2,
  UserCheck,
  Search,
  Eye,
  KeyRound,
  Pencil,
  Upload,
  Check,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input, Select, Textarea } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { formatDateTimeIST } from "@/lib/utils";
import { buildOrgCode, clientRandomCode4 } from "@/lib/id-format";
import { SUBSCRIPTION_TIERS, getSubscriptionTier, formatInr } from "@/lib/subscription";

interface OrgItem {
  _id: string;
  orgCode: string;
  adminCode?: string;
  type: "COACHING_CENTRE" | "PRIVATE_TUTOR";
  name: string;
  logoUrl?: string;
  ownerName: string;
  email: string;
  phone: string;
  address?: string;
  teachingExperience?: string;
  classesTaught?: string[];
  subjectsTaught?: string[];
  currentStudentCount?: number;
  maxStudentCapacity: number;
  status: "ACTIVE" | "DEACTIVATED" | "SUSPENDED" | "PENDING";
  paymentStatus: "PAID" | "UNPAID" | "TRIAL";
  subscriptionStatus?: string;
  subscriptionStartDate?: string;
  subscriptionExpiryDate?: string;
  subscription?: {
    isActive: boolean;
    effectiveStatus: string;
    daysRemaining: number;
    amountInr: number;
    expiryDate?: string;
  };
  planPlaceholder: string;
  paymentReference?: string;
  studentCount: number;
  examinationCount: number;
  adminUserId?: {
    username?: string;
    permanentId?: string;
    fullName?: string;
    isActive?: boolean;
  };
  createdAt: string;
}

export default function OwnerOrganizationsPage() {
  const searchParams = useSearchParams();
  const initialType = searchParams.get("type") ?? "";
  const initialCreate = searchParams.get("create");

  const [orgs, setOrgs] = React.useState<OrgItem[]>([]);
  const [typeFilter, setTypeFilter] = React.useState(initialType);
  const [statusFilter, setStatusFilter] = React.useState("");
  const [search, setSearch] = React.useState("");
  const [sortBy, setSortBy] = React.useState("createdAt");
  const [sortOrder, setSortOrder] = React.useState("desc");
  const [page, setPage] = React.useState(1);
  const [totalPages, setTotalPages] = React.useState(1);
  const [loading, setLoading] = React.useState(true);

  const [statusMsg, setStatusMsg] = React.useState<string | null>(null);
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);

  // Create / Edit modal
  const [createType, setCreateType] = React.useState<"COACHING_CENTRE" | "PRIVATE_TUTOR" | null>(
    initialCreate === "COACHING_CENTRE" || initialCreate === "PRIVATE_TUTOR"
      ? initialCreate
      : null
  );
  const [editingOrg, setEditingOrg] = React.useState<OrgItem | null>(null);

  const [name, setName] = React.useState("");
  const [logoUrl, setLogoUrl] = React.useState("");
  const [ownerName, setOwnerName] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [phone, setPhone] = React.useState("");
  const [address, setAddress] = React.useState("");
  const [teachingExperience, setTeachingExperience] = React.useState("");
  const [initialPassword, setInitialPassword] = React.useState("");
  const [maxStudentCapacity, setMaxStudentCapacity] = React.useState(50);
  const [selectedPlanPreset, setSelectedPlanPreset] = React.useState<string>("M1_50");
  const [subscriptionAmountInr, setSubscriptionAmountInr] = React.useState<number>(1500);
  const [orgStatus, setOrgStatus] = React.useState<"ACTIVE" | "DEACTIVATED" | "SUSPENDED" | "PENDING">("ACTIVE");
  const [paymentStatus, setPaymentStatus] = React.useState<"PAID" | "UNPAID" | "TRIAL">("PAID");
  const [subscriptionDays, setSubscriptionDays] = React.useState(30);
  const [classesTaught, setClassesTaught] = React.useState<string[]>(["Class 11", "Class 12"]);
  const [subjectsTaught, setSubjectsTaught] = React.useState<string[]>(["Physics", "Chemistry", "Maths"]);
  const [autoTag, setAutoTag] = React.useState("1A2B");
  const [saving, setSaving] = React.useState(false);

  // Inline table quick-edit states
  const [editingCapId, setEditingCapId] = React.useState<string | null>(null);
  const [editingCapValue, setEditingCapValue] = React.useState("");
  const [inlineSavingId, setInlineSavingId] = React.useState<string | null>(null);
  const [markPaidTarget, setMarkPaidTarget] = React.useState<OrgItem | null>(null);
  const [markPaidMonths, setMarkPaidMonths] = React.useState<1 | 2 | 3>(1);
  const [editDurationChoice, setEditDurationChoice] = React.useState<"KEEP" | "1" | "2" | "3">("1");

  // Inspect & Reset Credentials
  const [inspectOrg, setInspectOrg] = React.useState<OrgItem | null>(null);
  const [resetTarget, setResetTarget] = React.useState<OrgItem | null>(null);
  const [newPassword, setNewPassword] = React.useState("");
  const [issuedCreds, setIssuedCreds] = React.useState<{
    orgName: string;
    adminId: string;
    temporaryPassword: string;
  } | null>(null);

  React.useEffect(() => {
    setTypeFilter(searchParams.get("type") ?? "");
    const cr = searchParams.get("create");
    if (cr === "COACHING_CENTRE" || cr === "PRIVATE_TUTOR") {
      openCreate(cr);
    }
  }, [searchParams]);

  const loadOrgs = React.useCallback(async () => {
    setLoading(true);
    try {
      const p = new URLSearchParams({
        page: String(page),
        limit: "12",
        sortBy,
        sortOrder,
      });
      if (typeFilter) p.set("type", typeFilter);
      if (statusFilter) p.set("status", statusFilter);
      if (search.trim()) p.set("search", search.trim());

      const res = await fetch(`/api/owner/organizations?${p.toString()}`, {
        cache: "no-store",
      });
      const json = await res.json();
      setOrgs(json.organizations ?? []);
      setTotalPages(json.pagination?.totalPages ?? 1);
    } finally {
      setLoading(false);
    }
  }, [page, sortBy, sortOrder, typeFilter, statusFilter, search]);

  React.useEffect(() => {
    const t = setTimeout(loadOrgs, 150);
    return () => clearTimeout(t);
  }, [loadOrgs]);

  const openCreate = (kind: "COACHING_CENTRE" | "PRIVATE_TUTOR") => {
    setEditingOrg(null);
    setCreateType(kind);
    setName("");
    setLogoUrl("");
    setOwnerName("");
    setEmail("");
    setPhone("");
    setAddress("");
    setTeachingExperience("");
    setAutoTag(clientRandomCode4());
    setInitialPassword("");
    const defaultTierId = kind === "PRIVATE_TUTOR" ? "M1_30" : "M1_50";
    const tier = getSubscriptionTier(defaultTierId);
    setSelectedPlanPreset(tier.id);
    setSubscriptionAmountInr(tier.amountInr);
    setMaxStudentCapacity(tier.maxStudents);
    setOrgStatus("ACTIVE");
    setPaymentStatus("PAID");
    setSubscriptionDays(tier.durationDays);
    setClassesTaught(["Class 11", "Class 12"]);
    setSubjectsTaught(["Physics", "Chemistry", "Maths"]);
    setErrorMsg(null);
  };

  const openEdit = (o: OrgItem) => {
    setCreateType(o.type);
    setEditingOrg(o);
    setName(o.name);
    setLogoUrl(o.logoUrl ?? "");
    setOwnerName(o.ownerName);
    setEmail(o.email);
    setPhone(o.phone);
    setAddress(o.address ?? "");
    setTeachingExperience(o.teachingExperience ?? "");
    setSelectedPlanPreset("CUSTOM");
    setSubscriptionAmountInr(o.subscription?.amountInr ?? 1000);
    setMaxStudentCapacity(o.maxStudentCapacity);
    setOrgStatus(o.status);
    setPaymentStatus(o.paymentStatus);
    setEditDurationChoice(o.paymentStatus === "PAID" ? "KEEP" : "1");
    setErrorMsg(null);
  };

  const handleLogoUpload = async (file: File) => {
    const fd = new FormData();
    fd.append("file", file);
    const res = await fetch("/api/owner/uploads", { method: "POST", body: fd });
    const json = await res.json();
    if (res.ok) setLogoUrl(json.file.url);
    else setErrorMsg(json.error || "Logo upload failed.");
  };

  const handleSaveOrg = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!createType) return;
    setSaving(true);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      if (editingOrg) {
        const res = await fetch(`/api/owner/organizations/${editingOrg._id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name,
            logoUrl,
            ownerName,
            email,
            phone,
            address,
            teachingExperience,
            maxStudentCapacity: Number(maxStudentCapacity),
            subscriptionAmountInr: Number(subscriptionAmountInr),
            ...(selectedPlanPreset !== "CUSTOM" ? { planId: selectedPlanPreset } : {}),
            status: orgStatus,
            paymentStatus,
            ...(paymentStatus === "PAID" && editDurationChoice !== "KEEP"
              ? { durationMonths: Number(editDurationChoice) as 1 | 2 | 3 }
              : {}),
          }),
        });
        const json = await res.json();
        if (!res.ok) {
          setErrorMsg(json.error || "Update failed.");
          return;
        }
        setStatusMsg(`Updated organization "${name}" (Capacity: ${maxStudentCapacity} students).`);
      } else {
        const res = await fetch("/api/owner/organizations", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            type: createType,
            name: createType === "PRIVATE_TUTOR" && !name.trim() ? ownerName : name,
            logoUrl,
            ownerName: createType === "PRIVATE_TUTOR" && !ownerName.trim() ? name : ownerName,
            email,
            phone,
            address,
            teachingExperience,
            ...(initialPassword.trim() ? { initialPassword: initialPassword.trim() } : {}),
            maxStudentCapacity: Number(maxStudentCapacity),
            subscriptionDays: Number(subscriptionDays),
            subscriptionAmountInr: Number(subscriptionAmountInr),
            ...(selectedPlanPreset !== "CUSTOM" ? { planId: selectedPlanPreset } : {}),
            classesTaught,
            subjectsTaught,
            status: orgStatus,
            paymentStatus,
            ...(paymentStatus === "PAID" && editDurationChoice !== "KEEP"
              ? { durationMonths: Number(editDurationChoice) as 1 | 2 | 3 }
              : {}),
          }),
        });
        const json = await res.json();
        if (!res.ok) {
          setErrorMsg(json.error || "Failed to create organization.");
          return;
        }
        setStatusMsg(
          `Assigned ${createType === "COACHING_CENTRE" ? "Coaching Centre" : "Private Tuition Teacher"} "${json.organization.name}" (${json.organization.orgCode}) • Permanent Admin ID: ${json.adminId ?? json.adminUsername}.`
        );
        if (json.adminId) {
          setIssuedCreds({
            orgName: json.organization.name,
            adminId: json.adminId,
            temporaryPassword:
              json.temporaryPassword ||
              initialPassword.trim() ||
              "(Custom password set)",
          });
        }
      }
      setCreateType(null);
      setEditingOrg(null);
      await loadOrgs();
    } finally {
      setSaving(false);
    }
  };

  const quickStatusChange = async (org: OrgItem, status: OrgItem["status"]) => {
    setInlineSavingId(org._id);
    try {
      const res = await fetch(`/api/owner/organizations/${org._id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      if (res.ok) {
        setStatusMsg(`Organization "${org.name}" marked ${status}.`);
        await loadOrgs();
      } else {
        const json = await res.json().catch(() => ({}));
        setErrorMsg(json.error || `Failed to update status for "${org.name}".`);
      }
    } finally {
      setInlineSavingId(null);
    }
  };

  const quickPaymentChange = async (
    org: OrgItem,
    nextPaymentStatus: OrgItem["paymentStatus"]
  ) => {
    if (nextPaymentStatus === "PAID") {
      setMarkPaidTarget(org);
      setMarkPaidMonths(1);
      setErrorMsg(null);
      return;
    }
    setInlineSavingId(org._id);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/owner/organizations/${org._id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ paymentStatus: nextPaymentStatus }),
      });
      const json = await res.json().catch(() => ({}));
      if (res.ok) {
        setStatusMsg(`Payment status for "${org.name}" updated to ${nextPaymentStatus}.`);
        await loadOrgs();
      } else {
        setErrorMsg(json.error || `Failed to update payment status for "${org.name}".`);
      }
    } finally {
      setInlineSavingId(null);
    }
  };

  const confirmMarkPaid = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!markPaidTarget) return;
    setInlineSavingId(markPaidTarget._id);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/owner/organizations/${markPaidTarget._id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          paymentStatus: "PAID",
          durationMonths: markPaidMonths,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (res.ok) {
        setStatusMsg(
          `Marked "${markPaidTarget.name}" PAID for ${markPaidMonths} ${
            markPaidMonths === 1 ? "month" : "months"
          } (${markPaidMonths * 30} days).`
        );
        setMarkPaidTarget(null);
        await loadOrgs();
      } else {
        setErrorMsg(json.error || `Failed to mark "${markPaidTarget.name}" as PAID.`);
      }
    } finally {
      setInlineSavingId(null);
    }
  };

  const quickCapacityChange = async (org: OrgItem, rawValue: string) => {
    const parsed = Number.parseInt(rawValue, 10);
    if (!Number.isFinite(parsed) || parsed < 1 || parsed > 50000) {
      setErrorMsg("Student capacity must be between 1 and 50,000.");
      return;
    }
    setInlineSavingId(org._id);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/owner/organizations/${org._id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ maxStudentCapacity: parsed }),
      });
      const json = await res.json().catch(() => ({}));
      if (res.ok) {
        setStatusMsg(
          `Student capacity for "${org.name}" updated to ${parsed}.`
        );
        setEditingCapId(null);
        await loadOrgs();
      } else {
        setErrorMsg(json.error || `Failed to update student capacity for "${org.name}".`);
      }
    } finally {
      setInlineSavingId(null);
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetTarget) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/owner/organizations/${resetTarget._id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          newPassword.trim()
            ? { resetAdminPassword: newPassword.trim() }
            : { generateTempPassword: true }
        ),
      });
      const json = await res.json();
      if (res.ok) {
        setStatusMsg(
          `Reset admin password for "${resetTarget.name}" (${resetTarget.adminCode ?? resetTarget.adminUserId?.username}).`
        );
        if (json.generatedCredentials) {
          setIssuedCreds({
            orgName: resetTarget.name,
            adminId: json.generatedCredentials.adminId,
            temporaryPassword: json.generatedCredentials.temporaryPassword,
          });
        }
        setResetTarget(null);
        setNewPassword("");
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-navy-900">
            {typeFilter === "COACHING_CENTRE"
              ? "Coaching Centres"
              : typeFilter === "PRIVATE_TUTOR"
              ? "Independent Private Tutors"
              : "All Organizations"}
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Create, configure capacity, suspend, or reset admin credentials for tenant organizations.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button onClick={() => openCreate("COACHING_CENTRE")}>
            <Building2 className="h-4 w-4" aria-hidden="true" />
            Assign Coaching Centre
          </Button>
          <Button variant="accent" onClick={() => openCreate("PRIVATE_TUTOR")}>
            <UserCheck className="h-4 w-4" aria-hidden="true" />
            Assign Private Tutor
          </Button>
        </div>
      </div>

      {statusMsg ? (
        <div
          role="status"
          aria-live="polite"
          className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800"
        >
          {statusMsg}
        </div>
      ) : null}
      {errorMsg ? (
        <div
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
        >
          {errorMsg}
        </div>
      ) : null}

      <Card>
        <CardContent className="p-4">
          <search>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
              <div className="relative lg:col-span-2">
                <label htmlFor="org-search" className="visually-hidden">
                  Search organizations
                </label>
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                  aria-hidden="true"
                />
                <Input
                  id="org-search"
                  type="search"
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setPage(1);
                  }}
                  placeholder="Search name, owner, org code, email..."
                  className="pl-9"
                />
              </div>

              <Select
                aria-label="Filter by organization type"
                value={typeFilter}
                onChange={(e) => {
                  setTypeFilter(e.target.value);
                  setPage(1);
                }}
              >
                <option value="">All Organization Types</option>
                <option value="COACHING_CENTRE">Coaching Centres</option>
                <option value="PRIVATE_TUTOR">Private Tutors</option>
              </Select>

              <Select
                aria-label="Filter by status"
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value);
                  setPage(1);
                }}
              >
                <option value="">All Statuses</option>
                <option value="ACTIVE">Active</option>
                <option value="DEACTIVATED">Deactivated</option>
                <option value="SUSPENDED">Suspended</option>
                <option value="PENDING">Pending</option>
              </Select>

              <Select
                aria-label="Sort organizations"
                value={`${sortBy}:${sortOrder}`}
                onChange={(e) => {
                  const [sb, so] = e.target.value.split(":");
                  setSortBy(sb);
                  setSortOrder(so);
                }}
              >
                <option value="createdAt:desc">Newest First</option>
                <option value="createdAt:asc">Oldest First</option>
                <option value="name:asc">Name (A-Z)</option>
                <option value="maxStudentCapacity:desc">Highest Capacity</option>
              </Select>
            </div>
          </search>
        </CardContent>
      </Card>

      <Card>
        <div tabIndex={0} role="region" aria-label="Organizations table" className="table-region">
          <table className="text-left text-xs sm:text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                <th scope="col" className="px-4 py-3">Organization</th>
                <th scope="col" className="px-4 py-3">Type</th>
                <th scope="col" className="px-4 py-3">Admin</th>
                <th scope="col" className="px-4 py-3">Students / Cap</th>
                <th scope="col" className="px-4 py-3">Exams</th>
                <th scope="col" className="px-4 py-3">Payment</th>
                <th scope="col" className="px-4 py-3">Status</th>
                <th scope="col" className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={8} className="px-4 py-8 text-center text-slate-500">
                    Loading organizations...
                  </td>
                </tr>
              ) : orgs.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-8 text-center text-slate-500">
                    No organizations match your filters.
                  </td>
                </tr>
              ) : (
                orgs.map((o) => (
                  <tr key={o._id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3">
                      <div className="font-semibold text-navy-900">{o.name}</div>
                      <div className="font-mono text-xs text-slate-500">{o.orgCode}</div>
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant={o.type === "COACHING_CENTRE" ? "default" : "blue"}>
                        {o.type === "COACHING_CENTRE" ? "Coaching Centre" : "Private Tutor"}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-xs">
                      <div className="font-medium text-slate-800">{o.ownerName}</div>
                      <div className="font-mono text-slate-600">
                        {o.adminCode ?? o.adminUserId?.permanentId ?? o.adminUserId?.username ?? "Pending Approval"}
                      </div>
                    </td>
                    <td className="px-4 py-3 font-semibold text-navy-900">
                      {editingCapId === o._id ? (
                        <form
                          onSubmit={(e) => {
                            e.preventDefault();
                            void quickCapacityChange(o, editingCapValue);
                          }}
                          className="flex items-center gap-1"
                        >
                          <span className="text-xs font-normal text-slate-500">
                            {o.studentCount} /
                          </span>
                          <input
                            type="number"
                            min={1}
                            max={50000}
                            value={editingCapValue}
                            onChange={(e) => setEditingCapValue(e.target.value)}
                            aria-label={`Student capacity for ${o.name}`}
                            autoFocus
                            className="w-16 rounded border border-navy-300 bg-white px-1.5 py-0.5 text-xs font-semibold text-navy-900 focus:border-navy-600 focus:outline-none"
                          />
                          <button
                            type="submit"
                            disabled={inlineSavingId === o._id}
                            className="rounded bg-emerald-600 px-2 py-0.5 text-[11px] font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                          >
                            Save
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingCapId(null)}
                            className="rounded border border-slate-200 px-1.5 py-0.5 text-[11px] font-normal text-slate-600 hover:bg-slate-100"
                          >
                            Cancel
                          </button>
                        </form>
                      ) : (
                        <div className="flex items-center gap-1.5">
                          <span>
                            {o.studentCount} / {o.maxStudentCapacity}
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingCapId(o._id);
                              setEditingCapValue(String(o.maxStudentCapacity));
                            }}
                            className="rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-[11px] font-medium text-slate-600 hover:border-navy-300 hover:bg-navy-50 hover:text-navy-800"
                            title={`Edit student capacity for ${o.name}`}
                          >
                            Edit
                          </button>
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3">{o.examinationCount}</td>
                    <td className="px-4 py-3">
                      <div className="flex flex-col items-start gap-1">
                        <select
                          aria-label={`Payment status for ${o.name}`}
                          value={o.paymentStatus}
                          disabled={inlineSavingId === o._id}
                          onChange={(e) =>
                            void quickPaymentChange(
                              o,
                              e.target.value as OrgItem["paymentStatus"]
                            )
                          }
                          className={`cursor-pointer rounded-full border px-2.5 py-0.5 text-xs font-semibold focus:outline-none disabled:opacity-50 ${
                            o.paymentStatus === "PAID"
                              ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                              : o.paymentStatus === "TRIAL"
                              ? "border-amber-200 bg-amber-50 text-amber-800"
                              : "border-red-200 bg-red-50 text-red-700"
                          }`}
                        >
                          <option value="PAID">PAID</option>
                          <option value="UNPAID">UNPAID</option>
                          <option value="TRIAL">TRIAL</option>
                        </select>
                        <span className="text-[11px] text-slate-500">
                          {o.subscription?.effectiveStatus ?? o.paymentStatus}
                          {o.subscription?.isActive && o.subscription.daysRemaining > 0
                            ? ` · ${o.subscription.daysRemaining}d left`
                            : ""}
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <Badge
                        variant={
                          o.status === "ACTIVE"
                            ? "success"
                            : o.status === "SUSPENDED"
                            ? "danger"
                            : "neutral"
                        }
                      >
                        {o.status}
                      </Badge>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-1">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => setInspectOrg(o)}
                          aria-label={`Inspect ${o.name}`}
                        >
                          <Eye className="h-4 w-4" aria-hidden="true" />
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => openEdit(o)}
                          aria-label={`Edit ${o.name}`}
                        >
                          <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                          Edit
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => {
                            setResetTarget(o);
                            setNewPassword("");
                          }}
                          aria-label={`Reset credentials for ${o.name}`}
                        >
                          <KeyRound className="h-4 w-4" aria-hidden="true" />
                        </Button>
                        {o.status === "ACTIVE" ? (
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => quickStatusChange(o, "SUSPENDED")}
                            className="text-red-600"
                          >
                            Suspend
                          </Button>
                        ) : (
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => quickStatusChange(o, "ACTIVE")}
                            className="text-emerald-700"
                          >
                            Activate
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div className="flex items-center justify-between border-t border-slate-100 px-4 py-3 text-xs text-slate-600">
          <span>
            Page {page} of {totalPages}
          </span>
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
            >
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              Prev
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            >
              Next
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </Button>
          </div>
        </div>
      </Card>

      {/* Option A / B Create & Edit Organization Modal */}
      <ModalDialog
        open={Boolean(createType)}
        onClose={() => {
          setCreateType(null);
          setEditingOrg(null);
        }}
        title={
          editingOrg
            ? `Edit ${editingOrg.name}`
            : createType === "COACHING_CENTRE"
            ? "Assign Coaching Centre Directly"
            : "Assign Private Tuition Teacher Directly"
        }
        description="Directly provisions an active isolated workspace, unique permanent Admin ID, initial classes/subjects, and login credentials without public registration."
      >
        <form onSubmit={handleSaveOrg} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label htmlFor="org-name" className="text-sm font-medium text-slate-800">
                {createType === "COACHING_CENTRE" ? "Institute Name *" : "Tutor / Brand Name *"}
              </label>
              <Input
                id="org-name"
                required
                value={name}
                onChange={(e) => {
                  const val = e.target.value;
                  setName(val);
                  if (!editingOrg && createType === "PRIVATE_TUTOR") {
                    setOwnerName(val);
                  }
                }}
                placeholder={
                  createType === "COACHING_CENTRE"
                    ? "e.g. Apex Medical & JEE Academy"
                    : "e.g. Prof. Arvind Verma Physics"
                }
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="org-owner" className="text-sm font-medium text-slate-800">
                {createType === "COACHING_CENTRE" ? "Owner / Admin Name *" : "Teacher Full Name *"}
              </label>
              <Input
                id="org-owner"
                required
                value={ownerName}
                onChange={(e) => setOwnerName(e.target.value)}
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label htmlFor="org-email" className="text-sm font-medium text-slate-800">
                Email Address *
              </label>
              <Input
                id="org-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="org-phone" className="text-sm font-medium text-slate-800">
                Phone Number *
              </label>
              <Input
                id="org-phone"
                type="tel"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
              />
            </div>
          </div>

          {createType === "COACHING_CENTRE" ? (
            <div className="space-y-1.5">
              <label htmlFor="org-addr" className="text-sm font-medium text-slate-800">
                Institute Address
              </label>
              <Textarea
                id="org-addr"
                rows={2}
                value={address}
                onChange={(e) => setAddress(e.target.value)}
              />
            </div>
          ) : (
            <div className="space-y-1.5">
              <label htmlFor="org-exp" className="text-sm font-medium text-slate-800">
                Teaching Experience (Optional)
              </label>
              <Input
                id="org-exp"
                value={teachingExperience}
                onChange={(e) => setTeachingExperience(e.target.value)}
                placeholder="e.g. 12 Years Physics Faculty"
              />
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 bg-slate-50 p-3">
            <div className="text-xs">
              <p className="font-semibold text-navy-900">
                {createType === "COACHING_CENTRE" ? "Institute Logo" : "Profile Photo"}
              </p>
              <p className="text-slate-500">PNG, JPG, or WebP</p>
            </div>
            <div className="flex items-center gap-3">
              {logoUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={logoUrl}
                  alt="Logo preview"
                  className="h-10 w-10 rounded-lg border object-cover"
                />
              ) : null}
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium hover:bg-slate-100">
                <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                Upload
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  className="visually-hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) handleLogoUpload(f);
                  }}
                />
              </label>
            </div>
          </div>

          {!editingOrg ? (
            <div className="space-y-4">
              <div className="space-y-2">
                <span className="text-xs font-semibold text-graphite-900">
                  Initial Classes to Provision
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {["Class 6", "Class 7", "Class 8", "Class 9", "Class 10", "Class 11", "Class 12", "Dropper", "Foundation"].map((cls) => {
                    const active = classesTaught.includes(cls);
                    return (
                      <button
                        key={cls}
                        type="button"
                        onClick={() =>
                          setClassesTaught((prev) =>
                            active ? prev.filter((x) => x !== cls) : [...prev, cls]
                          )
                        }
                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs border transition-colors ${
                          active
                            ? "bg-[#9DBEB8]/35 border-[#194350]/60 text-[#194350] font-semibold"
                            : "bg-white border-bone-400 text-graphite-700"
                        }`}
                      >
                        {active ? <Check className="h-3 w-3" aria-hidden="true" /> : null}
                        {cls}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-2">
                <span className="text-xs font-semibold text-graphite-900">
                  Initial Subjects to Provision
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {["Physics", "Chemistry", "Maths", "Biology", "English", "Computer Science"].map((sub) => {
                    const active = subjectsTaught.includes(sub);
                    return (
                      <button
                        key={sub}
                        type="button"
                        onClick={() =>
                          setSubjectsTaught((prev) =>
                            active ? prev.filter((x) => x !== sub) : [...prev, sub]
                          )
                        }
                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs border transition-colors ${
                          active
                            ? "bg-[#9DBEB8]/35 border-[#194350]/60 text-[#194350] font-semibold"
                            : "bg-white border-bone-400 text-graphite-700"
                        }`}
                      >
                        {active ? <Check className="h-3 w-3" aria-hidden="true" /> : null}
                        {sub}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="rounded-lg border border-blue-200 bg-blue-50/70 px-3 py-2.5 text-xs text-blue-900 space-y-1">
                <div>
                  <span className="font-semibold">Permanent Organization ID:</span>{" "}
                  <code className="font-mono font-bold">
                    {name.trim()
                      ? buildOrgCode(createType ?? "COACHING_CENTRE", name, autoTag)
                      : `${createType === "COACHING_CENTRE" ? "CC" : "PT"}-<INSTITUTE>-XXXX`}
                  </code>
                </div>
                <p className="text-blue-700">
                  A unique, permanent <strong>Admin ID</strong> (e.g.{" "}
                  <code className="font-mono">
                    {createType === "COACHING_CENTRE" ? "ADM-CC-..." : "ADM-PT-..."}
                  </code>
                  ) will be automatically generated by the server and cannot be changed.
                </p>
              </div>
              <div className="space-y-1.5">
                <label htmlFor="org-pass" className="text-sm font-medium text-slate-800">
                  Initial Password (Leave blank to auto-generate secure temporary password)
                </label>
                <Input
                  id="org-pass"
                  type="password"
                  value={initialPassword}
                  onChange={(e) => setInitialPassword(e.target.value)}
                  placeholder="Optional (min 6 chars) — auto-generated if empty"
                />
              </div>
            </div>
          ) : null}

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div className="space-y-1.5">
              <label htmlFor="org-plan-preset" className="text-sm font-medium text-slate-800">
                Plan Preset (Optional)
              </label>
              <Select
                id="org-plan-preset"
                value={selectedPlanPreset}
                onChange={(e) => {
                  const val = e.target.value;
                  setSelectedPlanPreset(val);
                  if (val !== "CUSTOM") {
                    const tier = getSubscriptionTier(val);
                    setMaxStudentCapacity(tier.maxStudents);
                    setSubscriptionDays(tier.durationDays);
                    setSubscriptionAmountInr(tier.amountInr);
                  }
                }}
              >
                {SUBSCRIPTION_TIERS.map((t) => (
                  <option key={t.id} value={t.id}>
                    {formatInr(t.amountInr)} · {t.durationMonths} mo · {t.maxStudents} students
                  </option>
                ))}
                <option value="CUSTOM">Custom Capacity &amp; Fee</option>
              </Select>
            </div>
            <div className="space-y-1.5">
              <label htmlFor="org-cap" className="text-sm font-medium text-slate-800">
                Max Student Capacity *
              </label>
              <Input
                id="org-cap"
                type="number"
                min={1}
                max={100000}
                required
                value={maxStudentCapacity}
                onChange={(e) => {
                  setMaxStudentCapacity(Number(e.target.value));
                  setSelectedPlanPreset("CUSTOM");
                }}
              />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="org-fee" className="text-sm font-medium text-slate-800">
                Plan Fee (₹)
              </label>
              <Input
                id="org-fee"
                type="number"
                min={0}
                max={500000}
                value={subscriptionAmountInr}
                onChange={(e) => setSubscriptionAmountInr(Number(e.target.value))}
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {!editingOrg ? (
              <div className="space-y-1.5">
                <label htmlFor="org-days" className="text-sm font-medium text-slate-800">
                  Validity (Days)
                </label>
                <Input
                  id="org-days"
                  type="number"
                  min={1}
                  max={3650}
                  value={subscriptionDays}
                  onChange={(e) => setSubscriptionDays(Number(e.target.value))}
                />
              </div>
            ) : null}
            <div className="space-y-1.5">
              <label htmlFor="org-status" className="text-sm font-medium text-slate-800">
                Account Status
              </label>
              <Select
                id="org-status"
                value={orgStatus}
                onChange={(e) => setOrgStatus(e.target.value as OrgItem["status"])}
              >
                <option value="ACTIVE">Active</option>
                <option value="PENDING">Pending Approval</option>
                <option value="DEACTIVATED">Deactivated</option>
                <option value="SUSPENDED">Suspended</option>
              </Select>
            </div>
            <div className="space-y-1.5">
              <label htmlFor="org-pay" className="text-sm font-medium text-slate-800">
                Payment Status
              </label>
              <Select
                id="org-pay"
                value={paymentStatus}
                onChange={(e) => {
                  const next = e.target.value as OrgItem["paymentStatus"];
                  setPaymentStatus(next);
                  if (
                    editingOrg &&
                    next === "PAID" &&
                    editingOrg.paymentStatus !== "PAID" &&
                    editDurationChoice === "KEEP"
                  ) {
                    setEditDurationChoice("1");
                  }
                }}
              >
                <option value="TRIAL">Trial / Onboarding</option>
                <option value="PAID">Paid</option>
                <option value="UNPAID">Unpaid</option>
              </Select>
            </div>
            {editingOrg && paymentStatus === "PAID" ? (
              <div className="space-y-1.5">
                <label htmlFor="org-paid-months" className="text-sm font-medium text-slate-800">
                  Paid Validity Period
                </label>
                <Select
                  id="org-paid-months"
                  value={editDurationChoice}
                  onChange={(e) =>
                    setEditDurationChoice(e.target.value as "KEEP" | "1" | "2" | "3")
                  }
                >
                  {editingOrg.paymentStatus === "PAID" ? (
                    <option value="KEEP">Keep existing expiry</option>
                  ) : null}
                  <option value="1">1 Month (30 days from today)</option>
                  <option value="2">2 Months (60 days from today)</option>
                  <option value="3">3 Months (90 days from today)</option>
                </Select>
              </div>
            ) : null}
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button
              variant="outline"
              onClick={() => {
                setCreateType(null);
                setEditingOrg(null);
              }}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? "Saving..." : editingOrg ? "Save Changes" : "Assign Organization & Issue ID"}
            </Button>
          </div>
        </form>
      </ModalDialog>

      {/* Mark Paid Duration Picker Modal */}
      <ModalDialog
        open={Boolean(markPaidTarget)}
        onClose={() => setMarkPaidTarget(null)}
        title={`Select Paid Duration — ${markPaidTarget?.name ?? ""}`}
        description="Choose how many months this organization should remain PAID before expiring."
        maxWidthClass="max-w-md"
      >
        <form onSubmit={confirmMarkPaid} className="space-y-4">
          <div className="grid grid-cols-3 gap-2.5">
            {([1, 2, 3] as const).map((months) => {
              const selected = markPaidMonths === months;
              const days = months * 30;
              return (
                <button
                  key={months}
                  type="button"
                  onClick={() => setMarkPaidMonths(months)}
                  className={`rounded-xl border p-3 text-left transition-colors ${
                    selected
                      ? "border-emerald-600 bg-emerald-50 text-emerald-950 ring-1 ring-emerald-600"
                      : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                  }`}
                >
                  <div className="text-sm font-bold">
                    {months} {months === 1 ? "Month" : "Months"}
                  </div>
                  <div className="mt-0.5 text-xs text-slate-500">{days} days</div>
                </button>
              );
            })}
          </div>

          <div className="rounded-lg border border-emerald-200 bg-emerald-50/70 px-3 py-2 text-xs text-emerald-900">
            Validity: <strong>{markPaidMonths * 30} days</strong> from now — expires on{" "}
            <strong>
              {formatDateTimeIST(
                new Date(Date.now() + markPaidMonths * 30 * 24 * 60 * 60 * 1000)
              )}
            </strong>
          </div>

          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setMarkPaidTarget(null)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={inlineSavingId === markPaidTarget?._id}
            >
              {inlineSavingId === markPaidTarget?._id
                ? "Saving..."
                : `Mark Paid (${markPaidMonths} ${markPaidMonths === 1 ? "Mo" : "Mos"})`}
            </Button>
          </div>
        </form>
      </ModalDialog>

      {/* Inspect Org Modal */}
      <ModalDialog
        open={Boolean(inspectOrg)}
        onClose={() => setInspectOrg(null)}
        title={inspectOrg?.name ?? "Organization Details"}
        description={inspectOrg ? `${inspectOrg.orgCode} • ${inspectOrg.type}` : undefined}
      >
        {inspectOrg ? (
          <div className="space-y-3 text-sm">
            <div className="grid grid-cols-2 gap-3 rounded-xl bg-slate-50 p-4 border border-slate-200 text-xs">
              <div>
                <span className="text-slate-500">Admin / Owner</span>
                <p className="font-semibold text-navy-900">{inspectOrg.ownerName}</p>
              </div>
              <div>
                <span className="text-slate-500">Permanent Admin ID</span>
                <p className="font-mono font-semibold text-navy-900">
                  {inspectOrg.adminCode ?? inspectOrg.adminUserId?.permanentId ?? inspectOrg.adminUserId?.username ?? "Pending"}
                </p>
              </div>
              <div>
                <span className="text-slate-500">Subscription Status</span>
                <p className="font-semibold">
                  {inspectOrg.subscription?.effectiveStatus ?? inspectOrg.subscriptionStatus} (
                  {inspectOrg.planPlaceholder || "₹1,000/month"})
                </p>
              </div>
              {inspectOrg.subscriptionExpiryDate ? (
                <div>
                  <span className="text-slate-500">Subscription Expiry</span>
                  <p>{formatDateTimeIST(inspectOrg.subscriptionExpiryDate)}</p>
                </div>
              ) : null}
              {inspectOrg.classesTaught?.length ? (
                <div>
                  <span className="text-slate-500">Classes Taught</span>
                  <p>{inspectOrg.classesTaught.join(", ")}</p>
                </div>
              ) : null}
              {inspectOrg.subjectsTaught?.length ? (
                <div>
                  <span className="text-slate-500">Subjects Taught</span>
                  <p>{inspectOrg.subjectsTaught.join(", ")}</p>
                </div>
              ) : null}
              <div>
                <span className="text-slate-500">Email &amp; Phone</span>
                <p>{inspectOrg.email} &bull; {inspectOrg.phone}</p>
              </div>
              <div>
                <span className="text-slate-500">Capacity Usage</span>
                <p className="font-bold text-navy-900">
                  {inspectOrg.studentCount} / {inspectOrg.maxStudentCapacity} students
                </p>
              </div>
              <div>
                <span className="text-slate-500">Examinations</span>
                <p className="font-bold">{inspectOrg.examinationCount}</p>
              </div>
              <div>
                <span className="text-slate-500">Created</span>
                <p>{formatDateTimeIST(inspectOrg.createdAt)}</p>
              </div>
            </div>
          </div>
        ) : null}
      </ModalDialog>

      {/* Reset Admin Password Modal */}
      <ModalDialog
        open={Boolean(resetTarget)}
        onClose={() => setResetTarget(null)}
        title={`Reset Org Admin Credentials — ${resetTarget?.name ?? ""}`}
        maxWidthClass="max-w-md"
      >
        <form onSubmit={handleResetPassword} className="space-y-4">
          <p className="text-xs text-slate-600">
            Permanent Admin ID:{" "}
            <strong className="font-mono">
              {resetTarget?.adminCode ?? resetTarget?.adminUserId?.username}
            </strong>
          </p>
          <div className="space-y-1.5">
            <label htmlFor="org-reset-pw" className="text-sm font-medium text-slate-800">
              New Temporary Password (Optional — leave blank to auto-generate)
            </label>
            <Input
              id="org-reset-pw"
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="Leave blank to auto-generate secure password"
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setResetTarget(null)}>
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? "Resetting..." : "Generate / Reset Password"}
            </Button>
          </div>
        </form>
      </ModalDialog>

      {/* Issued Admin Credentials Modal */}
      <ModalDialog
        open={Boolean(issuedCreds)}
        onClose={() => setIssuedCreds(null)}
        title="Organization Admin Credentials"
        description="Permanent Admin ID and temporary initial password (shown once)."
        maxWidthClass="max-w-md"
      >
        {issuedCreds ? (
          <div className="space-y-4 text-xs">
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 space-y-2">
              <div>
                <span className="text-slate-600">Organization:</span>{" "}
                <strong className="text-navy-900">{issuedCreds.orgName}</strong>
              </div>
              <div>
                <span className="text-slate-600">Permanent Admin ID:</span>{" "}
                <strong className="font-mono text-sm text-navy-900">
                  {issuedCreds.adminId}
                </strong>
              </div>
              <div>
                <span className="text-slate-600">Temporary Password:</span>{" "}
                <strong className="font-mono text-sm text-emerald-900">
                  {issuedCreds.temporaryPassword}
                </strong>
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() =>
                  navigator.clipboard?.writeText(
                    `Admin ID: ${issuedCreds.adminId}\nTemporary Password: ${issuedCreds.temporaryPassword}`
                  )
                }
              >
                Copy Credentials
              </Button>
              <Button type="button" onClick={() => setIssuedCreds(null)}>
                Done
              </Button>
            </div>
          </div>
        ) : null}
      </ModalDialog>
    </div>
  );
}
