# W0.12 — Media Pipeline Preservation Audit

**Phase:** BashaCare Web — Phase W0 (Cross-Platform UI Migration Audit)
**Status:** Verified against `web/src/lib/imageCompression.ts`, `web/src/lib/imageUpload.ts`, `web/src/app/api/{upload-sign,imagekit/auth}/route.ts`, `web/src/components/TicketDrawer.tsx`, `web/next.config.mjs`, and `firebase/firestore.rules`.

---

## 1. Client-Side Compression & Upload Architecture

| Stage | Module / API | Exact Contracts & Constants to Preserve |
|---|---|---|
| **1. Compression** | `imageCompression.ts` (`compressImageToWebP`) | Iterative WebP encoder (`createImageBitmap` -> `HTMLImageElement` fallback -> `<canvas>.toBlob`): `"issue"` profile (`maxDimension: 960`, `targetBytes: 65 KB`, `hardCapBytes: 85 KB`, quality `0.68 -> 0.38`); `"receipt"` profile (`maxDimension: 1150`, `targetBytes: 115 KB`, `hardCapBytes: 145 KB`, quality `0.76 -> 0.48`). Falls back to `image/jpeg`, then original `File` without hanging. |
| **2. Signing** | `imageUpload.ts` (`fetchImageKitSignature`) | Primary: `POST /api/upload-sign` with Bearer Firebase ID token + `{ buildingId, ticketId }`. Automatic fallback: `GET /api/imagekit/auth` with Bearer token. Returns `{ token, expire, signature, publicKey, folder }`. |
| **3. Direct Upload** | `imageUpload.ts` (`uploadTicketPhoto`) | `POST https://upload.imagekit.io/api/v1/files/upload` (`FormData`: `file`, `fileName`, `publicKey`, `token`, `expire`, `signature`, `folder`). Reports 4 progress stages (`compressing`, `signing`, `uploading`, `saving`) via `onStageChange`. |
| **4. Firestore Sync** | `TicketDrawer.tsx` & `/api/tickets/close-gate` | Issue photos update **both** `issuePhotoUrls` AND `photoUrls` via `arrayUnion(url)` (`firestore.rules` `canAppendIssuePhotos`). Proof & receipt photos persist via `arrayUnion` + `/api/tickets/close-gate`. |
| **5. Render & Lightbox** | `TicketDrawer.tsx` (`TicketPhotoImage`) | `appendImageKitTransform` uses `new URL(clean)` + `url.searchParams.set("tr", ...)` (`w-320,q-55,f-webp` thumb, `w-1080,q-72,f-webp` zoom). `TicketPhotoImage` uses `referrerPolicy="no-referrer"` and automatically falls back to untransformed `rawUrl` on `onError`. |

---

## 2. Three-Bucket Governance & Android Interoperability

- **Photo Caps (`web/src/lib/constants.ts` & `firebase/firestore.rules`):**
  - `issuePhotoUrls` / `photoUrls`: max **3** ("Before" photos — Owner, Tenant, Manager, Admin).
  - `proofPhotoUrls`: max **2** ("After" photos — Manager, Admin).
  - `receiptPhotoUrls` / `receiptPhotoUrl`: max **2** (Vendor cash memos — Manager, Admin). Mandatory (`>= 1`) for OTP closure when `totalCost > 0`.
  - Max total per ticket: **7**.
- **URL Deduplication (`mergeUniquePhotos` in `TicketDrawer.tsx`):**
  - Merges `[ticket.issuePhotoUrls, ticket.photoUrls, localAddedPhotos.issue]`, `[ticket.proofPhotoUrls, localAddedPhotos.proof]`, and `[ticket.receiptPhotoUrls, ticket.receiptPhotoUrl, localAddedPhotos.receipt]`, subtracting `localRemovedPhotos` so Web & Android uploads sync seamlessly regardless of legacy vs. new array fields.
- **Locked Ticket Immutability:** Upload, add, and delete photo controls MUST remain hidden/disabled when `isLocked === true` or `status in ["completed", "closed"]` (also enforced in `firestore.rules`).

---

## 3. UI Components Safe to Redesign vs. Off-Limits Logic

| Presentation Surface (Redesignable in `W5`/`W9`) | Off-Limits Media Logic (Never Alter) |
|---|---|
| Photo upload trigger cards, dashed drop buttons, stage pill (`compressing`/`signing`/`uploading`/`saving`), error alert banners | `compressImageToWebP`, `COMPRESSION_PROFILES`, `uploadTicketPhoto`, `fetchImageKitSignature` |
| Thumbnail grid layout, caption labels, delete icon buttons (`>= 48px` target in v2.0), bucket section headings | `mergeUniquePhotos` deduplication order, `arrayUnion` dual writes (`issuePhotoUrls` + `photoUrls`), `/api/tickets/close-gate` persistence |
| Full-screen Lightbox modal overlay (`lightboxUrl`), Escape key handling, close button sizing | `TicketPhotoImage` raw URL `onError` fallback, `getImageKitThumbUrl`, `getImageKitZoomUrl`, `next.config.mjs` `ik.imagekit.io` pattern |

**Parity Opportunity for `W5`:** Android `CreateTicketScreen` allows selecting up to 3 Issue photos *before* creating the ticket (uploading on save), whereas Web `CreateTicketModal.tsx` creates the ticket first and opens `TicketDrawer` to upload photos. Any Web inline photo addition added in `W5` must reuse `uploadTicketPhoto` untouched after ticket doc creation.
