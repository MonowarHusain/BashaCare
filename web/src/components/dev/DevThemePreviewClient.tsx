"use client";

import React, { useMemo, useState } from "react";
import type { User } from "firebase/auth";
import AppShell from "@/components/AppShell";
import { StatusBadge } from "@/components/Badges";
import { AuthContext, BuildingMembership, UserProfile } from "@/context/AuthContext";
import { WorkspaceDataContext, NoticeRecord } from "@/context/WorkspaceDataContext";
import { usePreferences } from "@/context/PreferencesContext";
import { useSeniorPreferences } from "@/context/SeniorPreferencesContext";
import { formatTaka } from "@/lib/formatters";
import { TicketRecord } from "@/lib/exportUtils";
import { CheckCircle2, CreditCard, KeyRound, Megaphone, Wrench } from "lucide-react";

const SYNTHETIC_BUILDING_ID = "bldg_shapla_synthetic";

const SYNTHETIC_MEMBERSHIP: BuildingMembership = {
  buildingId: SYNTHETIC_BUILDING_ID,
  apartmentCode: "SHAP14",
  buildingName: "Shapla Nibash",
  role: "owner",
  flatId: "4B",
  flatIds: ["4B"],
  status: "approved",
  isFoundingOwner: false,
  joinedAt: 1_760_000_000_000,
  approvedAt: 1_760_000_100_000,
};

const SYNTHETIC_PROFILE: UserProfile = {
  uid: "synthetic_owner_rafiqul",
  username: "rafiqul4b",
  email: "rafiqul.4b@bashacare.demo",
  fullName: "Rafiqul Alam",
  phone: "01700000002",
  authMethod: "phone_otp",
  role: "owner",
  flatId: "4B",
  emailVerified: true,
  mustChangePassword: false,
  profileCompleted: true,
  activeBuildingId: SYNTHETIC_BUILDING_ID,
  memberships: {
    [SYNTHETIC_BUILDING_ID]: SYNTHETIC_MEMBERSHIP,
  },
  createdAt: 1_760_000_000_000,
  updatedAt: 1_760_000_100_000,
};

const SYNTHETIC_USER = {
  uid: "synthetic_owner_rafiqul",
  email: "rafiqul.4b@bashacare.demo",
  displayName: "Rafiqul Alam",
  emailVerified: true,
  getIdToken: async () => "synthetic-dev-token",
} as unknown as User;

const SYNTHETIC_TICKETS: TicketRecord[] = [
  {
    id: "tk_synth_1",
    buildingId: SYNTHETIC_BUILDING_ID,
    flatId: "4B",
    scope: "flat",
    title: "Kitchen sink leak",
    description: "Replaced kitchen trap valve and sealed fitting.",
    category: "Plumbing",
    preferredSlot: "Afternoon",
    status: "in_progress",
    vendorName: "Karim Plumbing",
    partsCost: 450,
    laborCost: 350,
    mozuriCost: 350,
    pettyCashCost: 100,
    estimatedCost: 900,
    totalCost: 900,
    paidFrom: "MANAGER_PETTY_CASH",
    chargedTo: "FLAT",
    isEmergencyOverride: false,
    isLocked: false,
    otpVerified: false,
    createdBy: "synthetic_owner_rafiqul",
    createdAt: 1_765_500_000_000,
  },
  {
    id: "tk_synth_2",
    buildingId: SYNTHETIC_BUILDING_ID,
    flatId: "4B",
    scope: "flat",
    title: "Main corridor luminaire check",
    description: "Replaced flickering LED driver near Flat 4B.",
    category: "Electrical",
    preferredSlot: "Morning",
    status: "work_done",
    vendorName: "Basha Electrical",
    partsCost: 300,
    laborCost: 200,
    mozuriCost: 200,
    pettyCashCost: 0,
    estimatedCost: 500,
    totalCost: 500,
    paidFrom: "MANAGER_PETTY_CASH",
    chargedTo: "FLAT",
    isEmergencyOverride: false,
    isLocked: false,
    otpVerified: false,
    createdBy: "synthetic_owner_rafiqul",
    createdAt: 1_765_400_000_000,
  },
];

const SYNTHETIC_NOTICES: NoticeRecord[] = [
  {
    id: "nt_synth_1",
    buildingId: SYNTHETIC_BUILDING_ID,
    title: "Water tank cleaning",
    body: "Overhead reservoir maintenance scheduled tomorrow, 10 AM - 1 PM.",
    priority: "normal",
    category: "maintenance",
    createdBy: "synthetic_admin",
    createdAt: 1_765_600_000_000,
  },
];

