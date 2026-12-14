# BashaCare Android PDF Integration Handoff (Phase F2-W)

> **Status:** Backend PDF engine, RBAC policy, branding config, QR issuance, and verification routes are implemented and verified in `web/`.  
> **Scope for Android Studio:** Replace/upgrade local `ReceiptPdfHelper.kt` (`android.graphics.pdf.PdfDocument`) with authenticated calls to the shared Next.js PDF API so Android and Web produce byte-identical Organic Expressive EN + বাংলা documents with full HarfBuzz Bengali shaping and QR verification.

---

## 1. Shared Endpoints (`BuildConfig.API_BASE_URL`)

| Endpoint | Method | Auth | Purpose |
| --- | --- | --- | --- |
| `/api/documents/pdf` | `POST` (preferred) or `GET` | `Authorization: Bearer <firebaseIdToken>` | Generate & stream `application/pdf` bytes for any of the 5 templates |
| `/api/documents/branding` | `GET` (`?buildingId=...`) | `Authorization: Bearer <firebaseIdToken>` (approved member) | Read resolved building header/branding/prefix/signatory metadata |
| `/api/documents/branding` | `PUT` (`buildingId`, `branding`) | `Authorization: Bearer <firebaseIdToken>` (`admin` or `manager` only) | Update fixed `buildings/{buildingId}.documentBranding` |
| `/api/documents/verify?token=<hex>` | `GET` | Public | Privacy-preserving verification lookup rendered by `/verify/document/<token>` |

---

## 2. PDF Request Contract (`POST /api/documents/pdf`)

**Headers:**
```http
Authorization: Bearer <Firebase ID Token>
Content-Type: application/json
Accept: application/pdf
```

**JSON Request Body:**
```json
{
  "type": "service_bill | payment_receipt | repair_expense_receipt | committee_monthly_statement | flat_financial_statement",
  "buildingId": "building_doc_id",
  "lang": "en | bn",
  "paperSize": "a4 | a5",
  "billId": "required for service_bill and payment_receipt",
  "ticketId": "required for repair_expense_receipt",
  "monthKey": "YYYY-MM required for committee_monthly_statement",
  "flatNumber": "required for flat_financial_statement (e.g. 4A)",
  "download": false
}
```

**Notes:**
- `paperSize: "a5"` is supported for `payment_receipt`; all other document types automatically normalize to `"a4"`.
- `lang` defaults to `"en"` unless `"bn"` is passed. Both `"en"` and `"bn"` support UTF-8 Bangla + English mixed strings with embedded Noto Sans Bengali + Hedvig Letters Sans + Lato + Spline Sans Mono.
- Sandbox/Simulator payments (`trxId` / `paymentId` containing `SIM`/`SANDBOX`, `bkashSimulation: true`, etc.) automatically stamp a prominent **SANDBOX TEST TRANSACTION** / **স্যান্ডবক্স পরীক্ষামূলক লেনদেন** watermark & badge.

**Success Response (`200 OK`):**
- `Content-Type: application/pdf`
- `Content-Disposition: inline; filename="..."` (or `attachment` if `"download": true`)
- `Cache-Control: private, no-store, no-cache, must-revalidate, max-age=0`
- `X-BashaCare-Document-Id`: Official formatted document number (e.g. `BC-INV-2026-12-4A`)
- `X-BashaCare-Verify-Token`: 24-char hex verification token embedded in the QR code (`https://bashacare-web.vercel.app/verify/document/<token>`)

---

## 3. Strict Authorization & Financial Error Matrix

