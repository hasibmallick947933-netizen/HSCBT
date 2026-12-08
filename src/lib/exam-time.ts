import type { IExamination } from "@/models/Examination";

export type ExamAvailabilityState =
  | "UPCOMING"
  | "LIVE_OPEN"
  | "LATE_ENTRY_CLOSED"
  | "ENDED"
  | "DRAFT";

export interface ExamWindowInfo {
  state: ExamAvailabilityState;
  serverNow: Date;
  canStartNewAttempt: boolean;
  reason?: string;
  lateCutoffAt: Date;
}

export function evaluateExamWindow(
  exam: Pick<
    IExamination,
    "status" | "startTime" | "endTime" | "durationMinutes" | "lateEntryAllowed" | "lateEntryMinutes"
  >,
  serverNow: Date = new Date()
): ExamWindowInfo {
  if (exam.status === "DRAFT" || exam.status === "ARCHIVED") {
    return {
      state: "DRAFT",
      serverNow,
      canStartNewAttempt: false,
      reason: "This examination is not published yet.",
      lateCutoffAt: new Date(exam.startTime),
    };
  }

  const start = new Date(exam.startTime);
  const end = new Date(exam.endTime);
  const lateCutoffAt = exam.lateEntryAllowed
    ? new Date(Math.min(end.getTime(), start.getTime() + (exam.lateEntryMinutes ?? 15) * 60_000))
    : end;

  if (serverNow < start) {
    return {
      state: "UPCOMING",
      serverNow,
      canStartNewAttempt: false,
      reason: `Examination opens at ${start.toISOString()}.`,
      lateCutoffAt,
    };
  }

  if (serverNow >= end || exam.status === "COMPLETED") {
    return {
      state: "ENDED",
      serverNow,
      canStartNewAttempt: false,
      reason: "The examination window has closed.",
      lateCutoffAt,
    };
  }

  if (exam.lateEntryAllowed && exam.lateEntryMinutes > 0 && serverNow > lateCutoffAt) {
    return {
      state: "LATE_ENTRY_CLOSED",
      serverNow,
      canStartNewAttempt: false,
      reason: `Late entry window (${exam.lateEntryMinutes} min after start) has expired.`,
      lateCutoffAt,
    };
  }

  return {
    state: "LIVE_OPEN",
    serverNow,
    canStartNewAttempt: true,
    lateCutoffAt,
  };
}

export function computeAttemptDeadline(
  startedAt: Date,
  durationMinutes: number,
  examEndTime: Date
): Date {
  const durationDeadline = new Date(startedAt.getTime() + durationMinutes * 60_000);
  const end = new Date(examEndTime);
  return durationDeadline < end ? durationDeadline : end;
}