export default function DevThemePreviewClient() {
  const { lang, theme } = usePreferences();
  const { scale, easyMode } = useSeniorPreferences();
  const [sampleInput, setSampleInput] = useState("TRX9821DEMO");
  const [selectedMethod, setSelectedMethod] = useState<"bkash" | "manual">("bkash");

  const authValue = useMemo(
    () => ({
      user: SYNTHETIC_USER,
      profile: SYNTHETIC_PROFILE,
      loading: false,
      isEmailVerified: true,
      activeBuildingId: SYNTHETIC_BUILDING_ID,
      activeMembership: SYNTHETIC_MEMBERSHIP,
      switchBuilding: async () => {},
      refreshProfile: async () => SYNTHETIC_PROFILE,
      reloadUser: async () => true,
      logout: async () => {},
    }),
    []
  );

  const workspaceValue = useMemo(
    () => ({
      rawTickets: SYNTHETIC_TICKETS,
      visibleTickets: SYNTHETIC_TICKETS,
      notices: SYNTHETIC_NOTICES,
      adjustments: [],
      pendingRequestsCount: 0,
      unreadNoticesCount: 1,
      seenNoticeIds: new Set<string>(),
      markNoticesRead: () => {},
      toggleNoticeRead: () => {},
      tenantMoveInMs: 0,
      tenantMoveInByFlat: {},
      dataLoading: false,
      queryError: null,
      selectedTicketId: null,
      selectedTicket: null,
      openTicketDrawer: () => {},
      closeTicketDrawer: () => {},
      createModalOpen: false,
      openCreateTicketModal: () => {},
      closeCreateTicketModal: () => {},
    }),
    []
  );

  return (
    <AuthContext.Provider value={authValue}>
      <WorkspaceDataContext.Provider value={workspaceValue}>
        <AppShell
          title={lang === "bn" ? "স্বাগতম, রফিকুল ইসলাম" : "Welcome home, Rafiqul."}
          subtitle={
            lang === "bn"
              ? "শাপলা নিবাস • ফ্ল্যাট ৪বি (সিন্থেটিক প্রিভিউ)"
              : "Shapla Nibash • Flat 4B (Synthetic Fixture Harness)"
          }
        >
          <div className="space-y-6" data-testid="dev-theme-harness">
            {/* Theme Diagnostic Strip */}
            <div className="oe-card p-5 flex flex-wrap items-center justify-between gap-3">
              <div className="space-y-1">
                <p className="text-xs font-bold uppercase tracking-wider text-fg-muted">
                  {lang === "bn" ? "অ্যাক্সেসিবিলিটি প্রিভিউ" : "Active Preference State"}
                </p>
                <p className="text-sm font-medium text-fg">
                  Theme: <span className="font-mono font-bold">{theme}</span> • Lang:{" "}
                  <span className="font-mono font-bold">{lang}</span> • Scale:{" "}
                  <span className="font-mono font-bold">{scale}</span> • Easy View:{" "}
                  <span className="font-mono font-bold">{easyMode ? "on" : "off"}</span>
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <StatusBadge status="open" />
                <StatusBadge status="in_progress" />
                <StatusBadge status="work_done" />
                <StatusBadge status="closed" />
              </div>
            </div>

            {/* Primary Feature Hero Card + Secondary Action Pair */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              <section className="lg:col-span-7 oe-feature-card p-6 space-y-5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-sm font-semibold text-fg-muted">
                      {lang === "bn" ? "ডিসেম্বর সার্ভিস বিল" : "December service bill"}
                    </p>
                    <div className="mt-1 text-3xl sm:text-4xl font-bold font-mono tabular-nums text-fg whitespace-nowrap">
                      {formatTaka(3550, lang)}
                    </div>
                  </div>
                  <span className="oe-chip bg-tertiary-container text-on-tertiary-container px-3 py-1 text-xs font-bold">
                    {lang === "bn" ? "শেষ তারিখ: ১৮ ডিসে" : "Due 18 Dec"}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <button
                    type="button"
                    onClick={() => setSelectedMethod("bkash")}
                    className={`oe-btn-pill px-5 font-bold inline-flex items-center justify-center gap-2 ${
                      easyMode ? "min-h-[72px]" : "min-h-[56px]"
                    } bg-[#E2136E] hover:bg-[#c81061] text-white`}
                  >
                    <CreditCard className="w-5 h-5" />
                    <span>
                      {lang === "bn" ? "বিকাশ দিয়ে পরিশোধ করুন" : "Pay with bKash"}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setSelectedMethod("manual")}
                    className={`oe-btn-standard px-5 font-semibold inline-flex items-center justify-center gap-2 border border-outline-variant bg-secondary-container text-on-secondary-container ${
                      easyMode ? "min-h-[72px]" : "min-h-[56px]"
                    }`}
                  >
                    <span>{lang === "bn" ? "বিবরণ দেখুন" : "View breakdown"}</span>
                  </button>
                </div>
              </section>

              <section className="lg:col-span-5 oe-card p-6 space-y-4">
                <div className="flex items-center gap-3">
                  <div className="w-11 h-11 oe-icon-box bg-secondary-container text-on-secondary-container flex items-center justify-center shrink-0">
                    <Wrench className="w-5 h-5" />
                  </div>
                  <div>
                    <h2 className="text-lg font-bold text-fg">
                      {lang === "bn" ? "চলমান মেরামত ও তথ্য" : "Active Repairs & Security"}
                    </h2>
                    <p className="text-sm text-fg-muted">
                      {lang === "bn"
                        ? "গোপনীয় ওটিপি কেবল টিকিট বিস্তারিত অংশে দেখানো হয়"
                        : "Confirmation codes remain isolated in Ticket Detail"}
                    </p>
                  </div>
                </div>

                <div className="p-4 oe-card-nested bg-surface-container-low border border-outline-variant space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-fg">Kitchen sink leak</span>
                    <StatusBadge status="in_progress" />
                  </div>
                  <div className="flex items-center gap-2 text-sm text-fg-muted">
                    <KeyRound className="w-4 h-4 text-primary shrink-0" />
                    <span>
                      {lang === "bn"
                        ? "যাচাইয়ের জন্য প্রস্তুত — টিকিট খুলে নিশ্চিত করুন"
                        : "Ready to confirm — open repair detail"}
                    </span>
                  </div>
                </div>
              </section>
            </div>

            {/* Interactive Controls & Notice Preview */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <section className="oe-card p-6 space-y-4">
                <h3 className="text-lg font-bold text-fg">
                  {lang === "bn" ? "ফর্ম ও কন্ট্রোল বাউন্ডারি" : "Form & Keyboard Boundary Check"}
                </h3>
                <div className="space-y-2">
                  <label
                    htmlFor="synthetic-trx-input"
                    className="block text-sm font-semibold text-fg"
                  >
                    {lang === "bn" ? "ট্রানজেকশন আইডি (TrxID)" : "Transaction Reference (TrxID)"}
                  </label>
                  <input
                    id="synthetic-trx-input"
                    type="text"
                    value={sampleInput}
                    onChange={(e) => setSampleInput(e.target.value)}
                    className="oe-input w-full px-4 font-mono"
                  />
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    className="oe-btn-standard min-h-[48px] px-5 bg-primary text-on-primary font-bold inline-flex items-center gap-2"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>
                      {lang === "bn" ? `সংরক্ষণ (${selectedMethod})` : `Primary Action (${selectedMethod})`}
                    </span>
                  </button>
                  <button
                    type="button"
                    disabled
                    className="oe-btn-standard min-h-[48px] px-5 bg-surface-container text-fg-muted border border-outline-variant font-semibold opacity-60 cursor-not-allowed"
                  >
                    {lang === "bn" ? "নিষ্ক্রিয়" : "Disabled State"}
                  </button>
                </div>
              </section>

              <section className="oe-card p-6 space-y-4 bg-tertiary-container/45 border border-outline-variant">
                <div className="flex items-center gap-3">
                  <div className="w-11 h-11 oe-icon-box bg-tertiary-container text-on-tertiary-container flex items-center justify-center shrink-0">
                    <Megaphone className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-lg font-bold text-fg">
                      {lang === "bn" ? "ভবনের নোটিশ" : "Building Notices"}
                    </h3>
                    <p className="text-sm text-fg-muted">
                      {lang === "bn"
                        ? "পানির ট্যাংক পরিষ্কার • আগামীকাল সকাল ১০টা - ১টা"
                        : "Water tank cleaning • Tomorrow, 10 AM - 1 PM"}
                    </p>
                  </div>
                </div>
              </section>
            </div>
          </div>
        </AppShell>
      </WorkspaceDataContext.Provider>
    </AuthContext.Provider>
  );
}
