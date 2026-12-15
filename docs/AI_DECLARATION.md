# AI Usage Declaration (`CSE 489`)

- **Student Name:** Monowar Husain Omi
- **Student ID:** 22301098
- **Course / Project:** CSE 489 — BashaCare: Cross-Platform Residential Maintenance, Billing & Audit System
- **Platform Developer Credit:** iMono

---

## 1. AI Tools Used
- [X] Google Gemini (Antigravity coding & architecture assistant)
- [X] ChatGPT
- [ ] GitHub Copilot
- [ ] Claude
- [ ] Cursor

## 2. Purpose of AI Use
- [X] Learning and validating architectural concepts (offline-first sync, RBAC rules, REST gateways)
- [X] Debugging compiler, security-rule, and cross-platform state issues
- [X] Generating boilerplate UI, unit test, and documentation structures
- [X] Design system tokens and accessibility refinement (EN/বাংলা bilingual UI)
- [ ] Direct unreviewed code copy-pasting

## 3. Summary of How AI Was Used
Google Gemini was used throughout the project lifecycle to:
1. Validate multi-role apartment workflow requirements tailored to urban Bangladesh (`Admin`, `Manager`, `Owner`, `Tenant`), including dual-gate ticket closure (`completionOtp` + vendor cash memo), `> ৳2,000` owner pre-approval, and `<= ৳500` petty cash caps.
2. Draft LaTeX/TikZ sources for the wireframe and database schema diagrams (`bashacare-wireframe.pdf` and `bashacare-schema-detailed.pdf`).
3. Scaffold and harden cross-platform modules across Android (Kotlin, Jetpack Compose, Room, WorkManager), Web (Next.js App Router, Tailwind CSS), and Firebase (`firestore.rules` and `firestore.indexes.json`).
4. Write deterministic JVM unit tests and pure Node.js domain math validation suites.

## 4. Key AI-Assisted Artifacts
- `docs/bashacare-wireframe.pdf` & `docs/bashacare-wireframe-v2.pdf` — UI/UX wireframes & workflow specification
- `docs/bashacare-schema-detailed.pdf` & `docs/bashacare-schema-v2.pdf` — Firestore collections & relationship schema diagrams
- `firebase/firestore.rules` — 4-role Firestore RBAC security rules
- `android/` & `web/` — Cross-platform offline sync, ImageKit receipt compression, ZendSMS OTP login, and financial accounting modules

## 5. Student Declaration
I declare that:
1. This disclosure is complete and accurate to the best of my knowledge.
2. I understand all source code, database rules, and architectural decisions in this repository.
3. I can explain and modify any component of this submission during evaluation or viva.
4. I take full academic responsibility for this submission.

**Signature:** Monowar Husain Omi  
**Date:** December 2026
