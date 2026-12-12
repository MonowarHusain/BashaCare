# BashaCare — CSE 489 Submission Documentation (`Doc/`)

This folder centralizes all academic submission artifacts, architecture notes, diagrams, and AI disclosure documentation for **BashaCare** (Developed by **iMono**).

---

## Submission Index

| Submission Item | Location | Status |
| :--- | :--- | :--- |
| **Project Report / Architecture** | [Architecture & Data Flows](./notes/ARCHITECTURE.md) | Included (ready for PDF export if required) |
| **Security & RBAC Specification** | [Security & Privacy Model](./notes/SECURITY.md) | Included |
| **Wireframe Diagram (PDF)** | [`bashacare-wireframe.pdf`](./bashacare-wireframe.pdf) | Included |
| **Database / ER Schema Diagram (PDF)** | [`bashacare-schema-detailed.pdf`](./bashacare-schema-detailed.pdf) | Included |
| **AI Usage Declaration** | [`AI_DECLARATION.md`](./AI_DECLARATION.md) | Ready for final review |
| **AI Prompts Log** | [`AI_Prompts_Log.md`](./AI_Prompts_Log.md) | Ready for prompt export |

---

## Supporting Engineering Notes (`Doc/notes/`)

- [`ARCHITECTURE.md`](./notes/ARCHITECTURE.md) — Cross-platform Firebase Spark, Vercel Node.js API, and offline-first Room/WorkManager architecture.
- [`SECURITY.md`](./notes/SECURITY.md) — 4-role RBAC rules (`admin`, `manager`, `owner`, `tenant`), `completionOtp` privacy isolation, and server-side verification gates.
- [`ANDROID_DESIGN.md`](./notes/ANDROID_DESIGN.md) — Senior-accessible Apple Health / Native Utilitarian Jetpack Compose design specification.
- [`ANDROID_QA_REPORT.md`](./notes/ANDROID_QA_REPORT.md) — Automated build, JVM unit-test (43/43 passing), RBAC, and dark-mode audit report.
