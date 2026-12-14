"use client";

import React, { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import type { User } from "firebase/auth";
import AppShell from "@/components/AppShell";
import { StatusBadge } from "@/components/Badges";
import TicketConversationPanel from "@/components/messaging/TicketConversationPanel";
import { AuthContext, BuildingMembership, UserProfile } from "@/context/AuthContext";
import { WorkspaceDataContext } from "@/context/WorkspaceDataContext";
import { usePreferences } from "@/context/PreferencesContext";
import { getTicketConversationCopy } from "@/lib/ticketConversationCopy";
import { isFeedbackThreadUnreadForUser } from "@/lib/ticketConversationPolicy";
import type { FeedbackMessage, FeedbackThread } from "@/types/feedback";
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  ExternalLink,
  KeyRound,
  Lock,
  MessageCircle,
  MessagesSquare,
  RotateCcw,
  Search,
} from "lucide-react";

type PreviewScenario =
  | "resident_detail"
  | "work_done"
  | "closed"
  | "manager_inbox"
  | "admin_inbox"
  | "resident_inbox"
  | "empty"
  | "loading"
  | "failed";

const SYNTHETIC_BUILDING_ID = "bldg_shapla_synthetic";
const DAY_MS = 86_400_000;

function makeSyntheticBaseTime(): number {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), now.getDate(), 10, 15).getTime();
}

