"use client";

import * as React from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  Building2,
  UserCheck,
  Plus,
  X,
  Check,
  CheckCircle2,
  AlertCircle,
  ShieldCheck,
  Clock,
  Mail,
  Phone,
  MapPin,
  Users,
  UserPlus,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PotionActionButton } from "@/components/ui/potion-action-button";
import {
  RazorpayCheckoutButton,
  type RazorpaySuccessResponse,
} from "@/components/payments/razorpay-checkout-button";
import { postJsonWithRetry } from "@/lib/safe-fetch";
import {
  SUBSCRIPTION_TIERS,
  calculateSubscriptionPlan,
  getSubscriptionTier,
  recommendTierForStudentCount,
  formatInr,
  type SubscriptionPlanId,
} from "@/lib/subscription";
import { formatDateTimeIST } from "@/lib/utils";

const SUGGESTED_CLASSES = [
  "Class 6",
  "Class 7",
  "Class 8",
  "Class 9",
  "Class 10",
  "Class 11",
  "Class 12",
  "Dropper",
  "Foundation",
];

const SUGGESTED_SUBJECTS = [
  "Physics",
  "Chemistry",
  "Maths",
  "Biology",
  "English",
  "Computer Science",
];

interface CheckoutOrder {
  provider: string;
  orderId: string;
  amountInr: number;
  currency: string;
  checkoutSignature: string;
}

interface RegisteredOrg {
  _id: string;
  orgCode: string;
  name: string;
  type: "COACHING_CENTRE" | "PRIVATE_TUTOR";
  subscriptionPlan?: string;
  subscriptionAmountInr: number;
  maxStudentCapacity?: number;
  subscriptionStartDate?: string;
  subscriptionExpiryDate?: string;
  paymentReference?: string;
}

