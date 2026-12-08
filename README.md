# ExamGrid — Multi-Tenant SaaS CBT Examination Platform

A production-oriented, multi-tenant Computer-Based Test (CBT) SaaS platform supporting **Coaching Centres** and **Independent Private Tuition Teachers** under one central **Platform Owner**.

## Role Hierarchy

1. **Platform Owner (`/owner`)** — Highest SaaS authority (no public registration):
   - Create and manage Coaching Centres and Private Tutors (auto-generates unique org codes)
   - Assign student capacity, activate/deactivate/suspend organizations, reset org admin credentials
   - Track platform-wide organizations, students, examinations, payment placeholders (`PAID` / `UNPAID` / `TRIAL`), and audit logs
   - Configure platform name, tagline, logo, and colors dynamically

2. **Organization Admin (`/org`)** — Strictly isolated to their `organizationId`:
   - Configure custom or suggested Subjects, Classes, and Batches (nothing hardcoded)
   - Enroll & bulk-import (CSV/Excel) students with strict capacity enforcement
   - Maintain private Question Bank (Manual KaTeX + `mhchem` builder + PDF/Image upload with PDF.js preview, Tesseract.js OCR, and mandatory verification)
   - Build & schedule universal examinations via 8-step wizard (configurable NEET / JEE Main / JEE Advanced / Custom templates)
   - Monitor live exams with tab-switch notifications, violation histories, retest policies, and CSV/Excel exports

3. **Student (`/student`, `/exam/[examId]`)** — Scoped to their organization, class, and batches:
   - Distraction-free CBT interface with dynamic organization branding, authoritative server timer, 5-state palette, and autosave
   - Strict anti-cheating monitoring (`visibilitychange`, `window.blur`, `fullscreenchange`, `beforeunload`, reload interception, periodic heartbeat, and reconnect recovery) defaulting to auto-submit on 1st violation (configurable per exam)

## Running Locally

```bash
cp .env.example .env.local
npm run db:local
# in a second terminal:
npm run seed
npm run dev
```

## Development Demo Credentials (After `npm run seed`)

> **Security Warning:** Never use default development credentials in production.

| Role | Username / Email | Password | Workspace |
| :--- | :--- | :--- | :--- |
| **Platform Owner** | `hasibmallick947933@gmail.com` (or `hasibmallick`) | `Hasib@2504` | `/owner` |
| **Coaching Centre Admin** | `apexneet_admin_0001` | `Apex@2026!` | `/org` (`CC-APEXNEET-0001` — Apex NEET & JEE Academy) |
| **Coaching Students** | `apexneet_c11_apex11m_001` .. `apexneet_drop_apex12t_004` | `Student@2026` | `/student` |
| **Private Physics Tutor** | `vermaphy_admin_0001` | `Verma@2026!` | `/org` (`PT-VERMAPHY-0001` — Prof. Verma Physics Classroom) |
| **Tutor Student** | `vermaphy_c12_phy12e_001` | `Student@2026` | `/student` |
