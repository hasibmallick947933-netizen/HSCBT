import type { ExamTemplateType } from "@/models/Examination";

export interface ExamTemplatePreset {
  templateType: ExamTemplateType;
  label: string;
  description: string;
  suggestedDurationMinutes: number;
  defaultPositiveMarks: number;
  defaultNegativeMarks: number;
  defaultUnansweredMarks: number;
  suggestedSubjects: { name: string; suggestedCount: number }[];
}

export const EXAM_TEMPLATE_PRESETS: Record<ExamTemplateType, ExamTemplatePreset> = {
  NEET: {
    templateType: "NEET",
    label: "NEET UG Template",
    description:
      "Suggested +4 / -1 / 0 marking across Physics, Chemistry & Biology (all counts & marks configurable).",
    suggestedDurationMinutes: 200,
    defaultPositiveMarks: 4,
    defaultNegativeMarks: 1,
    defaultUnansweredMarks: 0,
    suggestedSubjects: [
      { name: "Physics", suggestedCount: 45 },
      { name: "Chemistry", suggestedCount: 45 },
      { name: "Biology", suggestedCount: 90 },
    ],
  },
  JEE_MAIN: {
    templateType: "JEE_MAIN",
    label: "JEE Main Template",
    description:
      "Suggested +4 / -1 / 0 marking across Physics, Chemistry & Mathematics (MCQ + Numerical, editable).",
    suggestedDurationMinutes: 180,
    defaultPositiveMarks: 4,
    defaultNegativeMarks: 1,
    defaultUnansweredMarks: 0,
    suggestedSubjects: [
      { name: "Physics", suggestedCount: 25 },
      { name: "Chemistry", suggestedCount: 25 },
      { name: "Mathematics", suggestedCount: 25 },
    ],
  },
  JEE_ADVANCED: {
    templateType: "JEE_ADVANCED",
    label: "JEE Advanced Template",
    description:
      "Multi-type Physics, Chemistry & Mathematics (+4 / -2 or custom per-question marking).",
    suggestedDurationMinutes: 180,
    defaultPositiveMarks: 4,
    defaultNegativeMarks: 2,
    defaultUnansweredMarks: 0,
    suggestedSubjects: [
      { name: "Physics", suggestedCount: 18 },
      { name: "Chemistry", suggestedCount: 18 },
      { name: "Mathematics", suggestedCount: 18 },
    ],
  },
  CUSTOM: {
    templateType: "CUSTOM",
    label: "Universal Custom Exam",
    description:
      "Configure any of your organization's subjects, classes, question counts, duration, and marking scheme.",
    suggestedDurationMinutes: 60,
    defaultPositiveMarks: 4,
    defaultNegativeMarks: 1,
    defaultUnansweredMarks: 0,
    suggestedSubjects: [],
  },
};

export const SUGGESTED_SUBJECT_OPTIONS = [
  "Physics",
  "Chemistry",
  "Mathematics",
  "Biology",
  "English",
  "Science",
  "Social Science",
  "Mathematics (Foundation)",
  "Computer Science",
];

export const SUGGESTED_CLASS_OPTIONS = [
  "Class 1",
  "Class 2",
  "Class 3",
  "Class 4",
  "Class 5",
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
