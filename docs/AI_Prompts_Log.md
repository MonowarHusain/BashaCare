# AI Prompts Log (`CSE 489`)

- **Project:** BashaCare — Cross-Platform Residential Maintenance, Billing & Audit System
- **Student:** Monowar Husain Omi (`22301098`)
- **Status:** Ready for full prompt transcript / session summary export

---

## Prompt Chronology Index

Attach or paste detailed prompt excerpts below before final PDF/portal submission if required by the evaluator.

| Phase | Topic / Scope | Target Artifacts |
| :---: | :--- | :--- |
| 01 | Initial 4-role architecture, wireframes, and Firestore ER schema design | `docs/bashacare-wireframe.pdf`, `docs/bashacare-schema-detailed.pdf`, `firebase/firestore.rules` |
| 02 | Web Utilitarian / Apple Health senior-accessible UI overhaul (Ledger, Notices, Members, Settings) | `web/src/app/**`, `web/src/components/**` |
| 03 | Bangladesh Building Accounting Suite (Service Charge TrxID Billing, Generator Diesel L/hr Log, Staff Payroll, NRB Monthly Digest) | `web/src/app/api/**`, `android/.../ui/screens/ServiceBillingScreen.kt`, `OperationsScreen.kt` |
| 04 | Zero-cost Neural/On-Device EN & বাংলা Text-to-Speech (TTS) & Voice Read-Aloud | `web/src/app/api/tts/route.ts`, `android/.../util/SpeechHelper.kt` |
| 05 | Dual-Gate Ticket Closure (`completionOtp` + compressed ImageKit receipts), 3-bucket Photo Governance (3 Issue / 2 Proof / 2 Receipt), and offline WorkManager queue | `web/src/app/api/tickets/close-gate/route.ts`, `android/.../worker/MediaClosureSyncWorker.kt` |
| 06 | ZendSMS Single-Key Phone OTP Authentication, 11-digit BD Mobile Validation (`^01[3-9]\d{8}$`), and Password Login | `web/src/app/api/auth/**`, `android/.../data/repository/AuthRepository.kt` |
| 07 | Principal-Engineer Security Audit, RBAC Hardening, Automated Unit Testing (43 Android JVM tests + Node domain suite), and CSE 489 `/docs` Submission Hygiene | `android/QA_OVERNIGHT_REPORT.md`, `docs/` |

---

## Notes for Evaluator Export
- All API keys (`FIREBASE_PRIVATE_KEY`, `RESEND_API_KEY`, `ZEND_SMS_API_KEY`, `IMAGEKIT_PRIVATE_KEY`) were excluded from git history and managed exclusively via local `.env.local` / Vercel Environment Variables.
- No application source files were modified after final verification (`43/43` Android unit tests and Next.js production build checks passed prior to repository hygiene organization).
