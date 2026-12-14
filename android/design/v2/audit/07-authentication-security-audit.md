# 07 — Authentication and Role Security Audit

## 1. Authentication Pipeline & Provider Infrastructure
- **Authentication Core:** `AuthRepository.kt` (`com.imono.bashacare.data.repository`)
- **Providers:**
  1. **Firebase Email & Password Sign-in:** Supports login via direct email address or username lookup (via Firestore `usernames/{username}` document).
  2. **Google Sign-In:** Integrated via Android Credential Manager API (`androidx.credentials` & `googleid`).
  3. **ZendSMS Phone OTP:** ZendSMS API integration for mobile phone OTP verification and account activation.
- **Security Guards in Navigation:**
  - `firebaseUser == null` -> Force `"login"` screen.
  - `!isVerified` -> Force `"verify_email"` screen.
  - `userDoc.mustChangePassword == true` -> Force `"complete_profile"` screen (blocks all home/ledger access).
  - `userDoc.memberships.isEmpty()` -> Force `"onboarding"` screen.
  - `membership.status != "approved"` -> Force `"pending_approval"` screen.

---

## 2. Role-Based Access Control (RBAC) Architecture
- **Roles Matrix:** `Admin`, `Manager`, `Owner`, `Tenant`.
- **Role Helpers (`Models.kt`):**
  - `m.isAdminRole()` — Full building & system administration access.
  - `m.isPureManagerRole()` — Manager operational dashboard without flat ownership.
  - `m.isOwnerRole()` — Apartment owner privileges.
  - `m.isTenantRole()` — Resident tenant privileges.
- **Admin View Mode Switcher (`RoleViewMode`):**
  - Admins can dynamically toggle between `RoleViewMode.RESIDENT` and `RoleViewMode.MANAGER`.
  - UI navigation updates target route dynamically between `"resident_home"` and `"manager_home"`.

---

## 3. Data Isolation & Boundary Enforcement

### 3.1 Tenant Flat Isolation
- Tenants can ONLY view repair tickets matching their assigned flat ID (`ticket.flatId == assignedFlat`) or building common areas (`ticket.scope == "common"`).
- Tenant move-in date filtering (`tenantMoveInDate`) ensures tenants cannot view historical repair tickets or bills created prior to their tenancy move-in date.

### 3.2 Manager Building Isolation
- Managers can ONLY view tickets, notices, bills, and member requests for the specific `buildingId` bound to their active membership.
- Manager proxy ticket logging (`LogProxyTicketScreen`) requires selecting an authorized resident within the active building.

---

## 4. UI Migration Security Preservation Rules
1. **No Client-Only Authorization:** Redesigned Organic Expressive Compose screens must NEVER rely solely on Compose `if (role == "admin")` blocks to secure sensitive actions. Backend Firestore Security Rules must remain the primary authorization boundary.
2. **4-Digit Confirmation Code Secrecy:** The 4-digit repair completion OTP (`completionOtp`) MUST NOT be rendered in manager views, mistri views, public logs, or spoken over Text-to-Speech audio output.
3. **Password Change Lockout:** Any user required to complete profile or change password (`mustChangePassword == true`) MUST be hard-blocked by navigation guards from accessing billing or repair screens.
