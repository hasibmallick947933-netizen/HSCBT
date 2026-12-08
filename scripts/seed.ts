import fs from "node:fs";
import path from "node:path";
import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import {
  PlatformOwner,
  Organization,
  OrganizationSetting,
  User,
  Subject,
  ClassModel,
  Batch,
  Student,
  QuestionBank,
  Question,
  Examination,
  ExaminationAssignment,
  ExaminationAttempt,
  StudentResponse,
  ViolationLog,
  ExaminationResult,
  PaymentRecord,
  AuditLog,
} from "../src/models";
import { finalizeAndEvaluateAttempt } from "../src/lib/evaluator";
import {
  buildOrgAdminUsername,
  buildOrgCode,
  buildStudentRollId,
  buildStudentUsername,
} from "../src/lib/id-format";

const envLocalPath = path.join(process.cwd(), ".env.local");
if (fs.existsSync(envLocalPath)) {
  for (const line of fs.readFileSync(envLocalPath, "utf8").split("\n")) {
    const t = line.trim();
    if (!t || t.startsWith("#")) continue;
    const eq = t.indexOf("=");
    if (eq > 0) {
      const k = t.slice(0, eq).trim();
      const v = t.slice(eq + 1).trim();
      if (!process.env[k]) process.env[k] = v;
    }
  }
}

