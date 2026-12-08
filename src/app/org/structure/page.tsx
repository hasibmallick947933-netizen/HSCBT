"use client";

import * as React from "react";
import { BookOpen, GraduationCap, Layers, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Select } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  SUGGESTED_CLASS_OPTIONS,
  SUGGESTED_SUBJECT_OPTIONS,
} from "@/lib/exam-templates";

interface SubjectRow {
  _id: string;
  name: string;
  code?: string;
  questionCount?: number;
}
interface ClassRow {
  _id: string;
  name: string;
  order: number;
  studentCount?: number;
}
interface BatchRow {
  _id: string;
  name: string;
  code: string;
  classId?: { _id: string; name: string };
  studentCount?: number;
}

export default function OrgTeachingStructurePage() {
  const [subjects, setSubjects] = React.useState<SubjectRow[]>([]);
  const [classes, setClasses] = React.useState<ClassRow[]>([]);
  const [batches, setBatches] = React.useState<BatchRow[]>([]);

  const [newSubjectName, setNewSubjectName] = React.useState("");
  const [newClassName, setNewClassName] = React.useState("");
  const [batchClassId, setBatchClassId] = React.useState("");
  const [batchName, setBatchName] = React.useState("");
  const [batchCode, setBatchCode] = React.useState("");

  const [msg, setMsg] = React.useState<string | null>(null);
  const [err, setErr] = React.useState<string | null>(null);

  const loadAll = React.useCallback(async () => {
    const [sRes, cRes, bRes] = await Promise.all([
      fetch("/api/org/subjects", { cache: "no-store" }),
      fetch("/api/org/classes", { cache: "no-store" }),
      fetch("/api/org/batches", { cache: "no-store" }),
    ]);
    const [sJson, cJson, bJson] = await Promise.all([
      sRes.json(),
      cRes.json(),
      bRes.json(),
    ]);
    setSubjects(sJson.subjects ?? []);
    const cls = cJson.classes ?? [];
    setClasses(cls);
    if (!batchClassId && cls.length > 0) setBatchClassId(cls[0]._id);
    setBatches(bJson.batches ?? []);
  }, [batchClassId]);

  React.useEffect(() => {
    loadAll();
  }, [loadAll]);

  const addSubject = async (name: string) => {
    setErr(null);
    setMsg(null);
    const res = await fetch("/api/org/subjects", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name }),
    });
    const json = await res.json();
    if (!res.ok) {
      setErr(json.error || "Failed to add subject.");
      return;
    }
    setNewSubjectName("");
    setMsg(`Subject "${name}" added.`);
    loadAll();
  };

  const removeSubject = async (id: string) => {
    await fetch(`/api/org/subjects?id=${id}`, { method: "DELETE" });
    loadAll();
  };

  const addClass = async (name: string) => {
    setErr(null);
    setMsg(null);
    const res = await fetch("/api/org/classes", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name }),
    });
    const json = await res.json();
    if (!res.ok) {
      setErr(json.error || "Failed to add class.");
      return;
    }
    setNewClassName("");
    setMsg(`Class "${name}" added.`);
    loadAll();
  };

  const removeClass = async (id: string) => {
    await fetch(`/api/org/classes?id=${id}`, { method: "DELETE" });
    loadAll();
  };

  const addBatch = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr(null);
    setMsg(null);
    const res = await fetch("/api/org/batches", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        classId: batchClassId,
        name: batchName,
        code: batchCode,
      }),
    });
    const json = await res.json();
    if (!res.ok) {
      setErr(json.error || "Failed to create batch.");
      return;
    }
    setBatchName("");
    setBatchCode("");
    setMsg(`Batch "${json.batch.name}" created.`);
    loadAll();
  };

  const removeBatch = async (id: string) => {
    await fetch(`/api/org/batches?id=${id}`, { method: "DELETE" });
    loadAll();
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-navy-900">
          Teaching Structure Configuration
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Configure your organization&apos;s own subjects, classes, and student batches. Nothing is hardcoded — add single or multiple subjects and any class range.
        </p>
      </div>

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

      <div className="grid gap-6 lg:grid-cols-2">
        {/* SUBJECT MANAGEMENT */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <BookOpen className="h-5 w-5 text-blue-600" aria-hidden="true" />
              Subjects ({subjects.length})
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex flex-wrap gap-1.5">
              {SUGGESTED_SUBJECT_OPTIONS.map((s) => {
                const exists = subjects.some(
                  (sub) => sub.name.toLowerCase() === s.toLowerCase()
                );
                return (
                  <button
                    key={s}
                    type="button"
                    disabled={exists}
                    onClick={() => addSubject(s)}
                    className={`rounded-full border px-2.5 py-1 text-xs font-medium ${
                      exists
                        ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                        : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-blue-50 hover:border-blue-300"
                    }`}
                  >
                    {exists ? `✓ ${s}` : `+ ${s}`}
                  </button>
                );
              })}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (newSubjectName.trim()) addSubject(newSubjectName.trim());
              }}
              className="flex gap-2"
            >
              <Input
                aria-label="Custom subject name"
                value={newSubjectName}
                onChange={(e) => setNewSubjectName(e.target.value)}
                placeholder="Add custom subject name..."
              />
              <Button type="submit">
                <Plus className="h-4 w-4" aria-hidden="true" />
                Add
              </Button>
            </form>

            <div className="space-y-2">
              {subjects.map((sub) => (
                <div
                  key={sub._id}
                  className="flex items-center justify-between rounded-lg border border-slate-200 px-3 py-2 text-sm"
                >
                  <div>
                    <span className="font-semibold text-navy-900">{sub.name}</span>
                    <span className="ml-2 font-mono text-xs text-slate-400">{sub.code}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => removeSubject(sub._id)}
                    aria-label={`Remove subject ${sub.name}`}
                    className="text-red-600 hover:text-red-700"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* CLASS MANAGEMENT */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <GraduationCap className="h-5 w-5 text-blue-600" aria-hidden="true" />
              Classes ({classes.length})
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex flex-wrap gap-1.5">
              {SUGGESTED_CLASS_OPTIONS.map((c) => {
                const exists = classes.some(
                  (cls) => cls.name.toLowerCase() === c.toLowerCase()
                );
                return (
                  <button
                    key={c}
                    type="button"
                    disabled={exists}
                    onClick={() => addClass(c)}
                    className={`rounded-full border px-2.5 py-1 text-xs font-medium ${
                      exists
                        ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                        : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-blue-50 hover:border-blue-300"
                    }`}
                  >
                    {exists ? `✓ ${c}` : `+ ${c}`}
                  </button>
                );
              })}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (newClassName.trim()) addClass(newClassName.trim());
              }}
              className="flex gap-2"
            >
              <Input
                aria-label="Custom class name"
                value={newClassName}
                onChange={(e) => setNewClassName(e.target.value)}
                placeholder="Add custom class name (e.g. NEET Repeaters)..."
              />
              <Button type="submit">
                <Plus className="h-4 w-4" aria-hidden="true" />
                Add
              </Button>
            </form>

            <div className="space-y-2">
              {classes.map((cls) => (
                <div
                  key={cls._id}
                  className="flex items-center justify-between rounded-lg border border-slate-200 px-3 py-2 text-sm"
                >
                  <div>
                    <span className="font-semibold text-navy-900">{cls.name}</span>
                    <span className="ml-2 text-xs text-slate-500">
                      ({cls.studentCount ?? 0} students)
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => removeClass(cls._id)}
                    aria-label={`Remove class ${cls.name}`}
                    className="text-red-600 hover:text-red-700"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* BATCH MANAGEMENT */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Layers className="h-5 w-5 text-blue-600" aria-hidden="true" />
            Batches ({batches.length})
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <form onSubmit={addBatch} className="grid gap-3 sm:grid-cols-4 items-end">
            <div className="space-y-1">
              <label htmlFor="b-cls" className="text-xs font-medium text-slate-700">
                Class *
              </label>
              <Select
                id="b-cls"
                required
                value={batchClassId}
                onChange={(e) => setBatchClassId(e.target.value)}
              >
                {classes.length === 0 ? (
                  <option value="">Add a class first</option>
                ) : (
                  classes.map((c) => (
                    <option key={c._id} value={c._id}>
                      {c.name}
                    </option>
                  ))
                )}
              </Select>
            </div>
            <div className="space-y-1">
              <label htmlFor="b-name" className="text-xs font-medium text-slate-700">
                Batch Name *
              </label>
              <Input
                id="b-name"
                required
                value={batchName}
                onChange={(e) => setBatchName(e.target.value)}
                placeholder="e.g. Class 11 Morning Batch"
              />
            </div>
            <div className="space-y-1">
              <label htmlFor="b-code" className="text-xs font-medium text-slate-700">
                Batch Code *
              </label>
              <Input
                id="b-code"
                required
                value={batchCode}
                onChange={(e) => setBatchCode(e.target.value.toUpperCase())}
                placeholder="e.g. C11MORN"
              />
            </div>
            <Button type="submit" disabled={classes.length === 0}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              Create Batch
            </Button>
          </form>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {batches.map((b) => (
              <div
                key={b._id}
                className="flex items-center justify-between rounded-xl border border-slate-200 p-3.5 text-sm"
              >
                <div>
                  <p className="font-semibold text-navy-900">{b.name}</p>
                  <div className="mt-1 flex items-center gap-2 text-xs">
                    <Badge variant="blue">{b.classId?.name ?? "Class"}</Badge>
                    <span className="font-mono text-slate-500">{b.code}</span>
                    <span className="text-slate-500">{b.studentCount ?? 0} students</span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => removeBatch(b._id)}
                  aria-label={`Remove batch ${b.name}`}
                  className="text-red-600 hover:text-red-700"
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
