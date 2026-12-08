"use client";

import * as React from "react";
import { Plus, Trash2, Upload, Eye, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Select, Textarea } from "@/components/ui/input";
import { MathRenderer } from "@/components/ui/math-renderer";
import { Badge } from "@/components/ui/badge";

export interface OrgSubjectRef {
  _id: string;
  name: string;
}
export interface OrgClassRef {
  _id: string;
  name: string;
}
export interface OrgBankRef {
  _id: string;
  name: string;
}
export interface OrgQuestionItem {
  _id: string;
  bankId?: string | { _id: string; name: string };
  subjectId?: string;
  subjectName?: string;
  classId?: string;
  className?: string;
  chapter?: string;
  difficulty: "Easy" | "Medium" | "Hard";
  type: "SINGLE_MCQ" | "MULTI_MCQ" | "NUMERICAL";
  prompt: string;
  imageUrl?: string;
  options: { key: string; text: string }[];
  correctOptions: string[];
  numericalAnswer?: { value: number; tolerance: number };
  explanation?: string;
  positiveMarks: number;
  negativeMarks: number;
  createdAt: string;
}

const MATH_SNIPPETS = [
  { label: "Subscript", snippet: "<sub>2</sub>" },
  { label: "Superscript", snippet: "<sup>2</sup>" },
  { label: "Math", snippet: "$x^2 + y^2$" },
  { label: "Fraction", snippet: "$\\frac{a}{b}$" },
  { label: "Chemistry", snippet: "$\\ce{H2SO4 + 2NaOH -> Na2SO4 + 2H2O}$" },
  { label: "Integral", snippet: "$\\int_{a}^{b} f(x)\\,dx$" },
  { label: "Vector", snippet: "$\\vec{F} = m\\vec{a}$" },
];

