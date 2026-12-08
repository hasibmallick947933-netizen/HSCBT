import {
  ExaminationAttempt,
  ExaminationResult,
  Question,
  StudentResponse,
  Examination,
  type IExaminationResult,
  type ISubjectScoreBreakdown,
  type IQuestionEvaluation,
} from "@/models";
import type { AttemptStatus } from "@/models/ExaminationAttempt";
import type { Types } from "mongoose";

export async function finalizeAndEvaluateAttempt(params: {
  attemptId: string;
  finalStatus: Exclude<AttemptStatus, "IN_PROGRESS">;
  submissionReason: string;
}): Promise<{ attempt: unknown; result: IExaminationResult; alreadySubmitted: boolean }> {
  const { attemptId, finalStatus, submissionReason } = params;
  const now = new Date();

  const existingAttempt = await ExaminationAttempt.findById(attemptId);
  if (!existingAttempt) {
    throw new Error("Attempt not found");
  }

  if (existingAttempt.status !== "IN_PROGRESS") {
    const existingResult = await ExaminationResult.findOne({ attemptId });
    if (existingResult) {
      return { attempt: existingAttempt, result: existingResult, alreadySubmitted: true };
    }
  }

  const lockedAttempt = await ExaminationAttempt.findOneAndUpdate(
    { _id: attemptId, status: "IN_PROGRESS" },
    {
      $set: {
        status: finalStatus,
        submittedAt: now,
        submissionReason,
      },
    },
    { new: true }
  );

  const attempt = lockedAttempt ?? existingAttempt;

  const alreadyResult = await ExaminationResult.findOne({ attemptId });
  if (alreadyResult) {
    return { attempt, result: alreadyResult, alreadySubmitted: !lockedAttempt };
  }

  const [exam, responses] = await Promise.all([
    Examination.findById(attempt.examinationId).lean(),
    StudentResponse.find({ attemptId: attempt._id }).lean(),
  ]);

  if (!exam) {
    throw new Error("Examination not found for attempt");
  }

  const questionIds = attempt.questionOrder.map((q) => q.questionId);
  const questions = await Question.find({
    _id: { $in: questionIds },
    organizationId: attempt.organizationId,
  }).lean();

  const questionMap = new Map(questions.map((q) => [String(q._id), q]));
  const responseMap = new Map(responses.map((r) => [String(r.questionId), r]));

  const sectionMarkMap = new Map<
    string,
    { positive: number; negative: number; unanswered: number }
  >();
  for (const sec of exam.sections ?? []) {
    const overrideMap = new Map(
      (sec.questionOverrides ?? []).map((o) => [String(o.questionId), o])
    );
    for (const qId of sec.questionIds) {
      const idStr = String(qId);
      const ov = overrideMap.get(idStr);
      sectionMarkMap.set(idStr, {
        positive: ov ? ov.positiveMarks : sec.defaultPositiveMarks,
        negative: ov ? ov.negativeMarks : sec.defaultNegativeMarks,
        unanswered: ov ? ov.unansweredMarks : sec.defaultUnansweredMarks,
      });
    }
  }

  let correctCount = 0;
  let incorrectCount = 0;
  let unansweredCount = 0;
  let positiveMarksTotal = 0;
  let negativeMarksTotal = 0;
  let maxScore = 0;

  const subjectMap = new Map<
    string,
    {
      subjectId: Types.ObjectId;
      subjectName: string;
      totalQuestions: number;
      correctCount: number;
      incorrectCount: number;
      unansweredCount: number;
      positiveMarks: number;
      negativeMarks: number;
      score: number;
      maxScore: number;
    }
  >();

  const questionResults: IQuestionEvaluation[] = [];

  for (const item of attempt.questionOrder) {
    const qIdStr = String(item.questionId);
    const question = questionMap.get(qIdStr);
    if (!question) continue;

    const resp = responseMap.get(qIdStr);
    const markRule = sectionMarkMap.get(qIdStr) ?? {
      positive: question.positiveMarks ?? 4,
      negative: question.negativeMarks ?? 1,
      unanswered: question.unansweredMarks ?? 0,
    };

    maxScore += markRule.positive;

    const subjKey = String(item.subjectId);
    const subjStat = subjectMap.get(subjKey) ?? {
      subjectId: item.subjectId,
      subjectName: item.subjectName || question.subjectName || "General",
      totalQuestions: 0,
      correctCount: 0,
      incorrectCount: 0,
      unansweredCount: 0,
      positiveMarks: 0,
      negativeMarks: 0,
      score: 0,
      maxScore: 0,
    };
    subjStat.totalQuestions += 1;
    subjStat.maxScore += markRule.positive;

    const selectedOptions = resp?.selectedOptions ?? [];
    const numericalValue = resp?.numericalValue ?? null;

    let isUnanswered = false;
    let isCorrect = false;

    if (question.type === "NUMERICAL") {
      isUnanswered = numericalValue === null || Number.isNaN(numericalValue);
      if (!isUnanswered && question.numericalAnswer) {
        const tol = question.numericalAnswer.tolerance ?? 0.01;
        isCorrect =
          Math.abs(Number(numericalValue) - Number(question.numericalAnswer.value)) <= tol;
      }
    } else if (question.type === "MULTI_MCQ") {
      isUnanswered = selectedOptions.length === 0;
      if (!isUnanswered) {
        const expected = [...(question.correctOptions ?? [])].sort();
        const actual = [...new Set(selectedOptions)].sort();
        isCorrect =
          expected.length === actual.length &&
          expected.every((val, idx) => val === actual[idx]);
      }
    } else {
      isUnanswered = selectedOptions.length === 0;
      if (!isUnanswered) {
        isCorrect =
          selectedOptions.length === 1 &&
          (question.correctOptions ?? []).includes(selectedOptions[0]);
      }
    }

    let marksAwarded = 0;
    if (isUnanswered) {
      unansweredCount += 1;
      subjStat.unansweredCount += 1;
      marksAwarded = markRule.unanswered;
      subjStat.score += marksAwarded;
    } else if (isCorrect) {
      correctCount += 1;
      subjStat.correctCount += 1;
      marksAwarded = markRule.positive;
      positiveMarksTotal += markRule.positive;
      subjStat.positiveMarks += markRule.positive;
      subjStat.score += markRule.positive;
    } else {
      incorrectCount += 1;
      subjStat.incorrectCount += 1;
      marksAwarded = -Math.abs(markRule.negative);
      negativeMarksTotal += Math.abs(markRule.negative);
      subjStat.negativeMarks += Math.abs(markRule.negative);
      subjStat.score -= Math.abs(markRule.negative);
    }

    subjectMap.set(subjKey, subjStat);

    questionResults.push({
      questionId: question._id,
      subjectName: item.subjectName || question.subjectName || "General",
      questionType: question.type,
      selectedOptions,
      numericalValue,
      correctOptions: question.correctOptions ?? [],
      numericalAnswer: question.numericalAnswer
        ? {
            value: question.numericalAnswer.value,
            tolerance: question.numericalAnswer.tolerance ?? 0.01,
          }
        : undefined,
      isCorrect,
      isUnanswered,
      marksAwarded,
      maxMarks: markRule.positive,
    });
  }

  const totalScore = Number((positiveMarksTotal - negativeMarksTotal).toFixed(2));
  const attemptedCount = correctCount + incorrectCount;
  const accuracy =
    attemptedCount > 0 ? Number(((correctCount / attemptedCount) * 100).toFixed(2)) : 0;
  const percentage =
    maxScore > 0 ? Number(((totalScore / maxScore) * 100).toFixed(2)) : 0;

  const subjectBreakdown: ISubjectScoreBreakdown[] = Array.from(subjectMap.values()).map(
    (stat) => {
      const subAttempted = stat.correctCount + stat.incorrectCount;
      return {
        subjectId: stat.subjectId,
        subjectName: stat.subjectName,
        totalQuestions: stat.totalQuestions,
        correctCount: stat.correctCount,
        incorrectCount: stat.incorrectCount,
        unansweredCount: stat.unansweredCount,
        positiveMarks: stat.positiveMarks,
        negativeMarks: stat.negativeMarks,
        score: Number(stat.score.toFixed(2)),
        maxScore: stat.maxScore,
        accuracy:
          subAttempted > 0
            ? Number(((stat.correctCount / subAttempted) * 100).toFixed(2))
            : 0,
      };
    }
  );

  const resultDoc = await ExaminationResult.findOneAndUpdate(
    { attemptId: attempt._id },
    {
      $setOnInsert: {
        organizationId: attempt.organizationId,
        attemptId: attempt._id,
        examinationId: attempt.examinationId,
        studentUserId: attempt.studentUserId,
        studentId: attempt.studentId,
        attemptNumber: attempt.attemptNumber,
        totalQuestions: attempt.questionOrder.length,
        correctCount,
        incorrectCount,
        unansweredCount,
        positiveMarks: positiveMarksTotal,
        negativeMarks: negativeMarksTotal,
        totalScore,
        maxScore,
        percentage,
        accuracy,
        subjectBreakdown,
        questionResults,
        evaluatedAt: now,
      },
    },
    { upsert: true, new: true }
  );

  return {
    attempt,
    result: resultDoc,
    alreadySubmitted: !lockedAttempt,
  };
}