export default function DevTicketChatPreviewClient() {
  const searchParams = useSearchParams();
  const scenario =
    (searchParams.get("scenario") as PreviewScenario) || "manager_inbox";
  const themeParam = searchParams.get("theme");
  const langParam = searchParams.get("lang");
  const easyParam = searchParams.get("easy");

  const { lang, setTheme, setLang, setEasyMode, easyMode } = usePreferences();

  useEffect(() => {
    if (themeParam === "dark" || themeParam === "light") setTheme(themeParam);
    if (langParam === "bn" || langParam === "en") setLang(langParam);
    if (easyParam === "1") setEasyMode(true);
    else if (easyParam === "0") setEasyMode(false);
  }, [themeParam, langParam, easyParam, setTheme, setLang, setEasyMode]);

  const copy = useMemo(() => getTicketConversationCopy(lang), [lang]);
  const baseMs = useMemo(() => makeSyntheticBaseTime(), []);

  const roleForScenario =
    scenario === "admin_inbox"
      ? "admin"
      : scenario === "manager_inbox"
      ? "manager"
      : "owner";
  const isManagerOrAdmin =
    roleForScenario === "admin" || roleForScenario === "manager";
  const activeUid =
    roleForScenario === "admin"
      ? "synth_admin"
      : roleForScenario === "manager"
      ? "synth_manager"
      : "synth_owner_4b";

  const authValue = useMemo(() => {
    const membership: BuildingMembership = {
      buildingId: SYNTHETIC_BUILDING_ID,
      apartmentCode: "SHAP14",
      buildingName: "Shapla Nibash",
      role: roleForScenario,
      flatId: isManagerOrAdmin ? "OFFICE" : "4B",
      flatIds: isManagerOrAdmin ? ["OFFICE"] : ["4B"],
      status: "approved",
      isFoundingOwner: roleForScenario === "admin",
      joinedAt: baseMs - 30 * DAY_MS,
      approvedAt: baseMs - 29 * DAY_MS,
    };
    const profile: UserProfile = {
      uid: activeUid,
      username: isManagerOrAdmin ? "management_demo" : "rafiqul4b",
      email: isManagerOrAdmin
        ? "manager@shaplanibash.demo"
        : "rafiqul.4b@shaplanibash.demo",
      fullName:
        roleForScenario === "admin"
          ? "Committee Admin"
          : roleForScenario === "manager"
          ? "Building Manager"
          : "Rafiqul Alam",
      phone: "01700000002",
      role: roleForScenario,
      flatId: isManagerOrAdmin ? "OFFICE" : "4B",
      emailVerified: true,
      mustChangePassword: false,
      profileCompleted: true,
      activeBuildingId: SYNTHETIC_BUILDING_ID,
      memberships: { [SYNTHETIC_BUILDING_ID]: membership },
      createdAt: baseMs - 30 * DAY_MS,
      updatedAt: baseMs,
    };
    const user = {
      uid: activeUid,
      email: profile.email,
      displayName: profile.fullName,
      emailVerified: true,
      getIdToken: async () => "synthetic-dev-token",
    } as unknown as User;

    return {
      user,
      profile,
      loading: false,
      isEmailVerified: true,
      activeBuildingId: SYNTHETIC_BUILDING_ID,
      activeMembership: membership,
      switchBuilding: async () => {},
      refreshProfile: async () => profile,
      reloadUser: async () => true,
      logout: async () => {},
    };
  }, [activeUid, isManagerOrAdmin, roleForScenario, baseMs]);

  const [threads, setThreads] = useState<FeedbackThread[]>(() => [
    {
      id: "ticket_BC-1042",
      buildingId: SYNTHETIC_BUILDING_ID,
      conversationType: "ticket",
      ticketId: "BC-1042",
      ticketTitle: "Kitchen tap leak",
      ticketStatus: scenario === "work_done" ? "work_done" : "awaiting_verification",
      ticketScope: "flat",
      ticketCreatedAt: baseMs - 3600_000,
      flatNumber: "4F",
      residentUid: "synth_owner_4b",
      participantUids: ["synth_owner_4b"],
      createdByUid: "synth_owner_4b",
      createdByName: "Resident 4F",
      createdByRole: "owner",
      category: "repair_ticket",
      subject: "Kitchen tap leak",
      status: "open",
      lastMessage: "We will check it again this afternoon.",
      lastMessageAt: baseMs + 20 * 60_000,
      lastSenderUid: "synth_manager",
      lastSenderRole: "manager",
      unreadByAdmin: true,
      unreadByResident: true,
      readAtByUid: { synth_manager: baseMs + 20 * 60_000 } as Record<string, number>,
      createdAt: baseMs - 3600_000,
      updatedAt: baseMs + 20 * 60_000,
    },
    {
      id: "ticket_BC-1039",
      buildingId: SYNTHETIC_BUILDING_ID,
      conversationType: "ticket",
      ticketId: "BC-1039",
      ticketTitle: "Lift problem",
      ticketStatus: "in_progress",
      ticketScope: "common",
      ticketCreatedAt: baseMs - DAY_MS,
      flatNumber: "COMMON",
      residentUid: "synth_owner_4b",
      participantUids: ["synth_owner_4b"],
      createdByUid: "synth_owner_4b",
      createdByName: "Resident 4B",
      createdByRole: "owner",
      category: "repair_ticket",
      subject: "Lift problem",
      status: "open",
      lastMessage: "Please check again",
      lastMessageAt: baseMs - 2 * 3600_000,
      lastSenderUid: "synth_owner_4b",
      lastSenderRole: "owner",
      unreadByAdmin: true,
      unreadByResident: false,
      readAtByUid: { synth_owner_4b: baseMs - 2 * 3600_000 } as Record<string, number>,
      createdAt: baseMs - DAY_MS,
      updatedAt: baseMs - 2 * 3600_000,
    },
    {
      id: "ticket_BC-1031",
      buildingId: SYNTHETIC_BUILDING_ID,
      conversationType: "ticket",
      ticketId: "BC-1031",
      ticketTitle: "Electrical repair",
      ticketStatus: "completed",
      ticketScope: "flat",
      ticketCreatedAt: baseMs - 2 * DAY_MS,
      flatNumber: "3B",
      residentUid: "synth_owner_3b",
      participantUids: ["synth_owner_3b"],
      createdByUid: "synth_owner_3b",
      createdByName: "Resident 3B",
      createdByRole: "owner",
      category: "repair_ticket",
      subject: "Electrical repair",
      status: "resolved",
      lastMessage: "Thank you",
      lastMessageAt: baseMs - DAY_MS,
      lastSenderUid: "synth_owner_3b",
      lastSenderRole: "owner",
      unreadByAdmin: false,
      unreadByResident: false,
      readAtByUid: {
        synth_manager: baseMs - DAY_MS,
        synth_admin: baseMs - DAY_MS,
      } as Record<string, number>,
      createdAt: baseMs - 2 * DAY_MS,
      updatedAt: baseMs - DAY_MS,
    },
  ]);

  const [selectedThreadId, setSelectedThreadId] = useState<string | null>(
    "ticket_BC-1042"
  );
  const [searchQuery, setSearchQuery] = useState("");
  const [filterChip, setFilterChip] = useState<"all" | "ticket" | "open" | "resolved">("all");
  const [showOtp, setShowOtp] = useState(false);
  const [chatOpen, setChatOpen] = useState(true);
  const [prefillText, setPrefillText] = useState("");
  const [focusNonce, setFocusNonce] = useState(0);

  const [messagesByThread, setMessagesByThread] = useState<
    Record<string, FeedbackMessage[]>
  >(() => {
    const initialMsgs: FeedbackMessage[] = [
      {
        id: "m_1",
        clientMessageId: "m_1",
        threadId: "ticket_BC-1042",
        senderUid: "synth_manager",
        senderName: "Kamrul Islam",
        senderRole: "manager",
        text: "The repair has been completed. Please check the tap.",
        createdAt: baseMs,
        localStatus: "sent",
      },
      {
        id: "m_2",
        clientMessageId: "m_2",
        threadId: "ticket_BC-1042",
        senderUid: "synth_owner_4b",
        senderName: "Rafiqul Alam",
        senderRole: "owner",
        text: "Water is still leaking. Could you please arrange another visit?",
        createdAt: baseMs + 17 * 60_000,
        localStatus: "sent",
      },
      {
        id: "m_3",
        clientMessageId: "m_3",
        threadId: "ticket_BC-1042",
        senderUid: "synth_manager",
        senderName: "Kamrul Islam",
        senderRole: "manager",
        text: "We will check it again this afternoon.",
        createdAt: baseMs + 20 * 60_000,
        localStatus: "sent",
      },
    ];

    if (scenario === "failed") {
      initialMsgs.push({
        id: "m_failed_local",
        clientMessageId: "m_failed_local",
        threadId: "ticket_BC-1042",
        senderUid: activeUid,
        senderName: "Rafiqul Alam",
        senderRole: roleForScenario,
        text: "Please call before coming upstairs.",
        createdAt: baseMs + 25 * 60_000,
        localStatus: "failed",
      });
    }

    return {
      "ticket_BC-1042":
        scenario === "empty" || scenario === "loading" ? [] : initialMsgs,
      "ticket_BC-1039": [
        {
          id: "m_lift_1",
          clientMessageId: "m_lift_1",
          threadId: "ticket_BC-1039",
          senderUid: "synth_owner_4b",
          senderName: "Rafiqul Alam",
          senderRole: "owner",
          text: "Please check again",
          createdAt: baseMs - 2 * 3600_000,
          localStatus: "sent",
        },
      ],
      "ticket_BC-1031": [
        {
          id: "m_closed_1",
          clientMessageId: "m_closed_1",
          threadId: "ticket_BC-1031",
          senderUid: "synth_manager",
          senderName: "Kamrul Islam",
          senderRole: "manager",
          text: "Main breaker replaced and verified under Flat 3B.",
          createdAt: baseMs - DAY_MS - 3600_000,
          localStatus: "sent",
        },
        {
          id: "m_closed_2",
          clientMessageId: "m_closed_2",
          threadId: "ticket_BC-1031",
          senderUid: "synth_owner_3b",
          senderName: "Resident 3B",
          senderRole: "owner",
          text: "Thank you",
          createdAt: baseMs - DAY_MS,
          localStatus: "sent",
        },
      ],
    };
  });

  const handleSyntheticSend = async (text: string) => {
    const tid =
      scenario === "closed"
        ? "ticket_BC-1031"
        : selectedThreadId || "ticket_BC-1042";
    const id = `m_${Date.now()}`;
    const nextMsg: FeedbackMessage = {
      id,
      clientMessageId: id,
      threadId: tid,
      senderUid: activeUid,
      senderName: authValue.profile.fullName,
      senderRole: roleForScenario,
      text: text.trim(),
      createdAt: Date.now(),
      localStatus: "sent",
    };

    setMessagesByThread((prev) => ({
      ...prev,
      [tid]: [...(prev[tid] || []), nextMsg],
    }));
    setThreads((prev) =>
      prev.map((t) =>
        t.id === tid
          ? {
              ...t,
              lastMessage: text.trim(),
              lastMessageAt: nextMsg.createdAt,
              lastSenderUid: activeUid,
              status: "open",
            }
          : t
      )
    );
  };

  const handleSyntheticRetry = async (failedMsg: FeedbackMessage) => {
    const tid = failedMsg.threadId || "ticket_BC-1042";
    setMessagesByThread((prev) => ({
      ...prev,
      [tid]: (prev[tid] || []).map((m) =>
        m.id === failedMsg.id ? { ...m, localStatus: "sent" } : m
      ),
    }));
  };

  const workspaceValue = useMemo(
    () => ({
      rawTickets: [],
      visibleTickets: [],
      notices: [],
      adjustments: [],
      pendingRequestsCount: 0,
      unreadNoticesCount: 0,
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

  const visibleInboxThreads = useMemo(() => {
    const scoped =
      scenario === "resident_inbox"
        ? threads.filter((t) => t.createdByUid === "synth_owner_4b")
        : threads;
    const q = searchQuery.trim().toLowerCase();
    return scoped.filter((t) => {
      if (filterChip === "open" && t.status !== "open") return false;
      if (filterChip === "resolved" && t.status !== "resolved") return false;
      if (!q) return true;
      return `${t.subject} ${t.flatNumber} ${t.lastMessage}`
        .toLowerCase()
        .includes(q);
    });
  }, [threads, scenario, searchQuery, filterChip]);

  const unreadCount = useMemo(
    () =>
      visibleInboxThreads.filter((t) =>
        isFeedbackThreadUnreadForUser(t, activeUid, isManagerOrAdmin)
      ).length,
    [visibleInboxThreads, activeUid, isManagerOrAdmin]
  );

  const activeThread =
    visibleInboxThreads.find((t) => t.id === selectedThreadId) ||
    visibleInboxThreads[0] ||
    null;

  const isInboxScenario =
    scenario === "manager_inbox" ||
    scenario === "admin_inbox" ||
    scenario === "resident_inbox";

  const detailThreadId =
    scenario === "closed" ? "ticket_BC-1031" : "ticket_BC-1042";
  const detailMessages = messagesByThread[detailThreadId] || [];

  return (
    <AuthContext.Provider value={authValue}>
      <WorkspaceDataContext.Provider value={workspaceValue}>
        <AppShell
          title={isInboxScenario ? copy.inboxTitle : "Repair Details — Kitchen tap leak"}
          subtitle={
            isInboxScenario
              ? copy.inboxSubtitle
              : scenario === "closed"
              ? "Flat 3B • Repair #BC-1031 • Locked Record"
              : "Flat 4F • Repair #BC-1042 • Synthetic Preview"
          }
        >
          {isInboxScenario ? (
            <div
              data-testid="dev-ticket-chat-inbox"
              className="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:h-[640px]"
            >
              {/* Left Directory */}
              <section
                className={`${
                  selectedThreadId ? "hidden lg:flex" : "flex"
                } lg:col-span-5 xl:col-span-4 flex-col rounded-2xl border border-outline-variant bg-surface-container-low overflow-hidden`}
              >
                <div className="p-4 border-b border-outline-variant bg-surface-container-lowest space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <MessagesSquare className="w-4 h-4 text-primary shrink-0" />
                      <h2 className="text-base font-bold text-on-surface truncate">
                        {copy.repairConversationTitle}
                      </h2>
                    </div>
                    <span className="px-2.5 py-0.5 rounded-pill text-xs font-semibold bg-primary-container text-on-primary-container tabular-nums">
                      {copy.unreadBadge(unreadCount || 2)}
                    </span>
                  </div>

                  <div className="relative">
                    <Search className="w-4 h-4 text-on-surface-variant absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="search"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder={copy.searchPlaceholder}
                      className="w-full min-h-[44px] pl-9 pr-3 rounded-xl border border-outline-variant bg-background text-sm text-on-surface focus:outline-none focus:ring-2 focus:ring-focus-ring"
                    />
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {(
                      [
                        { key: "all", label: copy.filterAll },
                        { key: "ticket", label: copy.filterTicketChats },
                        { key: "open", label: copy.filterOpen },
                        { key: "resolved", label: copy.filterResolved },
                      ] as const
                    ).map((chip) => (
                      <button
                        key={chip.key}
                        type="button"
                        onClick={() => setFilterChip(chip.key)}
                        className={`min-h-[38px] px-3 rounded-pill text-xs font-semibold border transition-colors ${
                          filterChip === chip.key
                            ? "bg-primary border-primary text-on-primary"
                            : "bg-surface-container-low border-outline-variant text-on-surface-variant"
                        }`}
                      >
                        {chip.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex-1 overflow-y-auto p-3 space-y-2">
                  {visibleInboxThreads.map((t) => {
                    const active = activeThread?.id === t.id;
                    const unread = isFeedbackThreadUnreadForUser(
                      t,
                      activeUid,
                      isManagerOrAdmin
                    );
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => setSelectedThreadId(t.id)}
                        className={`w-full text-left p-3.5 rounded-xl border transition-colors flex flex-col gap-1 ${
                          active
                            ? "bg-secondary-container border-primary/30 text-on-secondary-container"
                            : "bg-surface-container-lowest border-outline-variant text-on-surface"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="flex items-center gap-2 font-semibold text-sm truncate">
                            {unread && (
                              <span className="w-2 h-2 rounded-full bg-primary shrink-0" />
                            )}
                            <span className="truncate">{t.subject}</span>
                          </span>
                        </div>
                        <span className="text-xs text-on-surface-variant">
                          {t.flatNumber === "COMMON"
                            ? copy.commonAreaLabel
                            : `Flat ${t.flatNumber}`}
                        </span>
                        <span className="text-xs text-on-surface-variant line-clamp-1">
                          {t.lastMessage}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </section>

              {/* Right Chat Pane */}
              <section
                className={`${
                  selectedThreadId ? "flex" : "hidden lg:flex"
                } lg:col-span-7 xl:col-span-8 flex-col rounded-2xl border border-outline-variant bg-surface-container-lowest overflow-hidden`}
              >
                {activeThread && (
                  <>
                    <div className="p-4 border-b border-outline-variant flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-start gap-2.5 min-w-0">
                        <button
                          type="button"
                          onClick={() => setSelectedThreadId(null)}
                          className="lg:hidden min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl border border-outline-variant"
                          aria-label="Back"
                        >
                          <ArrowLeft className="w-4 h-4" />
                        </button>
                        <div className="space-y-1 min-w-0">
                          <h3 className="text-lg font-bold text-on-surface">
                            {activeThread.ticketTitle || activeThread.subject}
                          </h3>
                          <div className="flex flex-wrap items-center gap-2 text-xs text-on-surface-variant">
                            <span>
                              {activeThread.flatNumber === "COMMON"
                                ? copy.commonAreaLabel
                                : `Flat ${activeThread.flatNumber}`}{" "}
                              · {copy.ticketRefLabel(activeThread.ticketId || "BC-1042")}
                            </span>
                            <StatusBadge
                              status={activeThread.ticketStatus || "awaiting_verification"}
                              isLocked={activeThread.ticketStatus === "completed"}
                              label={
                                activeThread.ticketStatus === "awaiting_verification"
                                  ? "Ready for review"
                                  : undefined
                              }
                            />
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <a
                          href="#repair-details"
                          className="min-h-[44px] px-3.5 rounded-xl border border-outline-variant bg-surface-container-low text-primary text-xs font-semibold inline-flex items-center gap-1.5"
                        >
                          <span>{copy.viewRepairCta}</span>
                          <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                        {isManagerOrAdmin && (
                          <button
                            type="button"
                            onClick={() =>
                              setThreads((prev) =>
                                prev.map((t) =>
                                  t.id === activeThread.id
                                    ? {
                                        ...t,
                                        status: t.status === "open" ? "resolved" : "open",
                                      }
                                    : t
                                )
                              )
                            }
                            className="min-h-[44px] px-3.5 rounded-xl border border-outline-variant bg-surface-container-low text-on-surface text-xs font-semibold inline-flex items-center gap-1.5"
                          >
                            {activeThread.status === "open" ? (
                              <CheckCircle2 className="w-4 h-4 text-primary" />
                            ) : (
                              <RotateCcw className="w-4 h-4" />
                            )}
                            <span>
                              {activeThread.status === "open"
                                ? copy.markResolvedCta
                                : copy.reopenCta}
                            </span>
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="flex-1 p-4 min-h-0 flex flex-col">
                      <TicketConversationPanel
                        messages={messagesByThread[activeThread.id] || []}
                        currentUid={activeUid}
                        lang={lang}
                        easyMode={easyMode}
                        maxHeightClass="h-full min-h-[380px]"
                        onSend={handleSyntheticSend}
                        onRetry={handleSyntheticRetry}
                      />
                    </div>
                  </>
                )}
              </section>
            </div>
          ) : (
            <div
              data-testid="dev-ticket-chat-detail"
              className="max-w-2xl mx-auto space-y-5"
            >
              {/* Repair Overview Card */}
              <section className="oe-card p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="px-2.5 py-1 rounded-pill bg-secondary-container text-on-secondary-container text-xs font-bold font-mono">
                      {scenario === "closed" ? "Flat 3B" : "Flat 4F"}
                    </span>
                    <StatusBadge
                      status={
                        scenario === "closed"
                          ? "completed"
                          : scenario === "work_done"
                          ? "work_done"
                          : "in_progress"
                      }
                      isLocked={scenario === "closed"}
                    />
                  </div>
                  <span
                    data-testid="ticket-immutable-status"
                    className="text-xs font-mono text-on-surface-variant"
                  >
                    {scenario === "closed" ? "Locked" : "Open / Active"}
                  </span>
                </div>
                <h2 className="text-lg font-bold text-on-surface">
                  {scenario === "closed" ? "Electrical repair" : "Kitchen tap leak"}
                </h2>
                <p className="text-sm text-on-surface-variant">
                  {scenario === "closed"
                    ? "Main breaker replaced and verified."
                    : "Tap cartridge leaking intermittently after initial tighten."}
                </p>
              </section>

              {/* Work Done Resident Decision Flow */}
              {scenario === "work_done" && (
                <section className="oe-card p-5 space-y-3">
                  <h3 className="text-base font-bold text-on-surface">
                    {copy.workDoneQuestionTitle}
                  </h3>
                  <p className="text-xs text-on-surface-variant leading-relaxed">
                    {copy.workDoneQuestionHint}
                  </p>
                  <div className="grid grid-cols-1 gap-2.5">
                    <button
                      type="button"
                      onClick={() => setShowOtp(true)}
                      className={`w-full ${
                        easyMode ? "min-h-[72px] text-base" : "min-h-[56px] text-sm"
                      } px-4 rounded-xl bg-primary hover:bg-primary-hover text-on-primary font-semibold inline-flex items-center justify-center gap-2`}
                    >
                      <CheckCircle2 className="w-4 h-4 shrink-0" />
                      <span>{copy.problemResolvedCta}</span>
                    </button>
                    <button
                      type="button"
                      data-testid="problem-not-fixed-btn"
                      onClick={() => {
                        setChatOpen(true);
                        setPrefillText(copy.problemNotFixedPrefill);
                        setFocusNonce((n) => n + 1);
                      }}
                      className={`w-full ${
                        easyMode ? "min-h-[72px] text-base" : "min-h-[56px] text-sm"
                      } px-4 rounded-xl border border-warning/40 bg-warning-container text-on-warning-container font-semibold inline-flex items-center justify-center gap-2`}
                    >
                      <AlertTriangle className="w-4 h-4 shrink-0" />
                      <span>{copy.problemNotFixedCta}</span>
                    </button>
                  </div>

                  {showOtp && (
                    <div
                      data-testid="revealed-otp-panel"
                      className="p-4 rounded-xl border border-primary/30 bg-primary-container/50 text-center space-y-1.5"
                    >
                      <div className="text-xs font-bold text-primary inline-flex items-center gap-1.5">
                        <KeyRound className="w-4 h-4" />
                        <span>4-Digit Confirmation OTP</span>
                      </div>
                      <div className="font-mono text-2xl font-extrabold tracking-[0.35em] text-on-surface">
                        4 8 2 9
                      </div>
                    </div>
                  )}
                </section>
              )}

              {/* Embedded Repair Conversation Section */}
              <section className="oe-card p-5 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <MessageCircle className="w-4 h-4 text-primary" />
                    <h3 className="text-base font-bold text-on-surface">
                      {copy.repairConversationTitle}
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => setChatOpen((prev) => !prev)}
                    className="min-h-[44px] px-3.5 rounded-xl border border-outline-variant bg-surface-container-low text-xs font-semibold text-on-surface"
                  >
                    {chatOpen ? copy.hideConversationCta : copy.openConversationCta}
                  </button>
                </div>

                {scenario === "closed" && (
                  <div className="p-3 rounded-xl border border-outline-variant bg-surface-container-low flex items-start gap-2 text-xs text-on-surface-variant">
                    <Lock className="w-4 h-4 text-primary shrink-0 mt-0.5" />
                    <span>{copy.lockedRecordChatNotice}</span>
                  </div>
                )}

                {chatOpen && (
                  <TicketConversationPanel
                    messages={detailMessages}
                    currentUid={activeUid}
                    lang={lang}
                    easyMode={easyMode}
                    loading={scenario === "loading"}
                    error={
                      scenario === "failed"
                        ? "Network unavailable while sending your message."
                        : null
                    }
                    prefillText={prefillText}
                    focusNonce={focusNonce}
                    onSend={handleSyntheticSend}
                    onRetry={handleSyntheticRetry}
                  />
                )}
              </section>
            </div>
          )}
        </AppShell>
      </WorkspaceDataContext.Provider>
    </AuthContext.Provider>
  );
}