export function ManualQuestionForm({
  subjects,
  classes,
  banks,
  initialQuestion,
  onSaved,
  onCancel,
}: {
  subjects: OrgSubjectRef[];
  classes: OrgClassRef[];
  banks: OrgBankRef[];
  initialQuestion?: OrgQuestionItem | null;
  onSaved: (q: OrgQuestionItem) => void;
  onCancel?: () => void;
}) {
  const [bankId, setBankId] = React.useState(
    initialQuestion?.bankId
      ? typeof initialQuestion.bankId === "string"
        ? initialQuestion.bankId
        : initialQuestion.bankId._id
      : banks[0]?._id ?? ""
  );
  const [subjectId, setSubjectId] = React.useState(
    initialQuestion?.subjectId ?? ""
  );
  const [classId, setClassId] = React.useState(
    initialQuestion?.classId ?? classes[0]?._id ?? ""
  );
  const [chapter, setChapter] = React.useState(initialQuestion?.chapter ?? "");
  const [difficulty, setDifficulty] = React.useState<"Easy" | "Medium" | "Hard">(
    initialQuestion?.difficulty ?? "Medium"
  );
  const [type, setType] = React.useState<"SINGLE_MCQ" | "MULTI_MCQ" | "NUMERICAL">(
    initialQuestion?.type ?? "SINGLE_MCQ"
  );
  const [prompt, setPrompt] = React.useState(initialQuestion?.prompt ?? "");
  const [imageUrl, setImageUrl] = React.useState(initialQuestion?.imageUrl ?? "");
  const [options, setOptions] = React.useState<{ key: string; text: string }[]>(
    initialQuestion?.options?.length
      ? initialQuestion.options
      : [
          { key: "A", text: "" },
          { key: "B", text: "" },
          { key: "C", text: "" },
          { key: "D", text: "" },
        ]
  );
  const [correctOptions, setCorrectOptions] = React.useState<string[]>(
    initialQuestion?.correctOptions ?? []
  );
  const [numericalValue, setNumericalValue] = React.useState(
    initialQuestion?.numericalAnswer ? String(initialQuestion.numericalAnswer.value) : ""
  );
  const [tolerance, setTolerance] = React.useState(
    initialQuestion?.numericalAnswer
      ? String(initialQuestion.numericalAnswer.tolerance ?? 0.01)
      : "0.01"
  );
  const [explanation, setExplanation] = React.useState(initialQuestion?.explanation ?? "");
  const [positiveMarks, setPositiveMarks] = React.useState(
    initialQuestion?.positiveMarks ?? 4
  );
  const [negativeMarks, setNegativeMarks] = React.useState(
    initialQuestion?.negativeMarks ?? 1
  );
  const [showPreview, setShowPreview] = React.useState(true);
  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const handleImageUpload = async (file: File) => {
    const fd = new FormData();
    fd.append("file", file);
    const res = await fetch("/api/org/uploads", { method: "POST", body: fd });
    const json = await res.json();
    if (res.ok) setImageUrl(json.file.url);
    else setError(json.error || "Diagram upload failed.");
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!prompt.trim()) {
      setError("Question statement is required.");
      return;
    }
    if (type !== "NUMERICAL" && correctOptions.length === 0) {
      setError("Select at least one correct option.");
      return;
    }

    setSaving(true);
    try {
      const payload = {
        bankId: bankId || undefined,
        subjectId: subjectId || undefined,
        classId: classId || undefined,
        chapter: chapter.trim(),
        difficulty,
        type,
        prompt: prompt.trim(),
        imageUrl: imageUrl.trim() || undefined,
        options:
          type === "NUMERICAL" ? [] : options.filter((o) => o.text.trim().length > 0),
        correctOptions: type === "NUMERICAL" ? [] : correctOptions,
        numericalAnswer:
          type === "NUMERICAL"
            ? { value: Number(numericalValue), tolerance: Number(tolerance) || 0.01 }
            : undefined,
        explanation: explanation.trim(),
        positiveMarks: Number(positiveMarks),
        negativeMarks: Number(negativeMarks),
        unansweredMarks: 0,
      };

      const url = initialQuestion
        ? `/api/org/questions/${initialQuestion._id}`
        : "/api/org/questions";
      const method = initialQuestion ? "PATCH" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Failed to save question.");
        return;
      }
      onSaved(json.question);
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {error ? (
        <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          {error}
        </div>
      ) : null}

      <div className="grid gap-3 sm:grid-cols-3">
        <div className="space-y-1">
          <label className="text-xs font-medium text-slate-700">Question Bank</label>
          <Select value={bankId} onChange={(e) => setBankId(e.target.value)}>
            <option value="">General Bank</option>
            {banks.map((b) => (
              <option key={b._id} value={b._id}>
                {b.name}
              </option>
            ))}
          </Select>
        </div>
        <div className="space-y-1">
          <label className="text-xs font-medium text-slate-700">Subject (Optional)</label>
          <Select value={subjectId} onChange={(e) => setSubjectId(e.target.value)}>
            <option value="">General / Optional</option>
            {subjects.map((s) => (
              <option key={s._id} value={s._id}>
                {s.name}
              </option>
            ))}
          </Select>
        </div>
        <div className="space-y-1">
          <label className="text-xs font-medium text-slate-700">Class</label>
          <Select value={classId} onChange={(e) => setClassId(e.target.value)}>
            <option value="">Any Class</option>
            {classes.map((c) => (
              <option key={c._id} value={c._id}>
                {c.name}
              </option>
            ))}
          </Select>
        </div>
        <div className="space-y-1">
          <label className="text-xs font-medium text-slate-700">Chapter (Optional)</label>
          <Input
            value={chapter}
            onChange={(e) => setChapter(e.target.value)}
            placeholder="e.g. Genetics, Quadratic Equations"
          />
        </div>
        <div className="space-y-1">
          <label className="text-xs font-medium text-slate-700">Question Type *</label>
          <Select
            value={type}
            onChange={(e) => {
              const next = e.target.value as typeof type;
              setType(next);
              if (next === "SINGLE_MCQ" && correctOptions.length > 1) {
                setCorrectOptions([correctOptions[0]]);
              }
            }}
          >
            <option value="SINGLE_MCQ">Single Correct MCQ</option>
            <option value="MULTI_MCQ">Multiple Correct MCQ</option>
            <option value="NUMERICAL">Numerical Answer</option>
          </Select>
        </div>
        <div className="space-y-1">
          <label className="text-xs font-medium text-slate-700">Difficulty</label>
          <Select
            value={difficulty}
            onChange={(e) => setDifficulty(e.target.value as typeof difficulty)}
          >
            <option value="Easy">Easy</option>
            <option value="Medium">Medium</option>
            <option value="Hard">Hard</option>
          </Select>
        </div>
      </div>

      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-slate-800">
            Question Statement (LaTeX `$...$`, `\ce{"{...}"}`, `&lt;sub&gt;`, `&lt;sup&gt;`)
          </span>
          <button
            type="button"
            onClick={() => setShowPreview((p) => !p)}
            className="inline-flex items-center gap-1 text-xs text-blue-600 hover:underline"
          >
            <Eye className="h-3.5 w-3.5" aria-hidden="true" />
            {showPreview ? "Hide Preview" : "Preview"}
          </button>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {MATH_SNIPPETS.map((s) => (
            <button
              key={s.label}
              type="button"
              onClick={() => setPrompt((prev) => `${prev}${prev ? " " : ""}${s.snippet}`)}
              className="rounded border border-slate-200 bg-slate-50 px-2 py-1 text-xs hover:bg-slate-100"
            >
              + {s.label}
            </button>
          ))}
        </div>
        <Textarea
          required
          rows={3}
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
        />
        {showPreview && prompt.trim() ? (
          <div className="rounded-lg border border-blue-100 bg-blue-50/40 p-3 text-sm">
            <MathRenderer content={prompt} />
          </div>
        ) : null}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 p-3">
        <span className="text-xs font-medium text-slate-700">
          Question Diagram / Image (Optional)
        </span>
        <div className="flex items-center gap-3">
          {imageUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={imageUrl} alt="Diagram" className="h-12 rounded border bg-white p-0.5" />
          ) : null}
          <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border bg-white px-3 py-1.5 text-xs font-medium">
            <Upload className="h-3.5 w-3.5" aria-hidden="true" />
            Upload Image
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp"
              className="visually-hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) handleImageUpload(f);
              }}
            />
          </label>
        </div>
      </div>

      {type === "NUMERICAL" ? (
        <div className="grid gap-3 sm:grid-cols-2 rounded-lg border border-bone-400 p-3">
          <div className="space-y-1">
            <label htmlFor="mq-num-val" className="block text-xs font-medium text-graphite-700">
              Correct Numerical Value *
            </label>
            <Input
              id="mq-num-val"
              type="number"
              step="any"
              required
              value={numericalValue}
              onChange={(e) => setNumericalValue(e.target.value)}
              placeholder="e.g. 9.8"
            />
          </div>
          <div className="space-y-1">
            <label htmlFor="mq-num-tol" className="block text-xs font-medium text-graphite-700">
              Accepted Tolerance (±)
            </label>
            <Input
              id="mq-num-tol"
              type="number"
              step="any"
              min={0}
              value={tolerance}
              onChange={(e) => setTolerance(e.target.value)}
              placeholder="e.g. 0.01"
            />
          </div>
        </div>
      ) : (
        <div className="space-y-2 rounded-lg border p-3">
          {options.map((opt, idx) => {
            const isCorrect = correctOptions.includes(opt.key);
            return (
              <div key={opt.key} className="flex items-center gap-2">
                <input
                  type={type === "SINGLE_MCQ" ? "radio" : "checkbox"}
                  name="org-q-correct"
                  checked={isCorrect}
                  onChange={() =>
                    setCorrectOptions((prev) =>
                      type === "SINGLE_MCQ"
                        ? [opt.key]
                        : prev.includes(opt.key)
                        ? prev.filter((k) => k !== opt.key)
                        : [...prev, opt.key]
                    )
                  }
                  className="h-4 w-4 accent-navy-900"
                />
                <span className="w-6 text-xs font-bold">{opt.key}.</span>
                <Input
                  value={opt.text}
                  onChange={(e) =>
                    setOptions((prev) =>
                      prev.map((o, i) => (i === idx ? { ...o, text: e.target.value } : o))
                    )
                  }
                  placeholder={`Option ${opt.key}`}
                />
                {isCorrect ? <Badge variant="success">Correct</Badge> : null}
                {options.length > 2 ? (
                  <button
                    type="button"
                    onClick={() =>
                      setOptions((prev) => prev.filter((_, i) => i !== idx))
                    }
                    className="text-red-600"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                ) : null}
              </div>
            );
          })}
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() =>
              setOptions((prev) => [
                ...prev,
                { key: String.fromCharCode(65 + prev.length), text: "" },
              ])
            }
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            Add Option
          </Button>
        </div>
      )}

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1">
          <label htmlFor="mq-pos-marks" className="block text-xs font-medium text-graphite-700">
            Positive Marks (for correct answer)
          </label>
          <Input
            id="mq-pos-marks"
            type="number"
            step="any"
            min={0}
            value={positiveMarks}
            onChange={(e) => setPositiveMarks(Number(e.target.value))}
            placeholder="e.g. 4"
          />
        </div>
        <div className="space-y-1">
          <label htmlFor="mq-neg-marks" className="block text-xs font-medium text-graphite-700">
            Negative Marks (deducted if wrong)
          </label>
          <Input
            id="mq-neg-marks"
            type="number"
            step="any"
            min={0}
            value={negativeMarks}
            onChange={(e) => setNegativeMarks(Number(e.target.value))}
            placeholder="e.g. 1"
          />
        </div>
      </div>

      <div className="space-y-1">
        <label htmlFor="mq-explanation" className="block text-xs font-medium text-graphite-700">
          Solution / Explanation (Optional)
        </label>
        <Textarea
          id="mq-explanation"
          rows={2}
          value={explanation}
          onChange={(e) => setExplanation(e.target.value)}
          placeholder="Step-by-step solution shown after results are published..."
        />
      </div>

      <div className="flex justify-end gap-2">
        {onCancel ? (
          <Button variant="outline" onClick={onCancel}>
            Cancel
          </Button>
        ) : null}
        <Button type="submit" disabled={saving}>
          <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
          {saving ? "Saving..." : "Save Question"}
        </Button>
      </div>
    </form>
  );
}
