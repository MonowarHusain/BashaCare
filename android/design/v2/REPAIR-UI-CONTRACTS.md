# Resident Repair Presentation Contracts & Data Architecture

## 1. Architectural Component Mapping

| Presentation Screen / Component | Source File Location | Primary State Inputs & StateFlows | Action Callbacks & ViewModel Methods |
|---|---|---|---|
| `ResidentRepairsScreen` | `ui/screens/ResidentScreens.kt` | `tickets` (`buildingTickets`), `userDoc`, `activeFlat`, `pendingSyncCount` | `onNavigateToCreateTicket`, `onNavigateToDetail`, `onNavigateToTab` |
| `CreateTicketScreen` | `ui/screens/ResidentScreens.kt` | `assignedFlats`, `isTenant`, `isSubmitting` (`actionState`) | `viewModel.createTicket()`, `onNavigateBack`, `onNavigateToDetail` |
| `TicketDetailResidentScreen` | `ui/screens/ResidentScreens.kt` | `ticketId`, `ticket` (`buildingTickets.find`), `userDoc`, `speechHelper` | `viewModel.verifyAndCloseTicket()`, `speechHelper.speakOtp()`, `onNavigateBack` |
| `RepairProgressTracker` | `ui/components/RepairProgressTracker.kt` | `status`, `isLocked`, `isEmergencyOverride`, `lang` | Visual 5-stage lifecycle stepper presentation |
| `BashaCarePhotoSection` | `ui/components/BashaCarePhotoComponents.kt` | `photoUrls`, `maxCount`, `title`, `isEditable` | `onAddPhotoClick`, `onRemovePhotoClick`, `onPhotoClick` |

---

## 2. Ticket Status Lifecycle & Resident Mapping

| Firestore Status | Resident Label (EN) | Resident Label (BN) | Stepper Stage | Stepper Badge Type |
|---|---|---|---|---|
| `open` | Request Submitted | জমা দেওয়া হয়েছে | Stage 1 (0) | `INFO` |
| `approved` | Approved by Owner | মালিক অনুমোদিত | Stage 2 (1) | `PENDING` |
| `in_progress` | Repair in Progress | কাজ চলছে | Stage 3 (2) | `INFO` |
| `awaiting_verification` / `work_done` | Ready for Review | যাচাই ও কোড দিন | Stage 4 (3) | `PENDING` |
| `completed` / `closed` | Verified & Closed | সফলভাবে সমাপ্ত | Stage 5 (4) | `VERIFIED` |
| `rejected` | Request Declined | নাকচ করা হয়েছে | Stage 2 (1) | `URGENT` |

---

## 3. Photo Bucket Capacity Limits
- **Issue Photos (Resident):** Maximum 3 photos (`maxCount = 3`)
- **Proof of Work Photos (Vendor/Manager):** Maximum 2 photos (`maxCount = 2`)
- **Vendor Receipts (Manager/Admin):** Maximum 2 photos (`maxCount = 2`)
