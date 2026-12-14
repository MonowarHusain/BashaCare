# 04 — Resident Home Design Mapping

## 1. Design Reference Inventory
The approved Organic Expressive Resident Home design bundle includes 4 HTML visual references:
1. `resident/organic_expressive_standard_view/code.html` — Standard Light View (English).
2. `resident/organic_expressive_easy_view/code.html` — Senior Easy View (Large targets, simplified layout).
3. `resident/organic_expressive_bangla/code.html` — Standard Bangla View (Noto Sans Bengali).
4. `resident/organic_expressive_dark_mode/code.html` — Dark Theme View (Warm Dark Canvas `#15130E`).

---

## 2. Mapping to Android Architecture

- **Existing Composable Function:** `ResidentTileHubScreen`
- **File Location:** `app/src/main/java/com/imono/bashacare/ui/screens/ResidentScreens.kt`
- **Navigation Route:** `"resident_home"` (Tab Index 0)
- **ViewModel Bindings (`MainViewModel`):**
  - `userDoc` (StateFlow for resident name, apartment unit flat, building membership)
  - `selectedBuilding` (StateFlow for building name, address)
  - `bills` (StateFlow list of resident's active & historical service bills)
  - `tickets` (StateFlow list of resident's active repair requests)
  - `notices` (StateFlow list of building broadcast notices)
  - `isEasyView` / `easyModeEnabled` (StateFlow boolean controlling Easy View typography & touch target scaling)
  - `currentLanguage` (StateFlow for English vs Bengali strings)

---

## 3. UI Component Mapping & Required Modifications

### 3.1 Header Card (`HomeHeaderCard`)
- **Visual Design:** Warm Ivory canvas container with forest green accents (`#144227`).
- **Elements:**
  - Resident name and apartment flat (e.g., "Flat A-4, Green Heights").
  - Building switcher dropdown / indicator.
  - Quick language toggle (`EN` / `বাংলা`) chip.
  - Audio summary / TTS playback button (`SpeechHelper`).
  - Active notices alert badge.

### 3.2 Monthly Bill Summary Card
- **Visual Design:** Elevated surface card (`surface-container-lowest`), 20dp rounded corners (`md` card shape), 1.5dp outline border.
- **Data Binding:** Binds to latest unpaid `Bill` from `bills` StateFlow.
- **Elements:**
  - Due amount formatted in tabular numerals (`Spline Sans Mono`, e.g., `৳ 4,500`).
  - Due date & status pill (e.g., `DUE IN 5 DAYS` or `OVERDUE`).
  - Breakdown summary (Service charge, Water, Generator, Elevator, Trash).
  - Primary CTA: "Pay Bill via bKash" (`bKash` brand pink `#E2136E` button or Forest Green CTA).

### 3.3 Active Repair Progress Card
- **Visual Design:** Embedded repair progress tracker card.
- **Data Binding:** Binds to most recent active `Ticket` from `tickets` StateFlow.
- **Lifecycle Progress Mapping:** Maps real 5-stage backend lifecycle (`Open` -> `Approved` -> `Working` -> `Work Done` -> `Closed`). (Replaces prototype's fictional 3-stage progress bar).

### 3.4 Quick Action Tiles & Care Chat Entry
- **Action Grid:**
  - "Report Problem" -> Navigates to `"create_ticket"`.
  - "My Bills" -> Navigates to `"bills_ledger"` (Tab 2).
  - "Building Notices" -> Navigates to `"notices"`.
  - "Care Chat & Feedback" -> Navigates to `"feedback_list"`.

---

## 4. Easy View, Bangla, & Dark Mode Adaptations
- **Easy View Adaptation:** When `isEasyView == true`, layout scales touch targets to minimum 72dp (`touch-easy`), increases body font size to 18sp+, and simplifies card details.
- **Bangla Adaptation:** Uses `Noto Sans Bengali` fallback typography and localized strings from `ui/i18n/Strings.kt`.
- **Dark Mode Adaptation:** Uses `#15130E` canvas background, `#100E09` dark card containers, and `#A1D2AD` mint green primary text. Restrains dark mode overdue cards to neutral dark containers with red accent borders (avoiding overly saturated prototype dark red containers).

---

## 5. Prototype Functional Corrections & Discrepancies
1. **Caretaker Call Button:** Prototype Easy View includes a direct caretaker call button. This is unverified in repository backend -> Omit or fallback to `ContactsBottomSheet` emergency call helper.
2. **Prototype Hardcoded Mock Data:** Prototype displays static dates and amounts. Android implementation must bind dynamically to live Room/Firestore StateFlow models.
3. **Audio Assistance (TTS):** Native `SpeechHelper` reads home summaries, bill totals, and notices. Never include repair confirmation codes or auth secrets in general audio summaries. Completion codes are never displayed on the resident home dashboard. Intentional "Listen to Code" action remains preserved exclusively inside authorized resident ticket detail views.
