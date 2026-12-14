# BashaCare — Authorization Test Matrix & Emulator Infrastructure (`S1.02`)

**Test Script:** `web/scripts/test-security-emulator.mjs`
**Demo Project:** `demo-bashacare-s1` (100% isolated Firestore Emulator; zero production credentials or records)
**Runtime Stack:** Android Studio bundled `OpenJDK 25.0.3` + external `firebase-tools 15.39.0` & `@firebase/rules-unit-testing` in `/tmp/firebase-sec-test` (`web/package.json` remains pinned and unmodified).

---

## 1. Synthetic Principal Accounts Seeded in Emulator

| Synthetic Account | Role in `bldg_alpha` | Flat(s) | Status | Special Condition |
|---|---|---|---|---|
| `admin_uid` | `admin` | `OFFICE` | `approved` | `isFoundingOwner: true` |
| `mgr_uid` | `manager` | `OFFICE` | `approved` | Operational staff |
| `owner_a_uid` | `owner` | `2A` | `approved` | Flat A owner |
| `owner_b_uid` | `owner` | `3B` | `approved` | Flat B owner (cross-flat denial target) |
| `tenant_uid` | `tenant` | `2A` | `approved` | `tenantMoveInDate: MOVE_IN_MS` |
| `former_tenant_uid` | `tenant` | `2A` | `rejected` | Revoked / former resident |
| `other_bldg_uid` | `admin` (of `bldg_beta`) | `1A` | `approved` | Cross-building isolation check |
| Unauthenticated | `null` | None | None | Unauthenticated block check |

---

## 2. Authorization Matrix Verified Against Live Emulator

| Test Group | Covered Assertions | S1.02 Baseline Result |
|---|---|---|
| Unauthenticated / Cross-Building / Former Tenant | `getDoc` denied on `service_bills`, `tickets`, `feedback_threads` | **PASS** (`PERMISSION_DENIED` as expected) |
| `building_expenses` Isolation | Denied for active `tenant_uid`; allowed for `owner_a_uid`, `mgr_uid` | **PASS** |
| `digest_logs` Isolation | Allowed for `admin_uid`; denied for `mgr_uid` & `owner_a_uid` | **PASS** |
| `feedback_threads` & `messages` | Allowed for creator (`owner_a_uid`) & `mgr_uid`; denied for `owner_b_uid` | **PASS** |
| Ticket Lock Immutability | Locked ticket (`tk_2a_old`) denies edits by both `mgr_uid` & `admin_uid` | **PASS** |
| `service_bills` Write Tampering | `owner_a_uid` denied setting `status: "paid"` or altering `totalDue`; allowed valid `submitted` | **PASS** |
| Cross-Flat `service_bills`, Tenant History & Secret Field Remediation | Expanded in Tasks `S1.03`–`S1.05` & `S1.09` after compatible client & rule updates | **PASS (`11 / 11` emulator tests + `5 / 5` policy tests)** |

**Baseline Run Result:** `7 / 7` automated tests passed in `S1.02`, expanded to **`11 / 11`** Firestore Emulator tests (`web/scripts/test-security-emulator.mjs`) and **`5 / 5`** server-policy unit tests (`web/scripts/test-security-policy.mjs`) in `S1.09`.