async function seed() {
  const uri = process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/examgrid_cbt";
  await mongoose.connect(uri);
  console.log("[Seed] Connected to:", uri);

  await mongoose.connection.dropDatabase();
  await Promise.all([
    PlatformOwner.syncIndexes(),
    Organization.syncIndexes(),
    OrganizationSetting.syncIndexes(),
    User.syncIndexes(),
    Subject.syncIndexes(),
    ClassModel.syncIndexes(),
    Batch.syncIndexes(),
    Student.syncIndexes(),
    QuestionBank.syncIndexes(),
    Question.syncIndexes(),
    Examination.syncIndexes(),
    ExaminationAssignment.syncIndexes(),
    ExaminationAttempt.syncIndexes(),
    StudentResponse.syncIndexes(),
    ViolationLog.syncIndexes(),
    ExaminationResult.syncIndexes(),
    PaymentRecord.syncIndexes(),
    AuditLog.syncIndexes(),
  ]);

  const ownerUsername = (process.env.SEED_OWNER_USERNAME || "hasibmallick").toLowerCase();
  const ownerEmail = (
    process.env.SEED_OWNER_EMAIL || "hasibmallick947933@gmail.com"
  ).toLowerCase();
  const ownerPassword = process.env.SEED_OWNER_PASSWORD || "Hasib@2504";

  const ownerUser = await User.create({
    username: ownerUsername,
    email: ownerEmail,
    passwordHash: await bcrypt.hash(ownerPassword, 12),
    role: "PLATFORM_OWNER",
    fullName: "Hasib Mallick",
    isActive: true,
  });

  await PlatformOwner.create({
    userId: ownerUser._id,
    displayName: "Hasib Mallick",
    contactEmail: ownerEmail,
    platformName: "HSCBT",
    platformTagline: "Secure Online Testing Platform",
  });

  const subStart = new Date();
  const subExpiry = new Date(subStart.getTime() + 30 * 24 * 60 * 60 * 1000);

  // ORG 1: Coaching Centre (Apex NEET & JEE Academy)
  const apexName = "Apex NEET & JEE Academy";
  const apexOrgCode = buildOrgCode("COACHING_CENTRE", apexName, "0001");
  const apexAdminCode = "ADM-CC-APEXNEET-0001";
  const apexAdminUsername = buildOrgAdminUsername(apexName, "0001");

  const apexOrg = await Organization.create({
    orgCode: apexOrgCode,
    adminCode: apexAdminCode,
    type: "COACHING_CENTRE",
    name: apexName,
    ownerName: "Dr. R. K. Nair",
    email: "admin@apexacademy.edu.in",
    phone: "+91-9810000101",
    address: "Sector 14, Kota, Rajasthan",
    classesTaught: ["Class 11", "Class 12", "Dropper"],
    subjectsTaught: ["Physics", "Chemistry", "Biology"],
    currentStudentCount: 4,
    maxStudentCapacity: 250,
    status: "ACTIVE",
    paymentStatus: "PAID",
    subscriptionPlan: "MONTHLY_1000",
    subscriptionAmountInr: 1000,
    subscriptionStatus: "ACTIVE",
    subscriptionStartDate: subStart,
    subscriptionExpiryDate: subExpiry,
    planPlaceholder: "Monthly SaaS Plan (₹1,000/month)",
    paymentReference: "UTR-APEX-2026-01",
    approvedAt: subStart,
    approvedBy: ownerUser._id,
    createdBy: ownerUser._id,
  });

  const apexAdmin = await User.create({
    username: apexAdminUsername,
    permanentId: apexAdminCode,
    email: "admin@apexacademy.edu.in",
    passwordHash: await bcrypt.hash("Apex@2026!", 12),
    role: "ORG_ADMIN",
    organizationId: apexOrg._id,
    fullName: "Dr. R. K. Nair",
    isActive: true,
    mustChangePassword: false,
  });
  apexOrg.adminUserId = apexAdmin._id;
  await apexOrg.save();

  await Promise.all([
    OrganizationSetting.create({
      organizationId: apexOrg._id,
      onboardingCompleted: true,
      defaultStrictTabPolicy: true,
      defaultViolationPolicy: "SUBMIT_AFTER_1",
      tagline: "Precision NEET & JEE Preparation",
    }),
    PaymentRecord.create({
      organizationId: apexOrg._id,
      planName: "Institute 250-Student Tier",
      assignedCapacity: 250,
      status: "PAID",
      paymentReference: "UTR-APEX-2026-01",
      recordedBy: ownerUser._id,
    }),
  ]);

  const [apexPhys, apexChem, apexBio] = await Subject.insertMany([
    { organizationId: apexOrg._id, name: "Physics", code: "PHY" },
    { organizationId: apexOrg._id, name: "Chemistry", code: "CHE" },
    { organizationId: apexOrg._id, name: "Biology", code: "BIO" },
  ]);

  const [apexC11, apexC12, apexDropper] = await ClassModel.insertMany([
    { organizationId: apexOrg._id, name: "Class 11", order: 1 },
    { organizationId: apexOrg._id, name: "Class 12", order: 2 },
    { organizationId: apexOrg._id, name: "Dropper", order: 3 },
  ]);

  const [apexB11, apexB12] = await Batch.insertMany([
    {
      organizationId: apexOrg._id,
      classId: apexC11._id,
      name: "Class 11 Morning Batch",
      code: "APEX11M",
    },
    {
      organizationId: apexOrg._id,
      classId: apexC12._id,
      name: "Class 12 Target Batch",
      code: "APEX12T",
    },
  ]);

  const studPass = await bcrypt.hash("Student@2026", 12);
  const apexStudents = [];
  for (let i = 1; i <= 4; i++) {
    const cls = i <= 2 ? apexC11 : i === 3 ? apexC12 : apexDropper;
    const batDoc = i <= 2 ? apexB11 : apexB12;
    const suffix = String(i).padStart(3, "0");
    const studentUsername = buildStudentUsername({
      instituteName: apexName,
      className: cls.name,
      batchCodeOrName: batDoc.code,
      suffix,
    });
    const studentRoll = buildStudentRollId({
      instituteName: apexName,
      className: cls.name,
      batchCodeOrName: batDoc.code,
      suffix,
    });

    const u = await User.create({
      username: studentUsername,
      passwordHash: studPass,
      role: "STUDENT",
      organizationId: apexOrg._id,
      fullName: `Apex Student ${i}`,
      isActive: true,
    });
    const st = await Student.create({
      organizationId: apexOrg._id,
      userId: u._id,
      fullName: `Apex Student ${i}`,
      rollNumber: studentRoll,
      classId: cls._id,
      batchIds: [batDoc._id],
      subjectIds: [apexPhys._id, apexChem._id, apexBio._id],
      isActive: true,
    });
    apexStudents.push({ user: u, student: st });
  }

  const apexBank = await QuestionBank.create({
    organizationId: apexOrg._id,
    name: "Apex NEET Core Bank",
    subjectId: apexBio._id,
    createdBy: apexAdmin._id,
  });

  const apexQs = await Question.insertMany([
    {
      organizationId: apexOrg._id,
      bankId: apexBank._id,
      subjectId: apexBio._id,
      subjectName: "Biology",
      classId: apexC11._id,
      className: "Class 11",
      chapter: "Cell Biology",
      difficulty: "Easy",
      type: "SINGLE_MCQ",
      prompt: "Which organelle is known as the powerhouse of the cell?",
      options: [
        { key: "A", text: "Mitochondria" },
        { key: "B", text: "Golgi body" },
        { key: "C", text: "Ribosome" },
        { key: "D", text: "Lysosome" },
      ],
      correctOptions: ["A"],
      explanation: "Mitochondria generate ATP via oxidative phosphorylation.",
      positiveMarks: 4,
      negativeMarks: 1,
      createdBy: apexAdmin._id,
    },
    {
      organizationId: apexOrg._id,
      bankId: apexBank._id,
      subjectId: apexPhys._id,
      subjectName: "Physics",
      classId: apexC11._id,
      className: "Class 11",
      chapter: "Kinematics",
      difficulty: "Medium",
      type: "SINGLE_MCQ",
      prompt:
        "A body moves with velocity $v(t) = 4t + 2\\text{ m/s}$. Find acceleration at $t=3\\text{ s}$.",
      options: [
        { key: "A", text: "$4\\text{ m/s}^2$" },
        { key: "B", text: "$14\\text{ m/s}^2$" },
        { key: "C", text: "$2\\text{ m/s}^2$" },
        { key: "D", text: "$6\\text{ m/s}^2$" },
      ],
      correctOptions: ["A"],
      explanation: "$a = dv/dt = 4\\text{ m/s}^2$.",
      positiveMarks: 4,
      negativeMarks: 1,
      createdBy: apexAdmin._id,
    },
    {
      organizationId: apexOrg._id,
      bankId: apexBank._id,
      subjectId: apexChem._id,
      subjectName: "Chemistry",
      classId: apexC11._id,
      className: "Class 11",
      chapter: "Ionic Equilibrium",
      difficulty: "Easy",
      type: "SINGLE_MCQ",
      prompt: "What is the $\\text{pH}$ of $0.005\\text{ M } \\ce{H2SO4}$?",
      options: [
        { key: "A", text: "$2.0$" },
        { key: "B", text: "$3.0$" },
        { key: "C", text: "$1.0$" },
        { key: "D", text: "$2.5$" },
      ],
      correctOptions: ["A"],
      explanation: "$[\\ce{H+}] = 10^{-2}\\text{ M} \\implies \\text{pH} = 2$.",
      positiveMarks: 4,
      negativeMarks: 1,
      createdBy: apexAdmin._id,
    },
  ]);

  const now = new Date();
  const apexExam = await Examination.create({
    organizationId: apexOrg._id,
    title: "Apex NEET Foundation Mock #1",
    description: "Strict-mode CBT assessment across Physics, Chemistry, and Biology.",
    examCategory: "Foundation Mock",
    templateType: "NEET",
    classIds: [apexC11._id, apexC12._id, apexDropper._id],
    batchIds: [],
    subjectIds: [apexBio._id, apexPhys._id, apexChem._id],
    sections: [
      {
        name: "Physics",
        subjectId: apexPhys._id,
        subjectName: "Physics",
        questionIds: [apexQs[1]._id],
        defaultPositiveMarks: 4,
        defaultNegativeMarks: 1,
        defaultUnansweredMarks: 0,
        questionOverrides: [],
      },
      {
        name: "Chemistry",
        subjectId: apexChem._id,
        subjectName: "Chemistry",
        questionIds: [apexQs[2]._id],
        defaultPositiveMarks: 4,
        defaultNegativeMarks: 1,
        defaultUnansweredMarks: 0,
        questionOverrides: [],
      },
      {
        name: "Biology",
        subjectId: apexBio._id,
        subjectName: "Biology",
        questionIds: [apexQs[0]._id],
        defaultPositiveMarks: 4,
        defaultNegativeMarks: 1,
        defaultUnansweredMarks: 0,
        questionOverrides: [],
      },
    ],
    totalQuestions: 3,
    totalMarks: 12,
    startTime: new Date(now.getTime() - 30 * 60_000),
    endTime: new Date(now.getTime() + 4 * 60 * 60_000),
    durationMinutes: 45,
    lateEntryAllowed: true,
    lateEntryMinutes: 240,
    maxAttempts: 3,
    violationPolicy: "SUBMIT_AFTER_1",
    resultsPublished: true,
    status: "LIVE",
    createdBy: apexAdmin._id,
  });

  await ExaminationAssignment.create({
    organizationId: apexOrg._id,
    examinationId: apexExam._id,
    classIds: [apexC11._id, apexC12._id, apexDropper._id],
    batchIds: [],
    assignAllOrgStudents: true,
  });

  // Sample completed attempt for apex_s1
  const att = await ExaminationAttempt.create({
    organizationId: apexOrg._id,
    examinationId: apexExam._id,
    studentUserId: apexStudents[0].user._id,
    studentId: apexStudents[0].student._id,
    attemptNumber: 1,
    status: "IN_PROGRESS",
    startedAt: new Date(now.getTime() - 15 * 60_000),
    serverDeadlineAt: new Date(now.getTime() + 30 * 60_000),
    browserSessionId: "seed-apex-s1",
    questionOrder: [
      { sectionName: "Physics", subjectId: apexPhys._id, subjectName: "Physics", questionId: apexQs[1]._id, orderIndex: 0 },
      { sectionName: "Chemistry", subjectId: apexChem._id, subjectName: "Chemistry", questionId: apexQs[2]._id, orderIndex: 1 },
      { sectionName: "Biology", subjectId: apexBio._id, subjectName: "Biology", questionId: apexQs[0]._id, orderIndex: 2 },
    ],
  });
  await StudentResponse.insertMany([
    { organizationId: apexOrg._id, attemptId: att._id, examinationId: apexExam._id, studentUserId: apexStudents[0].user._id, questionId: apexQs[1]._id, selectedOptions: ["A"], status: "ANSWERED" },
    { organizationId: apexOrg._id, attemptId: att._id, examinationId: apexExam._id, studentUserId: apexStudents[0].user._id, questionId: apexQs[2]._id, selectedOptions: ["A"], status: "ANSWERED" },
    { organizationId: apexOrg._id, attemptId: att._id, examinationId: apexExam._id, studentUserId: apexStudents[0].user._id, questionId: apexQs[0]._id, selectedOptions: ["B"], status: "ANSWERED" },
  ]);
  await finalizeAndEvaluateAttempt({
    attemptId: String(att._id),
    finalStatus: "SUBMITTED",
    submissionReason: "Seeded sample submission",
  });

  // ORG 2: Independent Private Tutor (Prof. Verma Physics Classroom)
  const vermaName = "Prof. Verma Physics Classroom";
  const vermaOrgCode = buildOrgCode("PRIVATE_TUTOR", vermaName, "0001");
  const vermaAdminCode = "ADM-PT-VERMAPHY-0001";
  const vermaAdminUsername = buildOrgAdminUsername(vermaName, "0001");

  const vermaOrg = await Organization.create({
    orgCode: vermaOrgCode,
    adminCode: vermaAdminCode,
    type: "PRIVATE_TUTOR",
    name: vermaName,
    ownerName: "Prof. Arvind Verma",
    email: "verma@physicstuition.in",
    phone: "+91-9820000202",
    teachingExperience: "14 Years Senior Physics Mentor",
    classesTaught: ["Class 12"],
    subjectsTaught: ["Physics"],
    currentStudentCount: 1,
    maxStudentCapacity: 60,
    status: "ACTIVE",
    paymentStatus: "PAID",
    subscriptionPlan: "MONTHLY_1000",
    subscriptionAmountInr: 1000,
    subscriptionStatus: "ACTIVE",
    subscriptionStartDate: subStart,
    subscriptionExpiryDate: subExpiry,
    planPlaceholder: "Monthly SaaS Plan (₹1,000/month)",
    paymentReference: "UTR-VERMA-2026-09",
    approvedAt: subStart,
    approvedBy: ownerUser._id,
    createdBy: ownerUser._id,
  });

  const vermaAdmin = await User.create({
    username: vermaAdminUsername,
    permanentId: vermaAdminCode,
    email: "verma@physicstuition.in",
    passwordHash: await bcrypt.hash("Verma@2026!", 12),
    role: "ORG_ADMIN",
    organizationId: vermaOrg._id,
    fullName: "Prof. Arvind Verma",
    isActive: true,
    mustChangePassword: false,
  });
  vermaOrg.adminUserId = vermaAdmin._id;
  await vermaOrg.save();

  await Promise.all([
    OrganizationSetting.create({
      organizationId: vermaOrg._id,
      onboardingCompleted: true,
      defaultStrictTabPolicy: true,
      defaultViolationPolicy: "SUBMIT_AFTER_1",
    }),
    PaymentRecord.create({
      organizationId: vermaOrg._id,
      planName: "Private Tutor 60-Student Slot",
      assignedCapacity: 60,
      status: "PAID",
      paymentReference: "UTR-VERMA-2026-09",
      recordedBy: ownerUser._id,
    }),
  ]);

  const vermaPhys = await Subject.create({
    organizationId: vermaOrg._id,
    name: "Physics",
    code: "PHY",
  });
  const vermaC12 = await ClassModel.create({
    organizationId: vermaOrg._id,
    name: "Class 12",
    order: 1,
  });
  const vermaBatch = await Batch.create({
    organizationId: vermaOrg._id,
    classId: vermaC12._id,
    name: "Class 12 Evening Physics",
    code: "PHY12E",
  });

  const vermaStudUsername = buildStudentUsername({
    instituteName: vermaName,
    className: vermaC12.name,
    batchCodeOrName: vermaBatch.code,
    suffix: "001",
  });
  const vermaStudRoll = buildStudentRollId({
    instituteName: vermaName,
    className: vermaC12.name,
    batchCodeOrName: vermaBatch.code,
    suffix: "001",
  });

  const vermaStudUser = await User.create({
    username: vermaStudUsername,
    passwordHash: studPass,
    role: "STUDENT",
    organizationId: vermaOrg._id,
    fullName: "Riya Sen",
    isActive: true,
  });
  await Student.create({
    organizationId: vermaOrg._id,
    userId: vermaStudUser._id,
    fullName: "Riya Sen",
    rollNumber: vermaStudRoll,
    classId: vermaC12._id,
    batchIds: [vermaBatch._id],
    subjectIds: [vermaPhys._id],
    isActive: true,
  });

  const vermaQ = await Question.create({
    organizationId: vermaOrg._id,
    subjectId: vermaPhys._id,
    subjectName: "Physics",
    classId: vermaC12._id,
    className: "Class 12",
    chapter: "Electrostatics",
    difficulty: "Medium",
    type: "NUMERICAL",
    prompt:
      "A capacitor of $5\\,\\mu\\text{F}$ is charged to $10\\text{ V}$. Find stored energy in $\\mu\\text{J}$.",
    numericalAnswer: { value: 250, tolerance: 0.1 },
    explanation: "$U = \\frac{1}{2}CV^2 = 0.5 \\times 5 \\times 100 = 250\\,\\mu\\text{J}$.",
    positiveMarks: 4,
    negativeMarks: 0,
    createdBy: vermaAdmin._id,
  });

  const vermaExam = await Examination.create({
    organizationId: vermaOrg._id,
    title: "Electrostatics Numerical Quiz",
    description: "Physics-only assessment by Prof. Verma",
    examCategory: "Chapter Quiz",
    templateType: "CUSTOM",
    classIds: [vermaC12._id],
    batchIds: [vermaBatch._id],
    subjectIds: [vermaPhys._id],
    sections: [
      {
        name: "Physics",
        subjectId: vermaPhys._id,
        subjectName: "Physics",
        questionIds: [vermaQ._id],
        defaultPositiveMarks: 4,
        defaultNegativeMarks: 0,
        defaultUnansweredMarks: 0,
        questionOverrides: [],
      },
    ],
    totalQuestions: 1,
    totalMarks: 4,
    startTime: new Date(now.getTime() - 15 * 60_000),
    endTime: new Date(now.getTime() + 4 * 60 * 60_000),
    durationMinutes: 20,
    maxAttempts: 2,
    violationPolicy: "SUBMIT_AFTER_1",
    resultsPublished: true,
    status: "LIVE",
    createdBy: vermaAdmin._id,
  });

  await ExaminationAssignment.create({
    organizationId: vermaOrg._id,
    examinationId: vermaExam._id,
    classIds: [vermaC12._id],
    batchIds: [vermaBatch._id],
    assignAllOrgStudents: false,
  });

  console.log("[Seed] Multi-Tenant SaaS Seed Complete!");
  console.log(`  Platform Owner (Hasib Mallick) -> ${ownerEmail} (or ${ownerUsername}) / ${ownerPassword}`);
  console.log(`  Coaching Centre (${apexOrgCode}) Admin -> ${apexAdminUsername} / Apex@2026!`);
  console.log(
    `  Apex Students -> ${apexStudents.map((s) => `${s.user.username} [${s.student.rollNumber}]`).join(", ")} / Student@2026`
  );
  console.log(`  Private Tutor (${vermaOrgCode}) Admin -> ${vermaAdminUsername} / Verma@2026!`);
  console.log(`  Verma Student -> ${vermaStudUsername} [${vermaStudRoll}] / Student@2026`);

  await mongoose.disconnect();
}

seed().catch((err) => {
  console.error("[Seed] Error:", err);
  process.exit(1);
});
