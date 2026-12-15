# BashaCare — CSE 489 Submission Documentation (`docs/`)

This folder centralizes all academic submission artifacts, architecture notes, diagrams, Firestore schemas, AI disclosure documentation, and GitHub Pages assets for **BashaCare** (Developed by **iMono**).

---

## Submission Index

| Submission Item | Location | Status |
| :--- | :--- | :--- |
| **Project Report / Architecture** | [Architecture & Data Flows](./ARCHITECTURE.md) | Included |
| **Security & RBAC Specification** | [Security & Privacy Model](./SECURITY.md) | Included |
| **Wireframe Diagrams (PDF)** | [`bashacare-wireframe-v2.pdf`](./bashacare-wireframe-v2.pdf) · [`bashacare-wireframe.pdf`](./bashacare-wireframe.pdf) | Included |
| **Database / ER Schema Diagrams (PDF)** | [`bashacare-schema-v2.pdf`](./bashacare-schema-v2.pdf) · [`bashacare-schema-detailed.pdf`](./bashacare-schema-detailed.pdf) | Included |
| **Firestore Schema Specification** | [`firestore-schema.md`](./firestore-schema.md) · [`firestore-schema.json`](./firestore-schema.json) | Included |
| **AI Usage Declaration** | [`AI_DECLARATION.md`](./AI_DECLARATION.md) | Included |
| **AI Prompts Log** | [`AI_Prompts_Log.md`](./AI_Prompts_Log.md) | Included |

---

## Supporting Engineering Notes (`docs/` & `docs/notes/`)

- [`ARCHITECTURE.md`](./ARCHITECTURE.md) — Cross-platform Firebase Spark, Vercel Node.js API, and offline-first Room/WorkManager architecture.
- [`SECURITY.md`](./SECURITY.md) — 4-role RBAC rules (`admin`, `manager`, `owner`, `tenant`), `completionOtp` privacy isolation, and server-side verification gates.
- [`ANDROID_DESIGN.md`](./notes/ANDROID_DESIGN.md) — Senior-accessible Jetpack Compose design specification.
- [`ANDROID_QA_REPORT.md`](./notes/ANDROID_QA_REPORT.md) — Automated build, JVM unit-test, RBAC, and dark-mode audit report.
- [`ANDROID_FEATURE_INVENTORY.md`](./notes/ANDROID_FEATURE_INVENTORY.md) — Android screen directory and Room SQLite schema inventory.
- [`WEB_FIREBASE_FEATURE_INVENTORY.md`](./notes/WEB_FIREBASE_FEATURE_INVENTORY.md) — Next.js route map, REST APIs, and Firestore rules/indexes breakdown.
