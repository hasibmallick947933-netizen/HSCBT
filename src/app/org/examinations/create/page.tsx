"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Plus,
  Trash2,
  ShieldAlert,
  ArrowUp,
  ArrowDown,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Select, Textarea } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { MathRenderer } from "@/components/ui/math-renderer";
import { EXAM_TEMPLATE_PRESETS } from "@/lib/exam-templates";
import {
  ManualQuestionForm,
  type OrgBankRef,
  type OrgClassRef,
  type OrgQuestionItem,
  type OrgSubjectRef,
} from "@/components/org/manual-question-form";
import type { ExamTemplateType, ViolationPolicy } from "@/models/Examination";

interface BatchRef {
  _id: string;
  name: string;
  code: string;
  classId?: { _id: string; name: string };
}

interface WizardSection {
  name: string;
  subjectId: string;
  subjectName: string;
  questionIds: string[];
  defaultPositiveMarks: number;
  defaultNegativeMarks: number;
  defaultUnansweredMarks: number;
}

const STEPS = [
  "1. Details",
  "2. Classes",
  "3. Batches",
  "4. Subjects",
  "5. Questions",
  "6. Marking",
  "7. Schedule & Policy",
  "8. Review & Publish",
];

function toLocalDatetimeInput(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`;
}

export default function OrgCreateExaminationWizardPage() {
  const router = useRouter();
  const [step, setStep] = React.useState(0);

  const [classes, setClasses] = React.useState<OrgClassRef[]>([]);
  const [batches, setBatches] = React.useState<BatchRef[]>([]);
  const [subjects, setSubjects] = React.useState<OrgSubjectRef[]>([]);
  const [banks, setBanks] = React.useState<OrgBankRef[]>([]);
  const [questions, setQuestions] = React.useState<OrgQuestionItem[]>([]);
  const [inlineOpen, setInlineOpen] = React.useState(false);

  // Step 1
  const [title, setTitle] = React.useState("");
  const [description, setDescription] = React.useState("");
  const [instructions, setInstructions] = React.useState("");
  const [examCategory, setExamCategory] = React.useState("Unit Test");
  const [templateType, setTemplateType] = React.useState<ExamTemplateType>("CUSTOM");

  // Step 2 & 3
  const [assignAllOrgStudents, setAssignAllOrgStudents] = React.useState(false);
  const [selectedClassIds, setSelectedClassIds] = React.useState<string[]>([]);
  const [selectedBatchIds, setSelectedBatchIds] = React.useState<string[]>([]);

  // Step 4, 5, 6
  const [sections, setSections] = React.useState<WizardSection[]>([]);
  const [activeSecIdx, setActiveSecIdx] = React.useState(0);
  const [qSearch, setQSearch] = React.useState("");

  // Step 7 — Strict Mode default (SUBMIT_AFTER_1)
  const [startTimeLocal, setStartTimeLocal] = React.useState(() =>
    toLocalDatetimeInput(new Date(Date.now() - 5 * 60_000))
  );
  const [endTimeLocal, setEndTimeLocal] = React.useState(() =>
    toLocalDatetimeInput(new Date(Date.now() + 180 * 60_000))
  );
  const [durationMinutes, setDurationMinutes] = React.useState(60);
  const [lateEntryAllowed, setLateEntryAllowed] = React.useState(true);
  const [lateEntryMinutes, setLateEntryMinutes] = React.useState(15);
  const [maxAttempts, setMaxAttempts] = React.useState(1);
  const [violationPolicy, setViolationPolicy] =
    React.useState<ViolationPolicy>("SUBMIT_AFTER_1");
  const [resultsPublished, setResultsPublished] = React.useState(true);
  const [shuffleQuestions, setShuffleQuestions] = React.useState(false);

  const [submitting, setSubmitting] = React.useState(false);
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);

  React.useEffect(() => {
    Promise.all([
      fetch("/api/org/classes", { cache: "no-store" }).then((r) => r.json()),
      fetch("/api/org/batches", { cache: "no-store" }).then((r) => r.json()),
      fetch("/api/org/subjects", { cache: "no-store" }).then((r) => r.json()),
      fetch("/api/org/question-banks", { cache: "no-store" }).then((r) => r.json()),
      fetch("/api/org/questions", { cache: "no-store" }).then((r) => r.json()),
    ]).then(([cJ, bJ, sJ, qbJ, qJ]) => {
      const cls = cJ.classes ?? [];
      const subs = sJ.subjects ?? [];
      setClasses(cls);
      setBatches(bJ.batches ?? []);
      setSubjects(subs);
      setBanks(qbJ.banks ?? []);
      setQuestions(qJ.questions ?? []);
      if (cls.length > 0) setSelectedClassIds([cls[0]._id]);
      if (subs.length > 0) {
        setSections([
          {
            name: subs[0].name,
            subjectId: subs[0]._id,
            subjectName: subs[0].name,
            questionIds: [],
            defaultPositiveMarks: 4,
            defaultNegativeMarks: 1,
            defaultUnansweredMarks: 0,
          },
        ]);
      }
    });
  }, []);

  const applyTemplate = (t: ExamTemplateType) => {
    setTemplateType(t);
    const preset = EXAM_TEMPLATE_PRESETS[t];
    setDurationMinutes(preset.suggestedDurationMinutes);
    setSections((prev) =>
      prev.map((s) => ({
        ...s,
        defaultPositiveMarks: preset.defaultPositiveMarks,
        defaultNegativeMarks: preset.defaultNegativeMarks,
        defaultUnansweredMarks: preset.defaultUnansweredMarks,
      }))
    );
  };

  const toggleSubjectSection = (sub: OrgSubjectRef) => {
    setSections((prev) => {
      const exists = prev.some((s) => s.subjectId === sub._id);
      if (exists) {
        return prev.filter((s) => s.subjectId !== sub._id);
      }
      const preset = EXAM_TEMPLATE_PRESETS[templateType];
      return [
        ...prev,
        {
          name: sub.name,
          subjectId: sub._id,
          subjectName: sub.name,
          questionIds: [],
          defaultPositiveMarks: preset.defaultPositiveMarks,
          defaultNegativeMarks: preset.defaultNegativeMarks,
          defaultUnansweredMarks: preset.defaultUnansweredMarks,
        },
      ];
    });
    setActiveSecIdx(0);
  };

  const goToStep = (next: number) => {
    setErrorMsg(null);
    if (next > step) {
      if (step === 0 && title.trim().length < 2) {
        setErrorMsg("Enter an examination name.");
        return;
      }
      if (
        step === 2 &&
        !assignAllOrgStudents &&
        selectedClassIds.length === 0 &&
        selectedBatchIds.length === 0
      ) {
        setErrorMsg("Select at least one class, batch, or All Students.");
        return;
      }
      if (step === 3 && sections.length === 0) {
        setErrorMsg("Select at least one subject.");
        return;
      }
    }
    setStep(Math.max(0, Math.min(STEPS.length - 1, next)));
  };

  const qMap = React.useMemo(
    () => new Map(questions.map((q) => [q._id, q])),
    [questions]
  );

  const totalQs = sections.reduce((sum, s) => sum + s.questionIds.length, 0);
  const totalMarks = sections.reduce(
    (sum, s) => sum + s.questionIds.length * s.defaultPositiveMarks,
    0
  );

  const handlePublish = async (publishNow: boolean) => {
    setErrorMsg(null);
    if (publishNow && totalQs === 0) {
      setErrorMsg("Select at least one question before publishing.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/org/examinations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: title.trim(),
          description: description.trim(),
          instructions: instructions.trim(),
          examCategory,
          templateType,
          classIds: selectedClassIds,
          batchIds: selectedBatchIds,
          assignAllOrgStudents,
          sections: sections.map((s) => ({
            ...s,
            questionOverrides: [],
          })),
          startTime: new Date(startTimeLocal).toISOString(),
          endTime: new Date(endTimeLocal).toISOString(),
          durationMinutes: Number(durationMinutes),
          lateEntryAllowed,
          lateEntryMinutes: Number(lateEntryMinutes),
          maxAttempts: Number(maxAttempts),
          violationPolicy,
          resultsPublished,
          shuffleQuestions,
          publishNow,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setErrorMsg(json.error || "Failed to create examination.");
        return;
      }
      router.push(`/org/examinations/${json.examination._id}`);
    } finally {
      setSubmitting(false);
    }
  };

  const activeSec = sections[activeSecIdx];
  const filteredBankQuestions = questions.filter((q) => {
    if (activeSec && q.subjectId && q.subjectId !== activeSec.subjectId) return false;
    if (
      qSearch.trim() &&
      !q.prompt.toLowerCase().includes(qSearch.trim().toLowerCase()) &&
      !(q.chapter || "").toLowerCase().includes(qSearch.trim().toLowerCase())
    ) {
      return false;
    }
    return true;
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-navy-900">
          Universal Examination Creation Wizard
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Create any class/subject test — from a 10-question single-subject quiz to a full multi-subject mock.
        </p>
      </div>

      <nav aria-label="Wizard steps" className="overflow-x-auto">
        <ol className="flex min-w-max items-center gap-2">
          {STEPS.map((label, idx) => (
            <li key={label}>
              <button
                type="button"
                aria-current={step === idx ? "step" : undefined}
                onClick={() => goToStep(idx)}
                className={`rounded-lg px-3 py-2 text-xs font-semibold ${
                  step === idx
                    ? "bg-navy-900 text-white"
                    : idx < step
                    ? "bg-blue-50 text-blue-700 border border-blue-200"
                    : "bg-white text-slate-500 border border-slate-200"
                }`}
              >
                {label}
              </button>
            </li>
          ))}
        </ol>
      </nav>

      {errorMsg ? (
        <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          {errorMsg}
        </div>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle>{STEPS[step]}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-5">
          {/* STEP 1: DETAILS */}
          {step === 0 ? (
            <div className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1">
                  <label htmlFor="w-title" className="text-sm font-medium text-slate-800">
                    Examination Name *
                  </label>
                  <Input
                    id="w-title"
                    required
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="e.g. Biology Chapter Test — Genetics"
                  />
                </div>
                <div className="space-y-1">
                  <label htmlFor="w-cat" className="text-sm font-medium text-slate-800">
                    Examination Category
                  </label>
                  <Input
                    id="w-cat"
                    value={examCategory}
                    onChange={(e) => setExamCategory(e.target.value)}
                  />
                </div>
              </div>
              <Textarea
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Examination description..."
              />
              <Textarea
                rows={2}
                value={instructions}
                onChange={(e) => setInstructions(e.target.value)}
                placeholder="Instructions shown to students..."
              />
            </div>
          ) : null}

          {/* STEP 2: SELECT CLASSES */}
          {step === 1 ? (
            <div className="space-y-4">
              <label className="flex items-center gap-2 rounded-xl border bg-slate-50 p-3.5 text-sm font-semibold cursor-pointer">
                <input
                  type="checkbox"
                  checked={assignAllOrgStudents}
                  onChange={(e) => setAssignAllOrgStudents(e.target.checked)}
                />
                Assign to All Active Students in My Organization
              </label>

              {!assignAllOrgStudents ? (
                <div className="grid gap-2.5 sm:grid-cols-3">
                  {classes.map((c) => (
                    <label
                      key={c._id}
                      className="flex items-center gap-2 rounded-lg border p-3 text-sm cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        checked={selectedClassIds.includes(c._id)}
                        onChange={(e) =>
                          setSelectedClassIds((prev) =>
                            e.target.checked
                              ? [...prev, c._id]
                              : prev.filter((id) => id !== c._id)
                          )
                        }
                      />
                      <span>{c.name}</span>
                    </label>
                  ))}
                </div>
              ) : null}
            </div>
          ) : null}

          {/* STEP 3: SELECT BATCHES */}
          {step === 2 ? (
            <div className="space-y-3">
              <p className="text-sm text-slate-600">
                Optionally narrow assignment to specific batches (or leave empty to assign by selected classes).
              </p>
              <div className="grid gap-2.5 sm:grid-cols-2">
                {batches.map((b) => (
                  <label
                    key={b._id}
                    className="flex items-center gap-2 rounded-lg border p-3 text-sm cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      checked={selectedBatchIds.includes(b._id)}
                      onChange={(e) =>
                        setSelectedBatchIds((prev) =>
                          e.target.checked
                            ? [...prev, b._id]
                            : prev.filter((id) => id !== b._id)
                        )
                      }
                    />
                    <span>
                      {b.name} <span className="text-xs text-slate-500">({b.code})</span>
                    </span>
                  </label>
                ))}
              </div>
            </div>
          ) : null}

          {/* STEP 4: SELECT SUBJECTS */}
          {step === 3 ? (
            <div className="space-y-3">
              <p className="text-sm text-slate-600">
                Choose one or multiple subjects from your organization&apos;s configured subjects.
              </p>
              <div className="grid gap-2.5 sm:grid-cols-3">
                {subjects.map((sub) => {
                  const selected = sections.some((s) => s.subjectId === sub._id);
                  return (
                    <label
                      key={sub._id}
                      className={`flex items-center gap-2 rounded-lg border p-3 text-sm cursor-pointer ${
                        selected ? "border-navy-900 bg-navy-50" : ""
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={selected}
                        onChange={() => toggleSubjectSection(sub)}
                      />
                      <span className="font-medium">{sub.name}</span>
                    </label>
                  );
                })}
              </div>
            </div>
          ) : null}

          {/* STEP 5: SELECT QUESTIONS */}
          {step === 4 ? (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap gap-2">
                  {sections.map((s, idx) => (
                    <button
                      key={s.subjectId}
                      type="button"
                      onClick={() => setActiveSecIdx(idx)}
                      className={`rounded-lg border px-3 py-1.5 text-xs font-semibold ${
                        activeSecIdx === idx
                          ? "bg-navy-900 text-white border-navy-900"
                          : "bg-white text-slate-700"
                      }`}
                    >
                      {s.subjectName} ({s.questionIds.length} Qs)
                    </button>
                  ))}
                </div>
                <Button size="sm" variant="outline" onClick={() => setInlineOpen(true)}>
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  Create Question
                </Button>
              </div>

              <div className="grid gap-4 lg:grid-cols-12">
                <div className="lg:col-span-7 space-y-2 rounded-xl border p-3">
                  <Input
                    value={qSearch}
                    onChange={(e) => setQSearch(e.target.value)}
                    placeholder="Filter subject questions..."
                  />
                  <div className="max-h-96 space-y-2 overflow-y-auto">
                    {filteredBankQuestions.map((q) => {
                      const inSec = activeSec?.questionIds.includes(q._id) ?? false;
                      return (
                        <div
                          key={q._id}
                          className={`rounded-lg border p-3 text-xs space-y-1 ${
                            inSec ? "border-blue-500 bg-blue-50/40" : ""
                          }`}
                        >
                          <div className="flex justify-between items-center">
                            <Badge variant="neutral">
                              {q.chapter ? `${q.chapter} • ${q.type}` : q.type}
                            </Badge>
                            <Button
                              size="sm"
                              variant={inSec ? "destructive" : "default"}
                              onClick={() =>
                                setSections((prev) =>
                                  prev.map((s, i) =>
                                    i === activeSecIdx
                                      ? {
                                          ...s,
                                          questionIds: inSec
                                            ? s.questionIds.filter((id) => id !== q._id)
                                            : [...s.questionIds, q._id],
                                        }
                                      : s
                                  )
                                )
                              }
                            >
                              {inSec ? "Remove" : "Add"}
                            </Button>
                          </div>
                          <MathRenderer content={q.prompt} className="text-slate-800" />
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="lg:col-span-5 space-y-2 rounded-xl border bg-slate-50 p-3">
                  <h2 className="text-xs font-bold uppercase text-slate-600">
                    Selected in {activeSec?.subjectName}
                  </h2>
                  <div className="max-h-96 space-y-2 overflow-y-auto">
                    {(activeSec?.questionIds ?? []).map((qId, qi) => (
                      <div
                        key={qId}
                        className="flex items-center justify-between gap-2 rounded-lg bg-white border p-2 text-xs"
                      >
                        <span className="truncate">
                          <strong>Q{qi + 1}.</strong> {qMap.get(qId)?.prompt.slice(0, 70)}
                        </span>
                        <div className="flex gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() =>
                              setSections((prev) =>
                                prev.map((s, i) => {
                                  if (i !== activeSecIdx || qi === 0) return s;
                                  const next = [...s.questionIds];
                                  [next[qi - 1], next[qi]] = [next[qi], next[qi - 1]];
                                  return { ...s, questionIds: next };
                                })
                              )
                            }
                          >
                            <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setSections((prev) =>
                                prev.map((s, i) => {
                                  if (i !== activeSecIdx || qi >= s.questionIds.length - 1)
                                    return s;
                                  const next = [...s.questionIds];
                                  [next[qi], next[qi + 1]] = [next[qi + 1], next[qi]];
                                  return { ...s, questionIds: next };
                                })
                              )
                            }
                          >
                            <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            className="text-red-600"
                            onClick={() =>
                              setSections((prev) =>
                                prev.map((s, i) =>
                                  i === activeSecIdx
                                    ? {
                                        ...s,
                                        questionIds: s.questionIds.filter((id) => id !== qId),
                                      }
                                    : s
                                )
                              )
                            }
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          ) : null}

          {/* STEP 6: CONFIGURE MARKING & TEMPLATES */}
          {step === 5 ? (
            <div className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-4">
                {(["NEET", "JEE_MAIN", "JEE_ADVANCED", "CUSTOM"] as ExamTemplateType[]).map(
                  (t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => applyTemplate(t)}
                      className={`rounded-xl border p-3 text-left text-xs ${
                        templateType === t
                          ? "border-navy-900 bg-navy-50 ring-1 ring-navy-900"
                          : "bg-white"
                      }`}
                    >
                      <p className="font-bold text-navy-900">
                        {EXAM_TEMPLATE_PRESETS[t].label}
                      </p>
                      <p className="mt-1 text-slate-600">
                        {EXAM_TEMPLATE_PRESETS[t].description}
                      </p>
                    </button>
                  )
                )}
              </div>

              {sections.map((sec, idx) => (
                <div
                  key={sec.subjectId}
                  className="grid gap-3 sm:grid-cols-4 rounded-xl border bg-slate-50 p-3 items-end"
                >
                  <div>
                    <p className="text-sm font-semibold text-navy-900">{sec.subjectName}</p>
                    <p className="text-xs text-slate-500">{sec.questionIds.length} Qs</p>
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs">Correct (+)</label>
                    <Input
                      type="number"
                      step="any"
                      value={sec.defaultPositiveMarks}
                      onChange={(e) =>
                        setSections((prev) =>
                          prev.map((s, i) =>
                            i === idx
                              ? { ...s, defaultPositiveMarks: Number(e.target.value) }
                              : s
                          )
                        )
                      }
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs">Incorrect (-)</label>
                    <Input
                      type="number"
                      step="any"
                      min={0}
                      value={sec.defaultNegativeMarks}
                      onChange={(e) =>
                        setSections((prev) =>
                          prev.map((s, i) =>
                            i === idx
                              ? { ...s, defaultNegativeMarks: Number(e.target.value) }
                              : s
                          )
                        )
                      }
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs">Unanswered</label>
                    <Input
                      type="number"
                      step="any"
                      value={sec.defaultUnansweredMarks}
                      onChange={(e) =>
                        setSections((prev) =>
                          prev.map((s, i) =>
                            i === idx
                              ? { ...s, defaultUnansweredMarks: Number(e.target.value) }
                              : s
                          )
                        )
                      }
                    />
                  </div>
                </div>
              ))}
            </div>
          ) : null}

          {/* STEP 7: SCHEDULE & STRICT ANTI-CHEATING POLICY */}
          {step === 6 ? (
            <div className="space-y-5">
              <div className="grid gap-4 sm:grid-cols-3">
                <div className="space-y-1">
                  <label className="text-xs font-medium">Start Time *</label>
                  <Input
                    type="datetime-local"
                    value={startTimeLocal}
                    onChange={(e) => setStartTimeLocal(e.target.value)}
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-medium">End Time *</label>
                  <Input
                    type="datetime-local"
                    value={endTimeLocal}
                    onChange={(e) => setEndTimeLocal(e.target.value)}
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-medium">Duration (Minutes) *</label>
                  <Input
                    type="number"
                    min={1}
                    value={durationMinutes}
                    onChange={(e) => setDurationMinutes(Number(e.target.value))}
                  />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="rounded-xl border p-4 space-y-2">
                  <label className="flex items-center gap-2 text-sm font-semibold">
                    <input
                      type="checkbox"
                      checked={lateEntryAllowed}
                      onChange={(e) => setLateEntryAllowed(e.target.checked)}
                    />
                    Late Entry Cutoff (minutes after start)
                  </label>
                  {lateEntryAllowed ? (
                    <Input
                      type="number"
                      min={0}
                      value={lateEntryMinutes}
                      onChange={(e) => setLateEntryMinutes(Number(e.target.value))}
                    />
                  ) : null}
                </div>

                <div className="rounded-xl border p-4 space-y-2">
                  <label className="text-sm font-semibold">Max Attempts</label>
                  <Select
                    value={String(maxAttempts)}
                    onChange={(e) => setMaxAttempts(Number(e.target.value))}
                  >
                    <option value="1">One Attempt Only</option>
                    <option value="2">Up to 2 Attempts</option>
                    <option value="3">Up to 3 Attempts</option>
                    <option value="0">Unlimited Attempts</option>
                  </Select>
                </div>
              </div>

              <div className="rounded-xl border border-amber-200 bg-amber-50/40 p-4 space-y-2">
                <p className="flex items-center gap-2 text-sm font-semibold text-navy-900">
                  <ShieldAlert className="h-4 w-4 text-amber-600" aria-hidden="true" />
                  Anti-Cheating Violation Policy (Strict Mode Default)
                </p>
                <Select
                  value={violationPolicy}
                  onChange={(e) =>
                    setViolationPolicy(e.target.value as ViolationPolicy)
                  }
                >
                  <option value="SUBMIT_AFTER_1">
                    Strict Mode (Default): Auto-Submit on 1st Tab Switch / Violation
                  </option>
                  <option value="SUBMIT_AFTER_2">Auto-Submit After 2nd Violation</option>
                  <option value="SUBMIT_AFTER_3">Auto-Submit After 3rd Violation</option>
                  <option value="WARNING_ONLY">Warning Only Mode</option>
                </Select>
              </div>

              <div className="flex flex-wrap gap-6 text-sm">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={resultsPublished}
                    onChange={(e) => setResultsPublished(e.target.checked)}
                  />
                  Publish Results Automatically
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={shuffleQuestions}
                    onChange={(e) => setShuffleQuestions(e.target.checked)}
                  />
                  Shuffle Question Order
                </label>
              </div>
            </div>
          ) : null}

          {/* STEP 8: REVIEW & PUBLISH */}
          {step === 7 ? (
            <div className="space-y-4">
              <div className="rounded-xl border bg-slate-50 p-4 text-sm space-y-2">
                <h2 className="text-lg font-bold text-navy-900">{title}</h2>
                <p className="text-xs text-slate-600">
                  Total Questions: <strong>{totalQs}</strong> &bull; Max Marks:{" "}
                  <strong>{totalMarks}</strong> &bull; Duration:{" "}
                  <strong>{durationMinutes} mins</strong> &bull; Policy:{" "}
                  <strong>{violationPolicy}</strong>
                </p>
              </div>
              <div className="flex justify-end gap-3">
                <Button
                  variant="outline"
                  disabled={submitting}
                  onClick={() => handlePublish(false)}
                >
                  Save as Draft
                </Button>
                <Button
                  disabled={submitting}
                  onClick={() => handlePublish(true)}
                  className="bg-emerald-600 hover:bg-emerald-700"
                >
                  <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                  {submitting ? "Publishing..." : "Publish & Schedule Examination"}
                </Button>
              </div>
            </div>
          ) : null}

          <div className="flex justify-between border-t border-slate-100 pt-4">
            <Button
              variant="outline"
              disabled={step === 0}
              onClick={() => goToStep(step - 1)}
            >
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              Previous
            </Button>
            {step < STEPS.length - 1 ? (
              <Button onClick={() => goToStep(step + 1)}>
                Next Step
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </Button>
            ) : null}
          </div>
        </CardContent>
      </Card>

      <ModalDialog
        open={inlineOpen}
        onClose={() => setInlineOpen(false)}
        title="Create Question"
        maxWidthClass="max-w-3xl"
      >
        <ManualQuestionForm
          subjects={subjects}
          classes={classes}
          banks={banks}
          onSaved={(created) => {
            setQuestions((prev) => [created, ...prev]);
            setSections((prev) =>
              prev.map((s, idx) =>
                (created.subjectId ? s.subjectId === created.subjectId : idx === activeSecIdx)
                  ? { ...s, questionIds: [...s.questionIds, created._id] }
                  : s
              )
            );
            setInlineOpen(false);
          }}
          onCancel={() => setInlineOpen(false)}
        />
      </ModalDialog>
    </div>
  );
}
