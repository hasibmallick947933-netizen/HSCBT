"use client";

import * as React from "react";
import {
  FileUp,
  ScanText,
  CheckCircle2,
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Select, Textarea } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { MathRenderer } from "@/components/ui/math-renderer";
import type { ExtractedQuestionDraft } from "@/lib/ocr-parser";
import type { OrgBankRef, OrgClassRef, OrgSubjectRef } from "./manual-question-form";

export function OcrUploadWorkflow({
  subjects,
  classes,
  banks,
  onImported,
}: {
  subjects: OrgSubjectRef[];
  classes: OrgClassRef[];
  banks: OrgBankRef[];
  onImported: () => void;
}) {
  const [selectedFile, setSelectedFile] = React.useState<File | null>(null);
  const [uploadedDoc, setUploadedDoc] = React.useState<{
    _id: string;
    originalName: string;
    mimeType: string;
    url: string;
  } | null>(null);
  const [defaultSubjectId, setDefaultSubjectId] = React.useState(subjects[0]?._id ?? "");
  const [targetBankId, setTargetBankId] = React.useState(banks[0]?._id ?? "");
  const [targetClassId, setTargetClassId] = React.useState(classes[0]?._id ?? "");
  const [uploading, setUploading] = React.useState(false);
  const [extracting, setExtracting] = React.useState(false);
  const [saving, setSaving] = React.useState(false);

  const [rawText, setRawText] = React.useState("");
  const [drafts, setDrafts] = React.useState<
    (ExtractedQuestionDraft & {
      subjectId: string;
      positiveMarks: number;
      negativeMarks: number;
      verified: boolean;
    })[]
  >([]);

  const [statusMsg, setStatusMsg] = React.useState<string | null>(null);
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);

  const canvasRef = React.useRef<HTMLCanvasElement>(null);
  const [pdfPageCount, setPdfPageCount] = React.useState(0);
  const [pdfCurrentPage, setPdfCurrentPage] = React.useState(1);

  const renderPdfPage = React.useCallback(async (url: string, pageNum: number) => {
    try {
      const pdfjs = await import("pdfjs-dist");
      pdfjs.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";
      const doc = await pdfjs.getDocument(url).promise;
      setPdfPageCount(doc.numPages);
      const page = await doc.getPage(Math.min(pageNum, doc.numPages));
      const viewport = page.getViewport({ scale: 1.3 });
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      canvas.width = viewport.width;
      canvas.height = viewport.height;
      await page.render({ canvasContext: ctx, viewport }).promise;
    } catch (e) {
      console.error("[PDF Preview]", e);
    }
  }, []);

  React.useEffect(() => {
    if (uploadedDoc?.mimeType === "application/pdf") {
      renderPdfPage(uploadedDoc.url, pdfCurrentPage);
    }
  }, [uploadedDoc, pdfCurrentPage, renderPdfPage]);

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedFile) return;
    setUploading(true);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const fd = new FormData();
      fd.append("file", selectedFile);
      const res = await fetch("/api/org/uploads", { method: "POST", body: fd });
      const json = await res.json();
      if (!res.ok) {
        setErrorMsg(json.error || "File upload failed.");
        return;
      }
      setUploadedDoc(json.file);
      setPdfCurrentPage(1);
      setDrafts([]);
      setRawText("");
      setStatusMsg(`Uploaded "${json.file.originalName}". Run OCR extraction to draft questions.`);
    } finally {
      setUploading(false);
    }
  };

  const runOcrExtraction = async (overrideText?: string) => {
    if (!uploadedDoc) return;
    setExtracting(true);
    setErrorMsg(null);
    setStatusMsg(null);
    const subjName =
      subjects.find((s) => s._id === defaultSubjectId)?.name ?? "General";
    try {
      const res = await fetch(`/api/org/uploads/${uploadedDoc._id}/ocr`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          defaultSubjectName: subjName,
          clientExtractedText: overrideText,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setErrorMsg(json.error || "OCR extraction failed.");
        return;
      }

      if (json.needsClientOcr && uploadedDoc.mimeType === "application/pdf" && canvasRef.current) {
        setStatusMsg("Scanned PDF detected — running OCR on rendered page...");
        const { createWorker } = await import("tesseract.js");
        const worker = await createWorker("eng");
        try {
          const dataUrl = canvasRef.current.toDataURL("image/png");
          const ocrRes = await worker.recognize(dataUrl);
          const extracted = ocrRes.data.text ?? "";
          setRawText(extracted);
          if (extracted.trim()) {
            await runOcrExtraction(extracted);
            return;
          }
        } finally {
          await worker.terminate();
        }
      }

      setRawText(json.rawText ?? "");
      const mapped = (json.drafts ?? []).map((d: ExtractedQuestionDraft) => ({
        ...d,
        subjectId: defaultSubjectId || subjects[0]?._id || "",
        positiveMarks: 4,
        negativeMarks: 1,
        verified: false,
      }));
      setDrafts(mapped);
      setStatusMsg(
        `Extracted ${mapped.length} draft question(s). Verify every question & answer key before saving.`
      );
    } finally {
      setExtracting(false);
    }
  };

  const handleSaveVerified = async () => {
    const ready = drafts.filter((d) => d.verified);
    if (!ready.length) {
      setErrorMsg("Verify at least one question before saving.");
      return;
    }
    for (const q of ready) {
      if (q.type !== "NUMERICAL" && q.correctOptions.length === 0) {
        setErrorMsg(`Select a correct answer for "${q.prompt.slice(0, 40)}...".`);
        return;
      }
    }

    setSaving(true);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/org/questions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          questions: ready.map((q) => ({
            bankId: targetBankId || undefined,
            subjectId: q.subjectId,
            classId: targetClassId || undefined,
            chapter: q.chapter || "General",
            difficulty: q.difficulty,
            type: q.type,
            prompt: q.prompt,
            options: q.type === "NUMERICAL" ? [] : q.options.filter((o) => o.text.trim()),
            correctOptions: q.type === "NUMERICAL" ? [] : q.correctOptions,
            numericalAnswer:
              q.type === "NUMERICAL"
                ? q.numericalAnswer ?? { value: 0, tolerance: 0.01 }
                : undefined,
            explanation: q.explanation,
            positiveMarks: q.positiveMarks,
            negativeMarks: q.negativeMarks,
            unansweredMarks: 0,
            sourceType: "OCR_REVIEWED",
            sourceFileId: uploadedDoc?._id,
          })),
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setErrorMsg(json.error || "Failed to save verified questions.");
        return;
      }
      setStatusMsg(`Saved ${json.count} verified question(s).`);
      setDrafts((prev) => prev.filter((d) => !d.verified));
      onImported();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <FileUp className="h-5 w-5 text-blue-600" aria-hidden="true" />
            Upload Question Document (PDF, JPG, JPEG, PNG, WebP)
          </CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleUpload} className="grid gap-4 sm:grid-cols-4 items-end">
            <div className="sm:col-span-2 space-y-1">
              <label htmlFor="org-ocr-file" className="text-xs font-medium text-slate-700">
                Select File *
              </label>
              <Input
                id="org-ocr-file"
                type="file"
                accept=".pdf,.jpg,.jpeg,.png,.webp"
                required
                onChange={(e) => setSelectedFile(e.target.files?.[0] ?? null)}
              />
            </div>
            <div className="space-y-1">
              <label htmlFor="org-ocr-sub" className="text-xs font-medium text-slate-700">
                Default Subject
              </label>
              <Select
                id="org-ocr-sub"
                value={defaultSubjectId}
                onChange={(e) => setDefaultSubjectId(e.target.value)}
              >
                {subjects.map((s) => (
                  <option key={s._id} value={s._id}>
                    {s.name}
                  </option>
                ))}
              </Select>
            </div>
            <Button type="submit" disabled={!selectedFile || uploading}>
              {uploading ? "Uploading..." : "Upload & Preview"}
            </Button>
          </form>
        </CardContent>
      </Card>

      {statusMsg ? (
        <div role="status" className="rounded-lg border border-blue-200 bg-blue-50 px-4 py-3 text-sm text-blue-900">
          {statusMsg}
        </div>
      ) : null}
      {errorMsg ? (
        <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          {errorMsg}
        </div>
      ) : null}

      {uploadedDoc ? (
        <div className="grid gap-6 lg:grid-cols-12">
          <Card className="lg:col-span-5">
            <CardHeader className="flex flex-row items-center justify-between gap-2">
              <CardTitle className="truncate text-sm">{uploadedDoc.originalName}</CardTitle>
              <Button size="sm" onClick={() => runOcrExtraction()} disabled={extracting}>
                <ScanText className="h-4 w-4" aria-hidden="true" />
                {extracting ? "Extracting..." : "Run OCR"}
              </Button>
            </CardHeader>
            <CardContent className="space-y-4">
              {uploadedDoc.mimeType === "application/pdf" ? (
                <div className="space-y-2">
                  <div className="overflow-auto rounded-lg border bg-slate-100 p-2 max-h-[380px]">
                    <canvas ref={canvasRef} className="mx-auto max-w-full" />
                  </div>
                  {pdfPageCount > 1 ? (
                    <div className="flex items-center justify-between text-xs">
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={pdfCurrentPage <= 1}
                        onClick={() => setPdfCurrentPage((p) => p - 1)}
                      >
                        <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                      </Button>
                      <span>
                        Page {pdfCurrentPage} / {pdfPageCount}
                      </span>
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={pdfCurrentPage >= pdfPageCount}
                        onClick={() => setPdfCurrentPage((p) => p + 1)}
                      >
                        <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </Button>
                    </div>
                  ) : null}
                </div>
              ) : (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={uploadedDoc.url}
                  alt={uploadedDoc.originalName}
                  className="mx-auto max-h-[340px] rounded border object-contain"
                />
              )}
              <Textarea
                rows={4}
                value={rawText}
                onChange={(e) => setRawText(e.target.value)}
                placeholder="Extracted raw text..."
              />
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={!rawText.trim()}
                onClick={() => runOcrExtraction(rawText)}
              >
                Re-parse Text
              </Button>
            </CardContent>
          </Card>

          <Card className="lg:col-span-7">
            <CardHeader className="flex flex-wrap flex-row items-center justify-between gap-2">
              <div>
                <CardTitle>Mandatory Verification Queue</CardTitle>
                <p className="text-xs text-amber-700 flex items-center gap-1 mt-0.5">
                  <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                  Never trust OCR answers blindly — verify before saving.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Select
                  value={targetBankId}
                  onChange={(e) => setTargetBankId(e.target.value)}
                  className="w-36 min-h-9 text-xs"
                >
                  <option value="">General Bank</option>
                  {banks.map((b) => (
                    <option key={b._id} value={b._id}>
                      {b.name}
                    </option>
                  ))}
                </Select>
                <Select
                  value={targetClassId}
                  onChange={(e) => setTargetClassId(e.target.value)}
                  className="w-32 min-h-9 text-xs"
                >
                  <option value="">Any Class</option>
                  {classes.map((c) => (
                    <option key={c._id} value={c._id}>
                      {c.name}
                    </option>
                  ))}
                </Select>
                <Button size="sm" onClick={handleSaveVerified} disabled={saving || !drafts.length}>
                  <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                  Save Verified
                </Button>
              </div>
            </CardHeader>
            <CardContent className="space-y-4 max-h-[600px] overflow-y-auto">
              {drafts.map((draft, idx) => (
                <div
                  key={draft.tempId}
                  className={`rounded-xl border p-4 space-y-3 ${
                    draft.verified ? "border-emerald-300 bg-emerald-50/30" : "border-amber-200"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <Badge variant={draft.verified ? "success" : "warning"}>
                      Draft #{idx + 1} &bull; {draft.verified ? "Verified" : "Unverified"}
                    </Badge>
                    <div className="flex items-center gap-3">
                      <label className="flex items-center gap-1.5 text-xs font-semibold cursor-pointer">
                        <input
                          type="checkbox"
                          checked={draft.verified}
                          onChange={(e) =>
                            setDrafts((prev) =>
                              prev.map((d, i) =>
                                i === idx ? { ...d, verified: e.target.checked } : d
                              )
                            )
                          }
                        />
                        Verified
                      </label>
                      <button
                        type="button"
                        onClick={() =>
                          setDrafts((prev) => prev.filter((_, i) => i !== idx))
                        }
                        className="text-red-600"
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>
                  </div>

                  <div className="grid gap-2 sm:grid-cols-3">
                    <Select
                      value={draft.subjectId}
                      onChange={(e) =>
                        setDrafts((prev) =>
                          prev.map((d, i) =>
                            i === idx ? { ...d, subjectId: e.target.value } : d
                          )
                        )
                      }
                    >
                      {subjects.map((s) => (
                        <option key={s._id} value={s._id}>
                          {s.name}
                        </option>
                      ))}
                    </Select>
                    <Input
                      value={draft.chapter}
                      onChange={(e) =>
                        setDrafts((prev) =>
                          prev.map((d, i) =>
                            i === idx ? { ...d, chapter: e.target.value } : d
                          )
                        )
                      }
                      placeholder="Chapter"
                    />
                    <Select
                      value={draft.type}
                      onChange={(e) =>
                        setDrafts((prev) =>
                          prev.map((d, i) =>
                            i === idx
                              ? { ...d, type: e.target.value as typeof draft.type }
                              : d
                          )
                        )
                      }
                    >
                      <option value="SINGLE_MCQ">Single MCQ</option>
                      <option value="MULTI_MCQ">Multi MCQ</option>
                      <option value="NUMERICAL">Numerical</option>
                    </Select>
                  </div>

                  <Textarea
                    rows={2}
                    value={draft.prompt}
                    onChange={(e) =>
                      setDrafts((prev) =>
                        prev.map((d, i) =>
                          i === idx ? { ...d, prompt: e.target.value } : d
                        )
                      )
                    }
                  />
                  {draft.prompt.trim() ? (
                    <MathRenderer content={draft.prompt} className="text-xs bg-slate-50 p-2 rounded" />
                  ) : null}

                  {draft.type !== "NUMERICAL" ? (
                    <div className="space-y-1.5">
                      {draft.options.map((opt, oi) => (
                        <div key={opt.key} className="flex items-center gap-2">
                          <input
                            type={draft.type === "SINGLE_MCQ" ? "radio" : "checkbox"}
                            name={`draft-c-${draft.tempId}`}
                            checked={draft.correctOptions.includes(opt.key)}
                            onChange={() =>
                              setDrafts((prev) =>
                                prev.map((d, i) => {
                                  if (i !== idx) return d;
                                  const next =
                                    d.type === "SINGLE_MCQ"
                                      ? [opt.key]
                                      : d.correctOptions.includes(opt.key)
                                      ? d.correctOptions.filter((k) => k !== opt.key)
                                      : [...d.correctOptions, opt.key];
                                  return { ...d, correctOptions: next };
                                })
                              )
                            }
                          />
                          <span className="w-5 text-xs font-bold">{opt.key}.</span>
                          <Input
                            value={opt.text}
                            onChange={(e) =>
                              setDrafts((prev) =>
                                prev.map((d, i) =>
                                  i === idx
                                    ? {
                                        ...d,
                                        options: d.options.map((o, k) =>
                                          k === oi ? { ...o, text: e.target.value } : o
                                        ),
                                      }
                                    : d
                                )
                              )
                            }
                          />
                        </div>
                      ))}
                    </div>
                  ) : (
                    <Input
                      type="number"
                      step="any"
                      value={draft.numericalAnswer?.value ?? 0}
                      onChange={(e) =>
                        setDrafts((prev) =>
                          prev.map((d, i) =>
                            i === idx
                              ? {
                                  ...d,
                                  numericalAnswer: {
                                    value: Number(e.target.value),
                                    tolerance: 0.01,
                                  },
                                }
                              : d
                          )
                        )
                      }
                    />
                  )}
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      ) : null}
    </div>
  );
}