| Document `type` | Allowed Roles | Restricted / Denied Cases | Error HTTP & `code` |
| --- | --- | --- | --- |
| `service_bill` | `admin`, `manager`, assigned `owner`, assigned `tenant` (post-move-in) | Cross-building; cross-flat resident; tenant accessing pre-move-in `monthKey` (`tenantMoveInDate`) | `403` (`FORBIDDEN_CROSS_BUILDING`, `FORBIDDEN_FLAT_ACCESS`, `TENANT_MOVE_IN_RESTRICTED`) |
| `payment_receipt` | `admin`, `manager`, assigned `owner`, assigned `tenant` (post-move-in) | Unpaid or unverified `submitted` bills; cross-flat / tenant move-in violations | `409` (`BILL_NOT_PAID_OR_VERIFIED`), `403` |
| `repair_expense_receipt` | `admin`, `manager`, assigned `owner` (private flat tickets) | **All `tenant` users blocked**; `owner` blocked from `COMMON` / `COMMON_FUND` / other flat tickets | `403` (`FORBIDDEN_TENANT_REPAIR_EXPENSE`, `FORBIDDEN_OWNER_TICKET`) |
| `committee_monthly_statement` | `admin`, `manager`, `owner` | **All `tenant` users blocked**; invalid `monthKey` | `403` (`FORBIDDEN_TENANT_LEDGER`), `400` (`INVALID_MONTH_KEY`) |
| `flat_financial_statement` | `admin`, `manager`, assigned `owner`, assigned `tenant` (post-move-in only) | Tenant sees only post-move-in service bills & payments (zero repair costs, ledger items, or petty cash); Owners see own assigned flat + approved/locked private flat repairs + bills | `403` (`FORBIDDEN_FLAT_ACCESS`) |

Additional error responses:
- `401 UNAUTHORIZED` — Missing or expired Firebase ID token.
- `403 FORBIDDEN_NOT_APPROVED` — Membership status is not `"approved"`.
- `404 BILL_NOT_FOUND` / `TICKET_NOT_FOUND` / `BUILDING_NOT_FOUND`
- `503 PDF_RENDERER_UNAVAILABLE` — Chromium transient failure (retryable).

---

## 4. Historical Immutability Guarantee

- Whenever `payment_receipt` is generated for the first time on a verified paid bill, the server creates an `issued_documents` snapshot (`immutableSnapshot`) storing the exact `branding`, `bill` breakdown, `totalDue`, `trxId`, `paymentMethod`, `receiptNumber`, `verifiedByName`, `verifiedAt`, and `isSandbox` active at payment time.
- Future edits to `buildings/{buildingId}.documentBranding` (`PUT /api/documents/branding`) apply immediately to invoices, repair receipts, and statements, **without altering** already-issued `payment_receipt` snapshots.

---

## 5. Android Client Implementation Guidelines

1. **Network Call & Timeout:**
   - Use an OkHttp client with `readTimeout = 35s`, `connectTimeout = 15s`.
   - Fetch `FirebaseAuth.getInstance().currentUser?.getIdToken(false)?.await()?.token` (and handle `401` once with `getIdToken(true)` retry).
   - Inspect response `Content-Type`: only treat `200` with `application/pdf` (magic bytes `%PDF-`) as valid; otherwise parse `{ error, code }` JSON and map localized EN/বাংলা errors in `Strings.kt`.

2. **Secure Cache & `FileProvider` Sharing:**
   - Write downloaded PDF bytes **only** inside app-private cache scoped by UID & building:
     `File(context.cacheDir, "documents/${uid}/${buildingId}/${docNumber}.pdf")`
   - Open with Android PrintManager (`PrintDocumentAdapter` reading from cached file) or share via existing `androidx.core.content.FileProvider` (`authority = "${BuildConfig.APPLICATION_ID}.fileprovider"` + `FLAG_GRANT_READ_URI_PERMISSION`).
   - Never expose file paths via `file://` URIs and never log Firebase ID tokens or PDF verify URLs containing private data.

3. **Security Hygiene (Mandatory on Logout / Account Switch):**
   - Clear `File(context.cacheDir, "documents")` completely when the user signs out (`signOut()`) or switches `activeUser` / `activeBuildingId` so one resident on a shared device never sees another resident's cached financial PDFs.

4. **Privacy Redaction Reminder:**
   - Template 3 (`repair_expense_receipt`) omits `completionOtp` on the server by design. Do not pass or append repair OTP digits client-side into shared PDFs or share intents.
