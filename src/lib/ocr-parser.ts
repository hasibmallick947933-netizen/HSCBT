import type { QuestionType } from "@/models/Question";

export interface ExtractedQuestionDraft {
  tempId: string;
  subjectName: string;
  chapter: string;
  difficulty: "Easy" | "Medium" | "Hard";
  type: QuestionType;
  prompt: string;
  options: { key: string; text: string }[];
  correctOptions: string[];
  numericalAnswer?: { value: number; tolerance: number };
  explanation: string;
  confidenceNote: string;
}

/**
 * Parses raw OCR or PDF extracted text into structured draft questions.
 * Always flags extracted drafts for mandatory organization admin verification.
 */
export function parseExtractedTextToDrafts(
  rawText: string,
  defaultSubjectName = "General"
): ExtractedQuestionDraft[] {
  const normalized = rawText
    .replace(/\r\n/g, "\n")
    .replace(/\t/g, " ")
    .replace(/[ ]{2,}/g, " ")
    .trim();

  if (!normalized) return [];

  const blocks = normalized
    .split(/\n(?=(?:Q\.?\s*\d+|\d+\s*[.)]))/i)
    .map((b) => b.trim())
    .filter((b) => b.length > 8);

  const chunks = blocks.length > 0 ? blocks : [normalized];

  return chunks.map((block, idx) => {
    const cleanedBlock = block.replace(/^(?:Q\.?\s*\d+[.:)]?|\d+[.)])\s*/i, "").trim();

    const optionMatches = Array.from(
      cleanedBlock.matchAll(
        /(?:^|\n|\s)(?:\(?([A-Da-d1-4])[).:\]])\s+([\s\S]*?)(?=(?:\n|\s)\(?[A-Da-d1-4][).:\]]\s+|(?:\n|\s)(?:Ans|Answer|Correct|Sol|Explanation)\s*[:\-]|$)/gi
      )
    );

    let prompt = cleanedBlock;
    const options: { key: string; text: string }[] = [];

    if (optionMatches.length >= 2) {
      const firstIndex = optionMatches[0].index ?? 0;
      prompt = cleanedBlock.slice(0, firstIndex).trim();
      const keyMap: Record<string, string> = { "1": "A", "2": "B", "3": "C", "4": "D" };
      for (const m of optionMatches.slice(0, 6)) {
        const rawKey = m[1].toUpperCase();
        const key = keyMap[rawKey] ?? rawKey;
        const text = m[2].trim();
        if (text) options.push({ key, text });
      }
    }

    const ansMatch = cleanedBlock.match(
      /(?:Ans|Answer|Correct(?:\s+Option)?)\s*[:\-]\s*\(?([A-D1-4]|[-+]?\d+(?:\.\d+)?)\)?/i
    );
    const solMatch = cleanedBlock.match(/(?:Sol|Explanation)\s*[:\-]\s*([\s\S]+)$/i);

    let suggestedType: QuestionType = options.length >= 2 ? "SINGLE_MCQ" : "NUMERICAL";
    const suggestedCorrect: string[] = [];
    let numericalVal: number | undefined;

    if (ansMatch) {
      const rawAns = ansMatch[1].toUpperCase();
      if (["A", "B", "C", "D"].includes(rawAns)) {
        suggestedCorrect.push(rawAns);
        suggestedType = "SINGLE_MCQ";
      } else if (["1", "2", "3", "4"].includes(rawAns) && options.length >= 2) {
        const mapped = { "1": "A", "2": "B", "3": "C", "4": "D" }[rawAns];
        if (mapped) suggestedCorrect.push(mapped);
      } else if (!Number.isNaN(Number(rawAns)) && options.length < 2) {
        numericalVal = Number(rawAns);
        suggestedType = "NUMERICAL";
      }
    }

    if (suggestedType !== "NUMERICAL" && options.length < 4) {
      for (const k of ["A", "B", "C", "D"]) {
        if (!options.some((o) => o.key === k)) options.push({ key: k, text: "" });
      }
    }

    return {
      tempId: `ocr-${Date.now()}-${idx + 1}`,
      subjectName: defaultSubjectName,
      chapter: "General",
      difficulty: "Medium",
      type: suggestedType,
      prompt: prompt || cleanedBlock,
      options: suggestedType === "NUMERICAL" ? [] : options,
      correctOptions: suggestedCorrect,
      numericalAnswer:
        suggestedType === "NUMERICAL"
          ? { value: numericalVal ?? 0, tolerance: 0.01 }
          : undefined,
      explanation: solMatch ? solMatch[1].trim() : "",
      confidenceNote:
        "OCR draft extracted — admin must verify prompt, options, and select the correct answer before publishing.",
    };
  });
}
