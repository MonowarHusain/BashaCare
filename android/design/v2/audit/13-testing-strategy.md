# 13 — Testing and Regression Strategy

## 1. Unit Test Suite Baseline Status
- **Execution Command:** `gradle_build("test")`
- **Build Status:** SUCCESS (All unit tests pass without failure).

### Existing Test Suite Inventory (`app/src/test/java/com/imono/bashacare/`)
1. `BashaCareFeatureSimulationTest.kt` — Simulates end-to-end resident & manager ticket/billing state transitions.
2. `DomainMathTest.kt` — Validates building service charge math, expense distribution per flat, and rounding rules.
3. `PendingMediaQueueTest.kt` — Validates offline media queue persistence, retry caps, and job deletion.
4. `PhoneValidationTest.kt` — Validates Bangladesh mobile phone number formatting (`+8801XXXXXXXXX`) and ZendSMS input rules.
5. `SpeechTextNormalizerTest.kt` — Validates Text-to-Speech string normalization and natural Bengali phoneme conversions.
6. `TicketMediaAndRbacTest.kt` — Validates photo bucket caps (3/2/2) and role-based ticket mutation authorization.
7. `BashaCareImageCompressorTest.kt` — Validates JPEG compression ratio and bitmap dimension bounds.

---

## 2. Organic Expressive Verification Matrix

### 2.1 Compose Preview Validation
Every redesigned screen & component MUST provide `@Preview` annotations covering:
- Light Theme (`BashaCareTheme(darkTheme = false)`)
- Dark Theme (`BashaCareTheme(darkTheme = true)`)
- Standard View (`easyMode = false`) vs Easy View (`easyMode = true`)
- English (`AppLanguageState.currentLanguage = Language.EN`) vs Bangla (`Language.BN`)

---

### 2.2 Device & Accessibility Validation
1. **Font Scaling (up to 200% / 1.8x cap):** Verify on physical device or emulator with system font size set to maximum. Confirm text does not clip or overflow container boundaries.
2. **TalkBack Accessibility Audit:** Enable Android TalkBack. Verify every button, action tile, and status badge announces meaningful descriptions and satisfies the 48dp / 60dp / 72dp touch target rules.
3. **Small Screen Adaptability:** Validate rendering on low-resolution 4.7-inch and 5.0-inch devices (e.g., 720x1280, 1080x1920) to ensure CTA buttons remain fully visible above system insets.

---

### 2.3 Functional & Network Regression Testing
1. **Offline & Sync State Testing:** Enable Airplane Mode. Submit repair ticket -> Confirm local save, pending sync pill (`CloudUpload`), and yellow offline banner. Restore connection -> Confirm `SyncWorker` flushes ticket to Firestore.
2. **4-Digit Confirmation OTP Privacy:** Verify OTP is visible on resident device, hidden on manager device, and never spoken by `SpeechHelper`.
3. **bKash Sandbox Checkout Verification:** Initiate bKash payment in Sandbox mode -> Verify transaction via backend `/api/bkash/execute-payment` -> Confirm bill transitions to `paid` ONLY after server HTTP 200 response.
