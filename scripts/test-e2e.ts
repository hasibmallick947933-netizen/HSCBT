/**
 * Automated Multi-Tenant SaaS End-to-End Verification Script (Section 19)
 * Tests all 20 workflow steps + Private Tutor workflow + strict tenant isolation.
 */

const BASE_URL = process.env.TEST_BASE_URL || "http://127.0.0.1:3100";

class CookieJar {
  private cookies = new Map<string, string>();

  updateFromHeaders(headers: Headers) {
    const setCookies = headers.getSetCookie ? headers.getSetCookie() : [];
    for (const raw of setCookies) {
      const first = raw.split(";")[0];
      const eq = first.indexOf("=");
      if (eq > 0) {
        const name = first.slice(0, eq).trim();
        const val = first.slice(eq + 1).trim();
        if (!val) this.cookies.delete(name);
        else this.cookies.set(name, val);
      }
    }
  }

  headerValue(): string {
    return Array.from(this.cookies.entries())
      .map(([k, v]) => `${k}=${v}`)
      .join("; ");
  }
}

async function apiFetch(
  jar: CookieJar,
  path: string,
  options: RequestInit = {}
): Promise<{ status: number; json: any; text: string }> {
  const headers = new Headers(options.headers);
  const c = jar.headerValue();
  if (c) headers.set("Cookie", c);
  if (options.body && typeof options.body === "string" && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  const res = await fetch(`${BASE_URL}${path}`, {
    ...options,
    headers,
    redirect: "manual",
  });
  jar.updateFromHeaders(res.headers);
  const text = await res.text();
  let json: any = null;
  try {
    json = JSON.parse(text);
  } catch {
    json = null;
  }
  return { status: res.status, json, text };
}

function assert(cond: unknown, msg: string) {
  if (!cond) throw new Error(`ASSERTION FAILED: ${msg}`);
}

async function runE2E() {
  const ownerJar = new CookieJar();
  const neetAdminJar = new CookieJar();
  const tutorAdminJar = new CookieJar();
  const neetStudentJar = new CookieJar();
  const tutorStudentJar = new CookieJar();

  const suffix = String(Date.now()).slice(-6);

  console.log("0. Health & unauthenticated baseline...");
  const h = await apiFetch(ownerJar, "/api/health");
  assert(h.status === 200 && h.json?.database === "connected", "Health check failed");
  const unauth = await apiFetch(ownerJar, "/api/owner/overview");
  assert(unauth.status === 401, "Unauthenticated /api/owner/overview must return 401");

  // 1. Platform owner logs in (supports email or username)
  console.log("1. Platform owner logs in...");
  const ownerLogin = await apiFetch(ownerJar, "/api/auth/login", {
    method: "POST",
    body: JSON.stringify({
      username: process.env.SEED_OWNER_EMAIL || "hasibmallick947933@gmail.com",
      password: process.env.SEED_OWNER_PASSWORD || "Hasib@2504",
    }),
  });
  assert(
    ownerLogin.status === 200 &&
      ownerLogin.json?.user?.role === "PLATFORM_OWNER" &&
      ownerLogin.json?.user?.fullName === "Hasib Mallick",
    `Owner login failed: ${ownerLogin.text}`
  );

  // 2. Platform owner creates a NEET coaching centre (auto-generating institute-named admin ID & orgCode)
  console.log("2. Platform owner creates NEET coaching centre...");
  const createNeetOrg = await apiFetch(ownerJar, "/api/owner/organizations", {
    method: "POST",
    body: JSON.stringify({
      type: "COACHING_CENTRE",
      name: `E2E NEET Coaching ${suffix}`,
      ownerName: "Dr. Meenakshi Rao",
      email: `neet_${suffix}@example.com`,
      phone: "9811111111",
      address: "Delhi NCR",
      initialPassword: "OrgPass@2026",
      maxStudentCapacity: 2, // Also test student capacity enforcement!
      status: "ACTIVE",
      paymentStatus: "PAID",
    }),
  });
  assert(createNeetOrg.status === 201, `Create NEET org failed: ${createNeetOrg.text}`);
  const neetOrgId = createNeetOrg.json.organization._id;
  const neetOrgCode: string = createNeetOrg.json.organization.orgCode;
  const neetAdminUsername: string = createNeetOrg.json.adminUsername;
  const neetAdminCode: string = createNeetOrg.json.adminId;
  assert(
    /^CC-E2ENEET[A-Z0-9]*-[A-Z0-9]{4,}$/.test(neetOrgCode) &&
      /^ADM-CC-E2ENEET[A-Z0-9]*-[A-Z0-9]{4,}$/.test(neetAdminCode),
    `Expected permanent institute-named orgCode & adminId, got ${neetOrgCode} / ${neetAdminCode}`
  );

  // 3. Platform owner creates a private Physics tutor (auto-generating tutor-named admin ID & orgCode)
  console.log("3. Platform owner creates Private Physics Tutor...");
  const createTutorOrg = await apiFetch(ownerJar, "/api/owner/organizations", {
    method: "POST",
    body: JSON.stringify({
      type: "PRIVATE_TUTOR",
      name: `Prof. Sen Physics ${suffix}`,
      ownerName: "Prof. Subhash Sen",
      email: `sen_${suffix}@example.com`,
      phone: "9822222222",
      teachingExperience: "10 Years",
      initialPassword: "TutorPass@2026",
      maxStudentCapacity: 25,
      status: "ACTIVE",
      paymentStatus: "PAID",
    }),
  });
  assert(createTutorOrg.status === 201, `Create tutor org failed: ${createTutorOrg.text}`);
  const tutorAdminUsername: string = createTutorOrg.json.adminUsername;
  const tutorAdminCode: string = createTutorOrg.json.adminId;
  assert(
    /^PT-SENPHYSICS[A-Z0-9]*-[A-Z0-9]{4,}$/.test(createTutorOrg.json.organization.orgCode) &&
      /^ADM-PT-SENPHYSI[A-Z0-9]*-[A-Z0-9]{4,}$/.test(tutorAdminCode),
    `Expected permanent tutor-named IDs, got ${createTutorOrg.json.organization.orgCode} / ${tutorAdminCode}`
  );

  // 4. NEET coaching centre admin logs in
  console.log("4. NEET coaching centre admin logs in...");
  const neetLogin = await apiFetch(neetAdminJar, "/api/auth/login", {
    method: "POST",
    body: JSON.stringify({ username: neetAdminUsername, password: "OrgPass@2026" }),
  });
  assert(
    neetLogin.status === 200 && neetLogin.json?.user?.role === "ORG_ADMIN",
    "NEET admin login failed"
  );

  // Verify Org Admin cannot hit Platform Owner endpoints
  const orgOnOwner = await apiFetch(neetAdminJar, "/api/owner/organizations");
  assert(orgOnOwner.status === 403, "Org Admin must get 403 on /api/owner/*");

  // 5. Admin adds Physics, Chemistry and Biology
  console.log("5. NEET Admin adds Physics, Chemistry, and Biology...");
  const subIds: Record<string, string> = {};
  for (const name of ["Physics", "Chemistry", "Biology"]) {
    const res = await apiFetch(neetAdminJar, "/api/org/subjects", {
      method: "POST",
      body: JSON.stringify({ name }),
    });
    assert(res.status === 201, `Add subject ${name} failed: ${res.text}`);
    subIds[name] = res.json.subject._id;
  }

  // 6. Admin adds Class 11, Class 12 and Dropper
  console.log("6. NEET Admin adds Class 11, Class 12, and Dropper...");
  const clsIds: Record<string, string> = {};
  for (const name of ["Class 11", "Class 12", "Dropper"]) {
    const res = await apiFetch(neetAdminJar, "/api/org/classes", {
      method: "POST",
      body: JSON.stringify({ name }),
    });
    assert(res.status === 201, `Add class ${name} failed: ${res.text}`);
    clsIds[name] = res.json.classItem._id;
  }

  // 7. Admin creates batches
  console.log("7. NEET Admin creates batches...");
  const b11Res = await apiFetch(neetAdminJar, "/api/org/batches", {
    method: "POST",
    body: JSON.stringify({
      classId: clsIds["Class 11"],
      name: "Class 11 Morning Batch",
      code: `C11M_${suffix}`,
    }),
  });
  assert(b11Res.status === 201, `Create batch failed: ${b11Res.text}`);
  const batch11Id = b11Res.json.batch._id;

  // 8. Admin creates students (server-only permanent Student ID + capacity check!)
  console.log("8. NEET Admin creates students & verifies capacity limit...");
  const s1 = await apiFetch(neetAdminJar, "/api/org/students", {
    method: "POST",
    body: JSON.stringify({
      fullName: "E2E Biology Student 1",
      password: "StudPass@123",
      classId: clsIds["Class 11"],
      batchIds: [batch11Id],
      subjectIds: [subIds["Biology"]],
    }),
  });
  assert(s1.status === 201, `Create student 1 failed: ${s1.text}`);
  const s1Id = s1.json.student._id;
  const studUser1: string = s1.json.studentId;
  const s1Roll: string = s1.json.student.rollNumber;
  assert(
    s1Roll.startsWith("STD-") && s1Roll === studUser1,
    `Expected permanent STD-<ORG> student ID, got ${s1Roll}`
  );

  // Verify permanent Student ID cannot be modified
  const blockRollEdit = await apiFetch(neetAdminJar, `/api/org/students/${s1Id}`, {
    method: "PATCH",
    body: JSON.stringify({ rollNumber: "CUSTOM-EDIT-999" }),
  });
  assert(
    blockRollEdit.status === 400,
    `Expected 400 when attempting to modify permanent Student ID, got ${blockRollEdit.status}`
  );

  const s2 = await apiFetch(neetAdminJar, "/api/org/students", {
    method: "POST",
    body: JSON.stringify({
      fullName: "E2E Biology Student 2",
      password: "StudPass@123",
      classId: clsIds["Class 11"],
      batchIds: [batch11Id],
      subjectIds: [subIds["Biology"]],
    }),
  });
  assert(s2.status === 201, "Create student 2 failed");

  // 3rd student must fail because maxStudentCapacity=2
  const s3Blocked = await apiFetch(neetAdminJar, "/api/org/students", {
    method: "POST",
    body: JSON.stringify({
      fullName: "Over Capacity Student",
      password: "StudPass@123",
      classId: clsIds["Class 11"],
    }),
  });
  assert(s3Blocked.status === 403, `Expected 403 when over student capacity, got ${s3Blocked.status}`);

  // 9-10. Admin creates Biology questions, creates a Biology examination (strict mode default, maxAttempts=2), and schedules it
  console.log("9-10. NEET Admin creates Biology questions and schedules Biology examination...");
  const qBio = await apiFetch(neetAdminJar, "/api/org/questions", {
    method: "POST",
    body: JSON.stringify({
      questions: [
        {
          subjectId: subIds["Biology"],
          classId: clsIds["Class 11"],
          chapter: "Cell Division",
          difficulty: "Easy",
          type: "SINGLE_MCQ",
          prompt: "Mitosis produces how many daughter cells?",
          options: [
            { key: "A", text: "2" },
            { key: "B", text: "4" },
            { key: "C", text: "8" },
            { key: "D", text: "1" },
          ],
          correctOptions: ["A"],
          positiveMarks: 4,
          negativeMarks: 1,
        },
        {
          subjectId: subIds["Biology"],
          classId: clsIds["Class 11"],
          chapter: "Biomolecules",
          difficulty: "Medium",
          type: "SINGLE_MCQ",
          prompt: "Which bond links amino acids in a protein?",
          options: [
            { key: "A", text: "Peptide bond" },
            { key: "B", text: "Glycosidic bond" },
            { key: "C", text: "Phosphodiester bond" },
            { key: "D", text: "Ionic bond" },
          ],
          correctOptions: ["A"],
          positiveMarks: 4,
          negativeMarks: 1,
        },
      ],
    }),
  });
  assert(qBio.status === 201 && qBio.json.count === 2, "Biology questions creation failed");
  const [bq1, bq2] = qBio.json.questions;

  const now = Date.now();
  const bioExamRes = await apiFetch(neetAdminJar, "/api/org/examinations", {
    method: "POST",
    body: JSON.stringify({
      title: `Biology Strict Exam ${suffix}`,
      examCategory: "Subject Test",
      templateType: "NEET",
      classIds: [clsIds["Class 11"]],
      batchIds: [batch11Id],
      assignAllOrgStudents: false,
      sections: [
        {
          name: "Biology",
          subjectId: subIds["Biology"],
          questionIds: [bq1._id, bq2._id],
          defaultPositiveMarks: 4,
          defaultNegativeMarks: 1,
          defaultUnansweredMarks: 0,
        },
      ],
      startTime: new Date(now - 5 * 60_000).toISOString(),
      endTime: new Date(now + 60 * 60_000).toISOString(),
      durationMinutes: 30,
      maxAttempts: 2,
      violationPolicy: "SUBMIT_AFTER_1", // Strict mode default!
      resultsPublished: true,
      publishNow: true,
    }),
  });
  assert(bioExamRes.status === 201, `Create Biology exam failed: ${bioExamRes.text}`);
  const bioExamId = bioExamRes.json.examination._id;

  // 11. Student logs in
  console.log("11. NEET Student logs in...");
  const sLogin = await apiFetch(neetStudentJar, "/api/auth/login", {
    method: "POST",
    body: JSON.stringify({ username: studUser1, password: "StudPass@123" }),
  });
  assert(sLogin.status === 200 && sLogin.json.user.role === "STUDENT", "Student login failed");

  // 12-13. Student starts examination & answers Q1 (+4)
  console.log("12-13. Student starts Biology exam & answers Q1...");
  const start1 = await apiFetch(neetStudentJar, `/api/student/examinations/${bioExamId}/start`, {
    method: "POST",
  });
  assert(start1.status === 200, `Start exam failed: ${start1.text}`);
  const att1Id = start1.json.attempt._id;
  const sess1 = start1.json.attempt.browserSessionId;
  for (const q of start1.json.questions) {
    assert(q.correctOptions === undefined && q.numericalAnswer === undefined, "Answer key leaked!");
  }

  const save1 = await apiFetch(neetStudentJar, `/api/student/attempts/${att1Id}/response`, {
    method: "POST",
    body: JSON.stringify({
      questionId: bq1._id,
      selectedOptions: ["A"],
      numericalValue: null,
      status: "ANSWERED",
      timeSpentSeconds: 10,
    }),
  });
  assert(save1.status === 200, "Autosave Q1 failed");

  // 14-15. Student switches browser tab -> strict mode auto-submits on 1st strike!
  console.log("14-15. Student switches tab -> strict mode auto-submits on 1st violation...");
  const tabEvent = await apiFetch(neetStudentJar, `/api/student/attempts/${att1Id}/event`, {
    method: "POST",
    body: JSON.stringify({
      eventType: "TAB_SWITCH",
      browserSessionId: sess1,
      details: "Switched tab in E2E strict mode test",
    }),
  });
  assert(
    tabEvent.status === 200 && tabEvent.json.terminated === true && tabEvent.json.violationCount === 1,
    `Expected strict 1st-strike auto-submit, got ${tabEvent.text}`
  );

  // 16-17. Admin sees notification & violation history
  console.log("16-17. Org Admin checks notifications & violation history...");
  const monRes = await apiFetch(neetAdminJar, `/api/org/monitoring?examId=${bioExamId}`);
  assert(monRes.status === 200 && monRes.json.notifications.length >= 1, "Notification missing");
  assert(monRes.json.rows[0].attemptStatus === "TERMINATED_VIOLATION", "Attempt status mismatch");

  const vioHist = await apiFetch(neetAdminJar, "/api/org/monitoring", {
    method: "POST",
    body: JSON.stringify({ attemptId: att1Id }),
  });
  assert(vioHist.status === 200 && vioHist.json.violations.length === 1, "Violation history missing");

  // 18-20. Student takes 2nd attempt (maxAttempts=2), submits cleanly, admin views results!
  console.log("18-20. Student takes 2nd attempt (retest), answers both, submits, admin views results...");
  const start2 = await apiFetch(neetStudentJar, `/api/student/examinations/${bioExamId}/start`, {
    method: "POST",
  });
  assert(start2.status === 200 && start2.json.attempt.attemptNumber === 2, "2nd attempt failed to start");
  const att2Id = start2.json.attempt._id;

  await apiFetch(neetStudentJar, `/api/student/attempts/${att2Id}/response`, {
    method: "POST",
    body: JSON.stringify({
      questionId: bq1._id,
      selectedOptions: ["A"],
      numericalValue: null,
      status: "ANSWERED",
      timeSpentSeconds: 8,
    }),
  });
  await apiFetch(neetStudentJar, `/api/student/attempts/${att2Id}/response`, {
    method: "POST",
    body: JSON.stringify({
      questionId: bq2._id,
      selectedOptions: ["A"],
      numericalValue: null,
      status: "ANSWERED",
      timeSpentSeconds: 9,
    }),
  });

  const sub2 = await apiFetch(neetStudentJar, `/api/student/attempts/${att2Id}/submit`, {
    method: "POST",
  });
  assert(sub2.status === 200 && sub2.json.summary?.totalScore === 8, `Expected 8/8, got ${sub2.text}`);

  const orgResults = await apiFetch(neetAdminJar, `/api/org/results?examId=${bioExamId}`);
  assert(orgResults.status === 200 && orgResults.json.results.length === 2,
    "Both attempt #1 (violation auto-submit, score 4) and attempt #2 (score 8) must remain preserved!");

  // PRIVATE PHYSICS TUTOR INDEPENDENT WORKFLOW + STRICT TENANT ISOLATION CHECKS
  console.log("21. Private Physics Tutor independent workflow + cross-tenant isolation verification...");
  const tutorLogin = await apiFetch(tutorAdminJar, "/api/auth/login", {
    method: "POST",
    body: JSON.stringify({ username: tutorAdminUsername, password: "TutorPass@2026" }),
  });
  assert(tutorLogin.status === 200, "Private tutor login failed");

  // Private tutor creates Physics-only structure + student + exam
  const tSub = await apiFetch(tutorAdminJar, "/api/org/subjects", {
    method: "POST",
    body: JSON.stringify({ name: "Physics" }),
  });
  assert(tSub.status === 201, "Tutor add Physics failed");
  const tCls = await apiFetch(tutorAdminJar, "/api/org/classes", {
    method: "POST",
    body: JSON.stringify({ name: "Class 12" }),
  });
  assert(tCls.status === 201, "Tutor add Class 12 failed");

  const tStud = await apiFetch(tutorAdminJar, "/api/org/students", {
    method: "POST",
    body: JSON.stringify({
      fullName: "Tutor Physics Student",
      password: "StudPass@123",
      classId: tCls.json.classItem._id,
      subjectIds: [tSub.json.subject._id],
    }),
  });
  assert(tStud.status === 201, "Tutor create student failed");
  const tStudUser: string = tStud.json.studentId;

  const tQ = await apiFetch(tutorAdminJar, "/api/org/questions", {
    method: "POST",
    body: JSON.stringify({
      subjectId: tSub.json.subject._id,
      classId: tCls.json.classItem._id,
      chapter: "Optics",
      difficulty: "Easy",
      type: "NUMERICAL",
      prompt: "Refractive index if speed is $2\\times 10^8$ m/s?",
      numericalAnswer: { value: 1.5, tolerance: 0.01 },
      positiveMarks: 4,
      negativeMarks: 0,
    }),
  });
  assert(tQ.status === 201, "Tutor create Physics numerical failed");

  const tExam = await apiFetch(tutorAdminJar, "/api/org/examinations", {
    method: "POST",
    body: JSON.stringify({
      title: `Tutor Optics Test ${suffix}`,
      templateType: "CUSTOM",
      classIds: [tCls.json.classItem._id],
      assignAllOrgStudents: true,
      sections: [
        {
          name: "Physics",
          subjectId: tSub.json.subject._id,
          questionIds: [tQ.json.question._id],
          defaultPositiveMarks: 4,
          defaultNegativeMarks: 0,
          defaultUnansweredMarks: 0,
        },
      ],
      startTime: new Date(now - 5 * 60_000).toISOString(),
      endTime: new Date(now + 60 * 60_000).toISOString(),
      durationMinutes: 15,
      maxAttempts: 1,
      violationPolicy: "SUBMIT_AFTER_1",
      resultsPublished: true,
      publishNow: true,
    }),
  });
  assert(tExam.status === 201, "Tutor create exam failed");

  // TENANT ISOLATION ASSERTIONS:
  // Private tutor CANNOT see NEET Coaching Centre's students, questions, exams, monitoring, or results!
  const tutorListStudents = await apiFetch(tutorAdminJar, "/api/org/students");
  assert(
    tutorListStudents.json.students.length === 1 &&
      tutorListStudents.json.students[0].rollNumber === tStudUser,
    "Tenant leak in /api/org/students!"
  );

  const tutorInspectNeetStudent = await apiFetch(tutorAdminJar, `/api/org/students/${s1Id}`);
  assert(tutorInspectNeetStudent.status === 404, "Tutor accessed NEET org student!");

  const tutorInspectNeetExam = await apiFetch(tutorAdminJar, `/api/org/examinations/${bioExamId}`);
  assert(tutorInspectNeetExam.status === 404, "Tutor accessed NEET org exam!");

  const tutorListQuestions = await apiFetch(tutorAdminJar, "/api/org/questions");
  assert(
    tutorListQuestions.json.questions.length === 1,
    "Tenant leak in /api/org/questions!"
  );

  const tutorResults = await apiFetch(tutorAdminJar, `/api/org/results?examId=${bioExamId}`);
  assert(
    tutorResults.json.results.length === 0,
    "Tenant leak in /api/org/results!"
  );

  // Tutor student logs in & CANNOT start NEET Coaching Centre's exam
  await apiFetch(tutorStudentJar, "/api/auth/login", {
    method: "POST",
    body: JSON.stringify({ username: tStudUser, password: "StudPass@123" }),
  });
  const crossStart = await apiFetch(
    tutorStudentJar,
    `/api/student/examinations/${bioExamId}/start`,
    { method: "POST" }
  );
  assert(crossStart.status === 404, "Cross-tenant student started another org's exam!");

  // Platform Owner CAN see both organizations and platform-wide exam counts
  const ownerInspectNeet = await apiFetch(ownerJar, `/api/owner/organizations/${neetOrgId}`);
  assert(
    ownerInspectNeet.status === 200 && ownerInspectNeet.json.organization.studentCount === 2,
    "Platform owner org inspection mismatch"
  );

  // 22. FULL SELF-REGISTRATION -> ₹1,000 SUBSCRIPTION -> OWNER APPROVAL -> PORTAL LOGIN -> PASSWORD CHANGE -> SUBSCRIPTION EXPIRY & RENEWAL
  console.log("22. Registration -> ₹1,000 Payment -> Owner Approval -> Portal Login -> Expiry/Renewal...");
  const pubJar = new CookieJar();
  const regRes = await apiFetch(pubJar, "/api/public/register", {
    method: "POST",
    body: JSON.stringify({
      type: "COACHING_CENTRE",
      name: `SelfReg Institute ${suffix}`,
      ownerName: "Dr. Kavita Iyer",
      email: `selfreg_${suffix}@example.com`,
      phone: `9899${suffix}`,
      address: "Pune, Maharashtra",
      classesTaught: ["Class 8", "Olympiad"],
      subjectsTaught: ["Physics", "Robotics"],
      currentStudentCount: 15,
      maxStudentCapacity: 50,
    }),
  });
  assert(
    regRes.status === 201 && regRes.json.organization.subscriptionAmountInr === 1000,
    `Public registration failed: ${regRes.text}`
  );
  const regOrgId = regRes.json.organization._id;
  const regOrder = regRes.json.checkoutOrder;

  // Duplicate email/phone check (while pending payment resumes, after paid rejects 409)
  const payRes = await apiFetch(pubJar, "/api/public/subscription/pay", {
    method: "POST",
    body: JSON.stringify({
      organizationId: regOrgId,
      orderId: regOrder.orderId,
      paymentId: `TXN-E2E-${suffix}`,
      checkoutSignature: regOrder.checkoutSignature,
    }),
  });
  assert(
    payRes.status === 200 &&
      payRes.json.organization.paymentStatus === "PAID" &&
      payRes.json.organization.subscriptionStatus === "PENDING_APPROVAL",
    `₹1,000 subscription payment failed: ${payRes.text}`
  );

  const dupReg = await apiFetch(pubJar, "/api/public/register", {
    method: "POST",
    body: JSON.stringify({
      type: "COACHING_CENTRE",
      name: `Duplicate Inst ${suffix}`,
      ownerName: "Duplicate",
      email: `selfreg_${suffix}@example.com`,
      phone: `9899${suffix}`,
      address: "Pune",
      classesTaught: ["Class 8"],
      subjectsTaught: ["Physics"],
      currentStudentCount: 1,
      maxStudentCapacity: 10,
    }),
  });
  assert(dupReg.status === 409, `Expected 409 for duplicate email/phone, got ${dupReg.status}`);

  // Platform Owner approves registration & receives permanent Admin ID + temp password
  const approveRes = await apiFetch(ownerJar, `/api/owner/organizations/${regOrgId}`, {
    method: "PATCH",
    body: JSON.stringify({ action: "APPROVE_REGISTRATION" }),
  });
  assert(
    approveRes.status === 200 &&
      approveRes.json.generatedCredentials?.adminId?.startsWith("ADM-CC-") &&
      approveRes.json.generatedCredentials?.temporaryPassword,
    `Owner approval failed: ${approveRes.text}`
  );
  const { adminId: regAdminId, temporaryPassword: regTempPw } =
    approveRes.json.generatedCredentials;

  // Wrong portal must be rejected (Private Tutor or Student login for a Coaching Centre admin)
  const regAdminJar = new CookieJar();
  const wrongPortal = await apiFetch(regAdminJar, "/api/auth/login", {
    method: "POST",
    body: JSON.stringify({
      username: regAdminId,
      password: regTempPw,
      portal: "PRIVATE_TUTOR",
    }),
  });
  assert(wrongPortal.status === 403, `Expected 403 on wrong portal, got ${wrongPortal.status}`);

  // Correct Coaching Centre portal login succeeds with mustChangePassword=true
  const regLogin = await apiFetch(regAdminJar, "/api/auth/login", {
    method: "POST",
    body: JSON.stringify({
      username: regAdminId,
      password: regTempPw,
      portal: "COACHING_CENTRE",
    }),
  });
  assert(
    regLogin.status === 200 && regLogin.json.user.mustChangePassword === true,
    `Coaching Centre Admin ID login failed: ${regLogin.text}`
  );

  // Admin changes temporary password
  const adminPwChange = await apiFetch(regAdminJar, "/api/auth/change-password", {
    method: "POST",
    body: JSON.stringify({
      currentPassword: regTempPw,
      newPassword: "NewAdmin@2026!",
    }),
  });
  assert(adminPwChange.status === 200, "Admin password change failed");

  // Auto-provisioned classes & subjects from registration should already exist!
  const [regSubs, regCls] = await Promise.all([
    apiFetch(regAdminJar, "/api/org/subjects"),
    apiFetch(regAdminJar, "/api/org/classes"),
  ]);
  assert(
    regSubs.json.subjects.length === 2 && regCls.json.classes.length === 2,
    "Expected initial classes & subjects provisioned on approval"
  );

  // Admin creates student without choosing ID or password -> server generates both
  const regStudRes = await apiFetch(regAdminJar, "/api/org/students", {
    method: "POST",
    body: JSON.stringify({
      fullName: "SelfReg Student One",
      classId: regCls.json.classes[0]._id,
      subjectIds: [regSubs.json.subjects[0]._id],
    }),
  });
  assert(
    regStudRes.status === 201 &&
      regStudRes.json.studentId?.startsWith("STD-") &&
      regStudRes.json.temporaryPassword,
    `Auto student credential creation failed: ${regStudRes.text}`
  );

  // Student logs in strictly on Student Portal using Permanent Student ID + Temp Password
  const regStudJar = new CookieJar();
  const studPortalLogin = await apiFetch(regStudJar, "/api/auth/login", {
    method: "POST",
    body: JSON.stringify({
      username: regStudRes.json.studentId,
      password: regStudRes.json.temporaryPassword,
      portal: "STUDENT",
    }),
  });
  assert(
    studPortalLogin.status === 200 && studPortalLogin.json.user.mustChangePassword === true,
    `Student portal login failed: ${studPortalLogin.text}`
  );

  // Student updates password after first login
  const studPwChange = await apiFetch(regStudJar, "/api/auth/change-password", {
    method: "POST",
    body: JSON.stringify({
      currentPassword: regStudRes.json.temporaryPassword,
      newPassword: "StudChanged@2026",
    }),
  });
  assert(studPwChange.status === 200, "Student password change failed");

  // Simulate subscription expiry -> paid feature blocked (402), existing students preserved!
  const expireSub = await apiFetch(ownerJar, `/api/owner/payments`, {
    method: "POST",
    body: JSON.stringify({
      organizationId: regOrgId,
      status: "UNPAID",
      notes: "Test expiry gating",
    }),
  });
  assert(expireSub.status === 201, "Failed to mark subscription UNPAID");

  const blockedCreateQ = await apiFetch(regAdminJar, "/api/org/questions", {
    method: "POST",
    body: JSON.stringify({
      subjectId: regSubs.json.subjects[0]._id,
      chapter: "Kinematics",
      difficulty: "Easy",
      type: "NUMERICAL",
      prompt: "1+1=?",
      numericalAnswer: { value: 2, tolerance: 0.01 },
    }),
  });
  assert(
    blockedCreateQ.status === 402 && blockedCreateQ.json.code === "SUBSCRIPTION_EXPIRED",
    `Expected 402 SUBSCRIPTION_EXPIRED when expired, got ${blockedCreateQ.status}: ${blockedCreateQ.text}`
  );

  // Existing student records remain intact while expired
  const preservedStudents = await apiFetch(regAdminJar, "/api/org/students");
  assert(
    preservedStudents.status === 200 && preservedStudents.json.students.length === 1,
    "Existing student records must remain intact when expired"
  );

  // Admin renews ₹1,000/month subscription -> paid feature works again!
  const renewInit = await apiFetch(regAdminJar, "/api/org/subscription/renew");
  assert(renewInit.status === 200 && renewInit.json.checkoutOrder?.orderId, "Renew order failed");
  const renewPay = await apiFetch(regAdminJar, "/api/org/subscription/renew", {
    method: "POST",
    body: JSON.stringify({
      orderId: renewInit.json.checkoutOrder.orderId,
      paymentId: `TXN-RENEW-${suffix}`,
      checkoutSignature: renewInit.json.checkoutOrder.checkoutSignature,
    }),
  });
  assert(
    renewPay.status === 200 && renewPay.json.subscription.isActive === true,
    `Renewal failed: ${renewPay.text}`
  );

  const restoredCreateQ = await apiFetch(regAdminJar, "/api/org/questions", {
    method: "POST",
    body: JSON.stringify({
      subjectId: regSubs.json.subjects[0]._id,
      chapter: "Kinematics",
      difficulty: "Easy",
      type: "NUMERICAL",
      prompt: "1+1=?",
      numericalAnswer: { value: 2, tolerance: 0.01 },
    }),
  });
  assert(restoredCreateQ.status === 201, "Expected 201 after monthly renewal");

  console.log("ALL 22 MULTI-TENANT, REGISTRATION, SUBSCRIPTION & ISOLATION WORKFLOW STEPS PASSED!");
}

runE2E().catch((err) => {
  console.error(err);
  process.exit(1);
});