export function RegisterForm({
  platformName,
  initialOrgType,
  embedded = false,
  onOrgTypeChange,
}: {
  platformName: string;
  platformTagline?: string;
  platformLogoUrl?: string;
  initialOrgType?: "COACHING_CENTRE" | "PRIVATE_TUTOR";
  embedded?: boolean;
  onOrgTypeChange?: (next: "COACHING_CENTRE" | "PRIVATE_TUTOR") => void;
}) {
  const searchParams = useSearchParams();
  const resolvedInitial =
    initialOrgType ??
    (searchParams.get("type") === "PRIVATE_TUTOR" ? "PRIVATE_TUTOR" : "COACHING_CENTRE");

  const [orgType, setOrgType] = React.useState<"COACHING_CENTRE" | "PRIVATE_TUTOR">(
    resolvedInitial
  );
  React.useEffect(() => {
    if (initialOrgType) {
      setOrgType(initialOrgType);
      return;
    }
    const t = searchParams.get("type");
    if (t === "COACHING_CENTRE" || t === "PRIVATE_TUTOR") {
      setOrgType(t);
    }
  }, [initialOrgType, searchParams]);

  const selectOrgType = (next: "COACHING_CENTRE" | "PRIVATE_TUTOR") => {
    setOrgType(next);
    onOrgTypeChange?.(next);
  };

  const [step, setStep] = React.useState<"FORM" | "PAYMENT" | "DONE">("FORM");
  const [name, setName] = React.useState("");
  const [ownerName, setOwnerName] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [phone, setPhone] = React.useState("");
  const [address, setAddress] = React.useState("");
  const [teachingExperience, setTeachingExperience] = React.useState("");

  const [classesTaught, setClassesTaught] = React.useState<string[]>(["Class 11", "Class 12"]);
  const [showCustomClass, setShowCustomClass] = React.useState(false);
  const [customClass, setCustomClass] = React.useState("");

  const [subjectsTaught, setSubjectsTaught] = React.useState<string[]>([
    "Physics",
    "Chemistry",
    "Maths",
  ]);
  const [showCustomSubject, setShowCustomSubject] = React.useState(false);
  const [customSubject, setCustomSubject] = React.useState("");

  const [currentStudentCount, setCurrentStudentCount] = React.useState(25);
  const [selectedPlanId, setSelectedPlanId] = React.useState<SubscriptionPlanId>("M1_30");
  const [maxStudentCapacity, setMaxStudentCapacity] = React.useState(30);
  const [useCustomDuration, setUseCustomDuration] = React.useState(false);
  const [customMonths, setCustomMonths] = React.useState(4);
  const [customCapacity, setCustomCapacity] = React.useState<30 | 50>(50);

  const selectedTier = React.useMemo(
    () => getSubscriptionTier(selectedPlanId, maxStudentCapacity),
    [selectedPlanId, maxStudentCapacity]
  );

  const applyCustomPlan = (months: number, capacity: 30 | 50) => {
    const safeMonths = Math.max(1, Math.min(36, Math.floor(months || 1)));
    const safeCap: 30 | 50 = currentStudentCount > 30 ? 50 : capacity;
    const plan = calculateSubscriptionPlan(safeMonths, safeCap);
    setUseCustomDuration(true);
    setCustomMonths(safeMonths);
    setCustomCapacity(safeCap);
    setSelectedPlanId(plan.id);
    setMaxStudentCapacity(plan.maxStudents);
  };

  const selectPlan = (planId: SubscriptionPlanId) => {
    const tier = getSubscriptionTier(planId);
    setUseCustomDuration(false);
    setSelectedPlanId(tier.id);
    setMaxStudentCapacity(tier.maxStudents);
  };

  const [registeredOrg, setRegisteredOrg] = React.useState<RegisteredOrg | null>(null);
  const [checkoutOrder, setCheckoutOrder] = React.useState<CheckoutOrder | null>(null);

  const [submitting, setSubmitting] = React.useState(false);
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);

  const addTag = (
    raw: string,
    list: string[],
    setter: React.Dispatch<React.SetStateAction<string[]>>,
    clearInput?: () => void
  ) => {
    const val = raw.trim();
    if (!val) return;
    if (!list.some((x) => x.toLowerCase() === val.toLowerCase())) {
      setter([...list, val]);
    }
    clearInput?.();
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (classesTaught.length === 0) {
      setErrorMsg("Please select or add at least one class.");
      return;
    }
    if (subjectsTaught.length === 0) {
      setErrorMsg("Please select or add at least one subject.");
      return;
    }

    setSubmitting(true);
    try {
      const { res, data: json } = await postJsonWithRetry("/api/public/register", {
        type: orgType,
        name: name.trim(),
        ownerName: ownerName.trim() || name.trim(),
        email: email.trim(),
        phone: phone.trim(),
        address: address.trim(),
        teachingExperience: teachingExperience.trim() || undefined,
        classesTaught,
        subjectsTaught,
        currentStudentCount: Number(currentStudentCount),
        maxStudentCapacity: selectedTier.maxStudents,
        planId: selectedTier.id,
      });

      if (!res.ok) {
        const apiError =
          json && typeof json.error === "string"
            ? json.error
            : `Registration request failed (HTTP ${res.status}). Please retry.`;
        setErrorMsg(apiError);
        return;
      }

      if (!json || !json.organization || !json.checkoutOrder) {
        setErrorMsg("Unexpected server response while creating registration.");
        return;
      }

      setRegisteredOrg(json.organization as RegisteredOrg);
      setCheckoutOrder(json.checkoutOrder as CheckoutOrder);
      setStep("PAYMENT");
    } catch {
      setErrorMsg(
        "Unable to reach the registration server. Please confirm the server is running and try again."
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleRazorpaySuccess = async (rzpResponse: RazorpaySuccessResponse) => {
    if (!registeredOrg) return;
    setErrorMsg(null);
    setSubmitting(true);

    try {
      const res = await fetch("/api/public/subscription/pay", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          organizationId: registeredOrg._id,
          planId: selectedTier.id,
          razorpay_order_id: rzpResponse.razorpay_order_id,
          razorpay_payment_id: rzpResponse.razorpay_payment_id,
          razorpay_signature: rzpResponse.razorpay_signature,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setErrorMsg(json.error || "Payment verification failed.");
        return;
      }
      setRegisteredOrg(json.organization);
      setStep("DONE");
    } catch {
      setErrorMsg("Network error recording verified payment.");
    } finally {
      setSubmitting(false);
    }
  };

  const customClassesAdded = classesTaught.filter((c) => !SUGGESTED_CLASSES.includes(c));
  const customSubjectsAdded = subjectsTaught.filter((s) => !SUGGESTED_SUBJECTS.includes(s));

  return (
    <div className="w-full">
      <div
        className={
          embedded
            ? "bg-transparent"
            : "rounded-2xl border border-[#9DBEB8]/60 bg-white p-6 sm:p-8 lg:p-10 shadow-sm"
        }
      >
        {/* Top Header + Coaching Center / Private Teacher Toggle */}
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-[28px] font-display font-bold tracking-tight text-[#194350]">
              {orgType === "COACHING_CENTRE"
                ? "Register Your Coaching Center"
                : "Register as a Private Tuition Teacher"}
            </h1>
            <p className="mt-1 text-sm text-[#245361]">
              {orgType === "COACHING_CENTRE"
                ? "Create an institutional CBT account to schedule mock tests, manage batches, and issue Unique Student IDs."
                : "Create your classroom CBT account to schedule mock tests, track progress, and issue Unique Student IDs."}
            </p>
          </div>

          <div
            role="group"
            aria-label="Organization type"
            className="inline-flex rounded-xl bg-[#9DBEB8]/25 p-1 border border-[#9DBEB8]/50 shrink-0 self-start"
          >
            <button
              type="button"
              onClick={() => selectOrgType("COACHING_CENTRE")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                orgType === "COACHING_CENTRE"
                  ? "bg-[#194350] text-white shadow-sm"
                  : "text-[#194350] hover:bg-white/60"
              }`}
            >
              <Building2 className="h-3.5 w-3.5" aria-hidden="true" />
              Coaching Center
            </button>
            <button
              type="button"
              onClick={() => selectOrgType("PRIVATE_TUTOR")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                orgType === "PRIVATE_TUTOR"
                  ? "bg-[#194350] text-white shadow-sm"
                  : "text-[#194350] hover:bg-white/60"
              }`}
            >
              <UserCheck className="h-3.5 w-3.5" aria-hidden="true" />
              Private Teacher
            </button>
          </div>
        </div>

        {errorMsg ? (
          <div
            role="alert"
            className="mt-5 flex items-start gap-2 rounded-xl border border-[#FF8882] bg-[#FFC2B4]/35 p-3.5 text-sm text-[#194350]"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#194350]" aria-hidden="true" />
            <span>{errorMsg}</span>
          </div>
        ) : null}

        {step === "FORM" ? (
          <form onSubmit={handleRegisterSubmit} className="mt-6 space-y-5">
            {/* Row 1: Org Name + Owner Name */}
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label htmlFor="reg-name" className="block text-xs font-semibold text-[#194350]">
                  {orgType === "COACHING_CENTRE"
                    ? "Coaching Center Name"
                    : "Tuition / Classroom Name"}
                </label>
                <Input
                  id="reg-name"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="bg-white border-[#9DBEB8]/70 focus:border-[#194350]"
                  placeholder={
                    orgType === "COACHING_CENTRE"
                      ? "Vanguard Science Academy"
                      : "Prof. Sharma Physics Classroom"
                  }
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="reg-owner" className="block text-xs font-semibold text-[#194350]">
                  {orgType === "COACHING_CENTRE" ? "Owner Full Name" : "Teacher Full Name"}
                </label>
                <Input
                  id="reg-owner"
                  required
                  value={ownerName}
                  onChange={(e) => setOwnerName(e.target.value)}
                  className="bg-white border-[#9DBEB8]/70 focus:border-[#194350]"
                  placeholder="Dr. Rajeshwar Kulkarni"
                />
              </div>
            </div>

            {/* Row 2: Email + Phone with icons */}
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label htmlFor="reg-email" className="block text-xs font-semibold text-[#194350]">
                  Email Address
                </label>
                <div className="relative">
                  <Mail
                    className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#6F9B97]"
                    aria-hidden="true"
                  />
                  <Input
                    id="reg-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="pl-10 bg-white border-[#9DBEB8]/70 focus:border-[#194350]"
                    placeholder="admin@vanguardacademy.edu"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="reg-phone" className="block text-xs font-semibold text-[#194350]">
                  Phone Number
                </label>
                <div className="relative">
                  <Phone
                    className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#6F9B97]"
                    aria-hidden="true"
                  />
                  <Input
                    id="reg-phone"
                    type="tel"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="pl-10 bg-white border-[#9DBEB8]/70 focus:border-[#194350]"
                    placeholder="+91 98765 43210"
                  />
                </div>
              </div>
            </div>

            {/* Row 3: Address */}
            <div className="space-y-1.5">
              <label htmlFor="reg-addr" className="block text-xs font-semibold text-[#194350]">
                Address
              </label>
              <div className="relative">
                <MapPin
                  className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#6F9B97]"
                  aria-hidden="true"
                />
                <Input
                  id="reg-addr"
                  required
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  className="pl-10 bg-white border-[#9DBEB8]/70 focus:border-[#194350]"
                  placeholder="Plot 42, Sector 14, Knowledge Park, Kota, Rajasthan"
                />
              </div>
            </div>

            {orgType === "PRIVATE_TUTOR" ? (
              <div className="space-y-1.5">
                <label htmlFor="reg-exp" className="block text-xs font-semibold text-[#194350]">
                  Teaching Experience (Optional)
                </label>
                <Input
                  id="reg-exp"
                  value={teachingExperience}
                  onChange={(e) => setTeachingExperience(e.target.value)}
                  className="bg-white border-[#9DBEB8]/70 focus:border-[#194350]"
                  placeholder="e.g. 10 Years NEET / JEE Coaching"
                />
              </div>
            ) : null}

            {/* Row 4: Enrolled Students + Capacity */}
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label htmlFor="reg-curr" className="block text-xs font-semibold text-[#194350]">
                  Enrolled Students
                </label>
                <div className="relative">
                  <Users
                    className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#6F9B97]"
                    aria-hidden="true"
                  />
                  <Input
                    id="reg-curr"
                    type="number"
                    min={0}
                    max={50}
                    required
                    value={currentStudentCount}
                    onChange={(e) => {
                      const nextCount = Number(e.target.value);
                      setCurrentStudentCount(nextCount);
                      if (nextCount > 30) {
                        if (useCustomDuration) {
                          applyCustomPlan(customMonths, 50);
                        } else if (selectedPlanId === "M1_30") {
                          const recommended = recommendTierForStudentCount(nextCount);
                          setSelectedPlanId(recommended.id);
                          setMaxStudentCapacity(recommended.maxStudents);
                        }
                      }
                    }}
                    className="pl-10 bg-white border-[#9DBEB8]/70 focus:border-[#194350]"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="reg-cap" className="block text-xs font-semibold text-[#194350]">
                  Plan Student Capacity
                </label>
                <div className="relative">
                  <UserPlus
                    className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#6F9B97]"
                    aria-hidden="true"
                  />
                  <Input
                    id="reg-cap"
                    type="number"
                    readOnly
                    value={selectedTier.maxStudents}
                    className="pl-10 bg-[#F4F8F7] border-[#9DBEB8]/70 text-[#194350] font-semibold"
                  />
                </div>
              </div>
            </div>

            {/* Row 4B: Choose Subscription Plan */}
            <div className="space-y-2.5 pt-1">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[#194350]">
                  Select Subscription Plan *
                </span>
                <span className="text-[11px] text-[#306270]">
                  Choose duration &amp; student capacity
                </span>
              </div>
              <div className="grid gap-2.5 sm:grid-cols-2">
                {SUBSCRIPTION_TIERS.map((tier) => {
                  const active = !useCustomDuration && selectedPlanId === tier.id;
                  const tooSmall = currentStudentCount > tier.maxStudents;
                  return (
                    <button
                      key={tier.id}
                      type="button"
                      disabled={tooSmall}
                      onClick={() => selectPlan(tier.id)}
                      className={`flex flex-col justify-between rounded-xl border p-3.5 text-left transition-all ${
                        active
                          ? "border-[#194350] bg-[#194350]/5 ring-2 ring-[#194350]/20"
                          : "border-[#9DBEB8]/70 bg-white hover:border-[#194350]/60"
                      } disabled:opacity-45 disabled:cursor-not-allowed`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span className="text-base font-bold text-[#194350]">
                          {formatInr(tier.amountInr)}
                        </span>
                        {tier.badge ? (
                          <span className="rounded-full bg-[#FFC2B4]/60 px-2 py-0.5 text-[10px] font-bold text-[#194350]">
                            {tier.badge}
                          </span>
                        ) : null}
                      </div>
                      <p className="mt-1 text-xs font-semibold text-[#194350]">
                        {tier.durationMonths} {tier.durationMonths === 1 ? "Month" : "Months"} ({tier.durationDays} days)
                      </p>
                      <p className="text-[11px] text-[#306270]">
                        Up to {tier.maxStudents} students
                        {tooSmall ? " (increase needed)" : ""}
                      </p>
                    </button>
                  );
                })}
              </div>

              {/* Multi-Month Custom Plan Builder (4, 5, 6, 7+ months) */}
              <div
                className={`rounded-xl border p-4 transition-all space-y-3 ${
                  useCustomDuration
                    ? "border-[#194350] bg-[#194350]/5 ring-2 ring-[#194350]/20"
                    : "border-[#9DBEB8]/70 bg-[#F8FBFA]"
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-xs font-bold text-[#194350]">
                      Custom Multi-Month Plan (4, 5, 6, 7+ Months)
                    </p>
                    <p className="text-[11px] text-[#306270]">
                      30 students: ₹1,000 × months &bull; 50 students (4+ mos): ₹1,500 × months − ₹500
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      useCustomDuration
                        ? selectPlan(currentStudentCount > 30 ? "M1_50" : "M1_30")
                        : applyCustomPlan(customMonths, currentStudentCount > 30 ? 50 : customCapacity)
                    }
                    className={`rounded-full px-3 py-1 text-[11px] font-semibold border transition-colors ${
                      useCustomDuration
                        ? "border-[#194350] bg-[#194350] text-white"
                        : "border-[#194350]/40 bg-white text-[#194350] hover:bg-[#194350]/5"
                    }`}
                  >
                    {useCustomDuration ? "Using Custom Plan" : "Customize Months"}
                  </button>
                </div>

                {useCustomDuration ? (
                  <div className="grid gap-3 sm:grid-cols-2 pt-1">
                    <div className="space-y-1.5">
                      <span className="block text-[11px] font-semibold text-[#194350]">
                        Student Capacity
                      </span>
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          disabled={currentStudentCount > 30}
                          onClick={() => applyCustomPlan(customMonths, 30)}
                          className={`rounded-lg border px-3 py-2 text-xs font-semibold transition-colors ${
                            customCapacity === 30
                              ? "border-[#194350] bg-[#194350] text-white"
                              : "border-[#9DBEB8]/80 bg-white text-[#194350]"
                          } disabled:opacity-45 disabled:cursor-not-allowed`}
                        >
                          30 Students
                        </button>
                        <button
                          type="button"
                          onClick={() => applyCustomPlan(customMonths, 50)}
                          className={`rounded-lg border px-3 py-2 text-xs font-semibold transition-colors ${
                            customCapacity === 50
                              ? "border-[#194350] bg-[#194350] text-white"
                              : "border-[#9DBEB8]/80 bg-white text-[#194350]"
                          }`}
                        >
                          50 Students
                        </button>
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <label
                        htmlFor="reg-custom-months"
                        className="block text-[11px] font-semibold text-[#194350]"
                      >
                        Number of Months (4, 5, 6, 7...)
                      </label>
                      <div className="flex items-center gap-1.5">
                        {[4, 5, 6, 7, 12].map((m) => (
                          <button
                            key={m}
                            type="button"
                            onClick={() => applyCustomPlan(m, customCapacity)}
                            className={`rounded-lg border px-2 py-1.5 text-[11px] font-semibold ${
                              customMonths === m
                                ? "border-[#194350] bg-[#194350] text-white"
                                : "border-[#9DBEB8]/80 bg-white text-[#194350]"
                            }`}
                          >
                            {m}m
                          </button>
                        ))}
                        <Input
                          id="reg-custom-months"
                          type="number"
                          min={1}
                          max={36}
                          value={customMonths}
                          onChange={(e) => applyCustomPlan(Number(e.target.value), customCapacity)}
                          className="h-8 w-16 bg-white px-2 text-xs font-bold text-[#194350]"
                        />
                      </div>
                    </div>

                    <div className="sm:col-span-2 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#9DBEB8]/60 bg-white px-3 py-2 text-xs">
                      <span className="text-[#306270]">
                        {customCapacity === 30
                          ? `₹1,000 × ${customMonths} ${customMonths === 1 ? "month" : "months"}`
                          : customMonths >= 4
                          ? `(₹1,500 × ${customMonths} months) − ₹500`
                          : selectedTier.shortLabel}
                        {" · "}
                        {selectedTier.durationDays} days validity
                      </span>
                      <strong className="text-sm text-[#194350]">
                        Total: {formatInr(selectedTier.amountInr)}
                      </strong>
                    </div>
                  </div>
                ) : null}
              </div>
            </div>

            {/* Row 5: Class Selection */}
            <div className="space-y-2.5 pt-1">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[#194350]">Class Selection</span>
                <span className="text-[11px] text-[#306270]">Select all applicable batches</span>
              </div>
              <div className="flex flex-wrap gap-2">
                {[...SUGGESTED_CLASSES, ...customClassesAdded].map((c) => {
                  const active = classesTaught.includes(c);
                  return (
                    <button
                      key={c}
                      type="button"
                      onClick={() =>
                        active
                          ? setClassesTaught((prev) => prev.filter((x) => x !== c))
                          : addTag(c, classesTaught, setClassesTaught)
                      }
                      className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs border transition-colors ${
                        active
                          ? "bg-[#9DBEB8]/35 border-[#194350]/50 text-[#194350] font-semibold"
                          : "bg-white border-[#9DBEB8]/70 text-[#194350]/80 hover:border-[#194350]"
                      }`}
                    >
                      {active ? <Check className="h-3.5 w-3.5 text-[#194350]" aria-hidden="true" /> : null}
                      <span>{c}</span>
                    </button>
                  );
                })}
                <button
                  type="button"
                  onClick={() => setShowCustomClass((v) => !v)}
                  className="inline-flex items-center gap-1 rounded-full px-3.5 py-1.5 text-xs border border-[#9DBEB8]/70 bg-white text-[#194350]/80 hover:border-[#194350]"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Other</span>
                </button>
              </div>
              {showCustomClass ? (
                <div className="flex gap-2 pt-1">
                  <Input
                    value={customClass}
                    onChange={(e) => setCustomClass(e.target.value)}
                    placeholder="Add custom class (e.g. Crash Course, Olympiad)"
                    className="bg-white border-[#9DBEB8]/70"
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        addTag(customClass, classesTaught, setClassesTaught, () => {
                          setCustomClass("");
                          setShowCustomClass(false);
                        });
                      }
                    }}
                  />
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() =>
                      addTag(customClass, classesTaught, setClassesTaught, () => {
                        setCustomClass("");
                        setShowCustomClass(false);
                      })
                    }
                  >
                    Add
                  </Button>
                </div>
              ) : null}
            </div>

            {/* Row 6: Subject Selection */}
            <div className="space-y-2.5 pt-1">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[#194350]">Subject Selection</span>
                <span className="text-[11px] text-[#306270]">
                  {orgType === "COACHING_CENTRE"
                    ? "Core subjects taught at your center"
                    : "Core subjects taught in your classes"}
                </span>
              </div>
              <div className="flex flex-wrap gap-2">
                {[...SUGGESTED_SUBJECTS, ...customSubjectsAdded].map((s) => {
                  const active = subjectsTaught.includes(s);
                  return (
                    <button
                      key={s}
                      type="button"
                      onClick={() =>
                        active
                          ? setSubjectsTaught((prev) => prev.filter((x) => x !== s))
                          : addTag(s, subjectsTaught, setSubjectsTaught)
                      }
                      className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs border transition-colors ${
                        active
                          ? "bg-[#9DBEB8]/35 border-[#194350]/50 text-[#194350] font-semibold"
                          : "bg-white border-[#9DBEB8]/70 text-[#194350]/80 hover:border-[#194350]"
                      }`}
                    >
                      {active ? <Check className="h-3.5 w-3.5 text-[#194350]" aria-hidden="true" /> : null}
                      <span>{s}</span>
                    </button>
                  );
                })}
                <button
                  type="button"
                  onClick={() => setShowCustomSubject((v) => !v)}
                  className="inline-flex items-center gap-1 rounded-full px-3.5 py-1.5 text-xs border border-[#9DBEB8]/70 bg-white text-[#194350]/80 hover:border-[#194350]"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Other</span>
                </button>
              </div>
              {showCustomSubject ? (
                <div className="flex gap-2 pt-1">
                  <Input
                    value={customSubject}
                    onChange={(e) => setCustomSubject(e.target.value)}
                    placeholder="Add custom subject (e.g. Organic Chemistry)"
                    className="bg-white border-[#9DBEB8]/70"
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        addTag(customSubject, subjectsTaught, setSubjectsTaught, () => {
                          setCustomSubject("");
                          setShowCustomSubject(false);
                        });
                      }
                    }}
                  />
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() =>
                      addTag(customSubject, subjectsTaught, setSubjectsTaught, () => {
                        setCustomSubject("");
                        setShowCustomSubject(false);
                      })
                    }
                  >
                    Add
                  </Button>
                </div>
              ) : null}
            </div>

            {/* Submit Button & Footer Caption */}
            <div className="pt-2 space-y-3">
              <PotionActionButton type="submit" loading={submitting}>
                {submitting
                  ? "Submitting..."
                  : orgType === "COACHING_CENTRE"
                  ? `Register Coaching Center (${formatInr(selectedTier.amountInr)} / ${selectedTier.durationMonths} mo)`
                  : `Register Private Tuition Teacher (${formatInr(selectedTier.amountInr)} / ${selectedTier.durationMonths} mo)`}
              </PotionActionButton>
              <p className="text-center text-xs text-[#306270]">
                By registering, you agree to {platformName}&apos;s Academic Integrity &amp; Data
                Protection standards.
              </p>
            </div>
          </form>
        ) : step === "PAYMENT" && registeredOrg && checkoutOrder ? (
          <div className="mt-6 space-y-5">
            <div className="rounded-xl border border-[#9DBEB8]/60 bg-[#F4F8F7] p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-[#306270]">
                    SaaS Subscription Checkout
                  </p>
                  <h2 className="text-lg font-bold text-[#194350]">{registeredOrg.name}</h2>
                  <p className="font-mono text-xs text-[#245361]">
                    Organization Code: {registeredOrg.orgCode}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-2xl font-bold text-[#194350]">
                    {formatInr(selectedTier.amountInr)}
                  </p>
                  <p className="text-xs text-[#306270]">
                    {selectedTier.durationMonths}{" "}
                    {selectedTier.durationMonths === 1 ? "month" : "months"} ({selectedTier.durationDays} days) &bull; Up to{" "}
                    {selectedTier.maxStudents} students
                  </p>
                </div>
              </div>

              <div className="border-t border-[#9DBEB8]/50 pt-3 grid gap-2 text-xs text-[#245361] sm:grid-cols-2">
                <div>
                  Gateway:{" "}
                  <strong className="text-[#194350]">Razorpay Standard Checkout</strong>
                </div>
                <div>
                  Selected Plan:{" "}
                  <strong className="text-[#194350]">{selectedTier.name}</strong>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-start justify-between gap-3">
              <Button type="button" variant="outline" onClick={() => setStep("FORM")}>
                <X className="h-4 w-4" aria-hidden="true" />
                Edit Details / Change Plan
              </Button>
              <RazorpayCheckoutButton
                amountPaise={selectedTier.amountInr * 100}
                receipt={`reg_${registeredOrg.orgCode}`.slice(0, 40)}
                name={platformName}
                description={`HSCBT ${selectedTier.name}`}
                prefill={{
                  name: ownerName.trim() || name.trim(),
                  email: email.trim(),
                  contact: phone.trim(),
                }}
                notes={{
                  organizationId: registeredOrg._id,
                  orgCode: registeredOrg.orgCode,
                  planId: selectedTier.id,
                  purpose: "INITIAL_SUBSCRIPTION",
                }}
                buttonLabel={`Pay ${formatInr(selectedTier.amountInr)} with Razorpay`}
                busyLabel={submitting ? "Activating Account..." : "Opening Razorpay Checkout..."}
                disabled={submitting}
                onPaymentSuccess={handleRazorpaySuccess}
                onPaymentError={(message) => setErrorMsg(message)}
              />
            </div>
          </div>
        ) : registeredOrg ? (
          <div className="mt-6 space-y-5">
            <div className="rounded-xl border border-[#9DBEB8] bg-[#9DBEB8]/20 p-5 space-y-3">
              <div className="flex items-center gap-2 text-[#194350]">
                <CheckCircle2 className="h-6 w-6 shrink-0" aria-hidden="true" />
                <h2 className="text-lg font-bold">
                  Registration &amp; {formatInr(registeredOrg.subscriptionAmountInr || selectedTier.amountInr)} Subscription Submitted!
                </h2>
              </div>
              <p className="text-sm text-[#194350]">
                Your payment has been verified and recorded. Your registration is now{" "}
                <strong>awaiting Platform Owner verification &amp; approval</strong>.
              </p>
              <div className="grid gap-2 rounded-lg bg-white p-4 text-xs border border-[#9DBEB8]/60 sm:grid-cols-2">
                <div>
                  <span className="text-[#306270]">Organization Name:</span>{" "}
                  <strong className="text-[#194350]">{registeredOrg.name}</strong>
                </div>
                <div>
                  <span className="text-[#306270]">Organization Code:</span>{" "}
                  <strong className="font-mono text-[#194350]">{registeredOrg.orgCode}</strong>
                </div>
                <div>
                  <span className="text-[#306270]">Payment Reference:</span>{" "}
                  <strong className="font-mono text-[#194350]">
                    {registeredOrg.paymentReference}
                  </strong>
                </div>
                <div>
                  <span className="text-[#306270]">Plan Paid:</span>{" "}
                  <strong className="text-[#194350]">
                    {formatInr(registeredOrg.subscriptionAmountInr || selectedTier.amountInr)} ({selectedTier.shortLabel})
                  </strong>
                </div>
                {registeredOrg.subscriptionExpiryDate ? (
                  <div className="sm:col-span-2">
                    <span className="text-[#306270]">Cycle Valid Until (upon activation):</span>{" "}
                    <strong className="text-[#194350]">
                      {formatDateTimeIST(registeredOrg.subscriptionExpiryDate)}
                    </strong>
                  </div>
                ) : null}
              </div>
            </div>

            <div className="rounded-xl border border-[#FFC2B4] bg-[#FFC2B4]/30 p-4 text-xs text-[#194350] flex items-start gap-2.5">
              <Clock className="h-4 w-4 shrink-0 mt-0.5 text-[#194350]" aria-hidden="true" />
              <p>
                Once the Platform Owner approves your request, your{" "}
                <strong>permanent unique Admin ID</strong> and temporary initial password will
                be activated for{" "}
                <strong>
                  {registeredOrg.type === "COACHING_CENTRE"
                    ? "Coaching Center Login"
                    : "Private Tuition Teacher Login"}
                </strong>
                .
              </p>
            </div>

            <div className="flex flex-wrap justify-between gap-3">
              <Link
                href="/"
                className="inline-flex min-h-10 items-center justify-center rounded-xl border border-[#9DBEB8] px-4 py-2 text-sm font-medium text-[#194350] hover:bg-[#9DBEB8]/15"
              >
                Return Home
              </Link>
              <Link
                href={
                  registeredOrg.type === "COACHING_CENTRE"
                    ? "/tutor?type=COACHING_CENTRE&mode=login"
                    : "/tutor?type=PRIVATE_TUTOR&mode=login"
                }
                className="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl bg-[#194350] px-5 py-2 text-sm font-semibold text-white hover:bg-[#102D37]"
              >
                <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                Go to Portal Sign In
              </Link>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}
