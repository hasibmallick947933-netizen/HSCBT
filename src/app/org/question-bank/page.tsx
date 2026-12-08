"use client";

import * as React from "react";
import { Plus, Search, Pencil, Trash2, FolderPlus, FileUp } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input, Select } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { MathRenderer } from "@/components/ui/math-renderer";
import {
  ManualQuestionForm,
  type OrgBankRef,
  type OrgClassRef,
  type OrgQuestionItem,
  type OrgSubjectRef,
} from "@/components/org/manual-question-form";
import { OcrUploadWorkflow } from "@/components/org/ocr-upload-workflow";

export default function OrgQuestionBankPage() {
  const [tab, setTab] = React.useState<"bank" | "manual" | "ocr">("bank");
  const [subjects, setSubjects] = React.useState<OrgSubjectRef[]>([]);
  const [classes, setClasses] = React.useState<OrgClassRef[]>([]);
  const [banks, setBanks] = React.useState<OrgBankRef[]>([]);
  const [questions, setQuestions] = React.useState<OrgQuestionItem[]>([]);

  const [search, setSearch] = React.useState("");
  const [subjectId, setSubjectId] = React.useState("");
  const [classId, setClassId] = React.useState("");
  const [difficulty, setDifficulty] = React.useState("");
  const [type, setType] = React.useState("");
  const [editing, setEditing] = React.useState<OrgQuestionItem | null>(null);
  const [bankOpen, setBankOpen] = React.useState(false);
  const [newBankName, setNewBankName] = React.useState("");
  const [msg, setMsg] = React.useState<string | null>(null);

  const loadAll = React.useCallback(async () => {
    const p = new URLSearchParams();
    if (search.trim()) p.set("search", search.trim());
    if (subjectId) p.set("subjectId", subjectId);
    if (classId) p.set("classId", classId);
    if (difficulty) p.set("difficulty", difficulty);
    if (type) p.set("type", type);

    const [sRes, cRes, bRes, qRes] = await Promise.all([
      fetch("/api/org/subjects", { cache: "no-store" }),
      fetch("/api/org/classes", { cache: "no-store" }),
      fetch("/api/org/question-banks", { cache: "no-store" }),
      fetch(`/api/org/questions?${p.toString()}`, { cache: "no-store" }),
    ]);
    const [sJ, cJ, bJ, qJ] = await Promise.all([
      sRes.json(),
      cRes.json(),
      bRes.json(),
      qRes.json(),
    ]);
    setSubjects(sJ.subjects ?? []);
    setClasses(cJ.classes ?? []);
    setBanks(bJ.banks ?? []);
    setQuestions(qJ.questions ?? []);
  }, [search, subjectId, classId, difficulty, type]);

  React.useEffect(() => {
    const t = setTimeout(loadAll, 150);
    return () => clearTimeout(t);
  }, [loadAll]);

  const createBank = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/org/question-banks", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: newBankName }),
    });
    if (res.ok) {
      setBankOpen(false);
      setNewBankName("");
      setMsg("Question Bank created.");
      loadAll();
    }
  };

  const deleteQuestion = async (id: string) => {
    await fetch(`/api/org/questions/${id}`, { method: "DELETE" });
    loadAll();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-navy-900">
            Organization Private Question Bank
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Strictly isolated to your organization&apos;s subjects and classes.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={() => setBankOpen(true)}>
            <FolderPlus className="h-4 w-4" aria-hidden="true" />
            New Bank
          </Button>
          <Button onClick={() => setTab("manual")}>
            <Plus className="h-4 w-4" aria-hidden="true" />
            Add Question
          </Button>
          <Button variant="outline" onClick={() => setTab("ocr")}>
            <FileUp className="h-4 w-4" aria-hidden="true" />
            PDF / Image OCR
          </Button>
        </div>
      </div>

      <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1">
        <button
          type="button"
          onClick={() => setTab("bank")}
          className={`rounded-lg px-4 py-2 text-sm font-medium ${
            tab === "bank" ? "bg-navy-900 text-white" : "text-slate-600"
          }`}
        >
          Questions ({questions.length})
        </button>
        <button
          type="button"
          onClick={() => setTab("manual")}
          className={`rounded-lg px-4 py-2 text-sm font-medium ${
            tab === "manual" ? "bg-navy-900 text-white" : "text-slate-600"
          }`}
        >
          Manual Builder
        </button>
        <button
          type="button"
          onClick={() => setTab("ocr")}
          className={`rounded-lg px-4 py-2 text-sm font-medium ${
            tab === "ocr" ? "bg-navy-900 text-white" : "text-slate-600"
          }`}
        >
          PDF &amp; Image OCR
        </button>
      </div>

      {msg ? (
        <div role="status" className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          {msg}
        </div>
      ) : null}

      {tab === "manual" ? (
        <Card>
          <CardContent className="p-6">
            <ManualQuestionForm
              subjects={subjects}
              classes={classes}
              banks={banks}
              onSaved={() => {
                setMsg("Question saved.");
                setTab("bank");
                loadAll();
              }}
              onCancel={() => setTab("bank")}
            />
          </CardContent>
        </Card>
      ) : tab === "ocr" ? (
        <OcrUploadWorkflow
          subjects={subjects}
          classes={classes}
          banks={banks}
          onImported={() => {
            setMsg("Verified OCR questions saved.");
            loadAll();
          }}
        />
      ) : (
        <div className="space-y-4">
          <Card>
            <CardContent className="p-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
                <Input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search prompt or chapter..."
                  className="pl-9"
                />
              </div>
              <Select value={subjectId} onChange={(e) => setSubjectId(e.target.value)}>
                <option value="">All Subjects</option>
                {subjects.map((s) => (
                  <option key={s._id} value={s._id}>
                    {s.name}
                  </option>
                ))}
              </Select>
              <Select value={classId} onChange={(e) => setClassId(e.target.value)}>
                <option value="">All Classes</option>
                {classes.map((c) => (
                  <option key={c._id} value={c._id}>
                    {c.name}
                  </option>
                ))}
              </Select>
              <Select value={difficulty} onChange={(e) => setDifficulty(e.target.value)}>
                <option value="">All Difficulties</option>
                <option value="Easy">Easy</option>
                <option value="Medium">Medium</option>
                <option value="Hard">Hard</option>
              </Select>
              <Select value={type} onChange={(e) => setType(e.target.value)}>
                <option value="">All Types</option>
                <option value="SINGLE_MCQ">Single MCQ</option>
                <option value="MULTI_MCQ">Multi MCQ</option>
                <option value="NUMERICAL">Numerical</option>
              </Select>
            </CardContent>
          </Card>

          <div className="space-y-3">
            {questions.map((q, idx) => (
              <Card key={q._id}>
                <CardContent className="p-4 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Badge variant="default">#{idx + 1}</Badge>
                      <Badge variant="blue">{q.subjectName || "General"}</Badge>
                      {q.className ? <Badge variant="neutral">{q.className}</Badge> : null}
                      {q.chapter ? <Badge variant="neutral">{q.chapter}</Badge> : null}
                      <Badge variant="purple">{q.type}</Badge>
                    </div>
                    <div className="flex gap-1">
                      <Button variant="ghost" size="sm" onClick={() => setEditing(q)}>
                        <Pencil className="h-4 w-4" aria-hidden="true" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => deleteQuestion(q._id)}
                        className="text-red-600"
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </Button>
                    </div>
                  </div>
                  <MathRenderer content={q.prompt} className="text-sm text-slate-900" />
                  {q.type !== "NUMERICAL" ? (
                    <div className="grid gap-2 sm:grid-cols-2">
                      {q.options.map((o) => (
                        <div
                          key={o.key}
                          className={`rounded-lg border px-3 py-1.5 text-xs flex gap-2 ${
                            q.correctOptions.includes(o.key)
                              ? "border-emerald-300 bg-emerald-50 text-emerald-900"
                              : "border-slate-200 bg-slate-50"
                          }`}
                        >
                          <span className="font-bold">{o.key}.</span>
                          <MathRenderer content={o.text} />
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs font-semibold text-emerald-700">
                      Answer: {q.numericalAnswer?.value}
                    </p>
                  )}
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      )}

      <ModalDialog
        open={Boolean(editing)}
        onClose={() => setEditing(null)}
        title="Edit Question"
        maxWidthClass="max-w-3xl"
      >
        {editing ? (
          <ManualQuestionForm
            subjects={subjects}
            classes={classes}
            banks={banks}
            initialQuestion={editing}
            onSaved={() => {
              setEditing(null);
              loadAll();
            }}
            onCancel={() => setEditing(null)}
          />
        ) : null}
      </ModalDialog>

      <ModalDialog
        open={bankOpen}
        onClose={() => setBankOpen(false)}
        title="Create Question Bank"
        maxWidthClass="max-w-md"
      >
        <form onSubmit={createBank} className="space-y-4">
          <Input
            required
            value={newBankName}
            onChange={(e) => setNewBankName(e.target.value)}
            placeholder="e.g. Biology Unit Tests 2026"
          />
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setBankOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">Create</Button>
          </div>
        </form>
      </ModalDialog>
    </div>
  );
}
