"use client";

import React, { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  collection,
  doc,
  setDoc,
} from "firebase/firestore";
import { db } from "@/lib/firebase";
import { getAssignedFlats, useAuth } from "@/context/AuthContext";
import { usePreferences } from "@/context/PreferencesContext";
import { useToast } from "@/components/ToastProvider";
import AppShell from "@/components/AppShell";
import { StatusBadge } from "@/components/Badges";
import TicketConversationPanel from "@/components/messaging/TicketConversationPanel";
import AccessibleDialog, {
  DialogCloseButton,
} from "@/components/ui/AccessibleDialog";
import Button from "@/components/ui/Button";
import EmptyStateCard from "@/components/ui/EmptyStateCard";
import FormField, {
  oeInputClass,
  oeSelectClass,
  oeTextareaClass,
} from "@/components/ui/FormField";
import { useTicketConversation } from "@/hooks/useTicketConversation";
import { getRoleFlags } from "@/lib/rbac";
import { toLocaleDigits } from "@/lib/formatters";
import { isTicketConversationsEnabled } from "@/lib/featureFlags";
import { getTicketConversationCopy } from "@/lib/ticketConversationCopy";
import {
  DEFAULT_CHAT_PAGE_SIZE,
  getTicketConversationId,
  isFeedbackThreadUnreadForUser,
  normalizeFeedbackRole,
} from "@/lib/ticketConversationPolicy";
import {
  ensureTicketConversation,
  markGeneralThreadRead,
  mergeMessagesWithOptimistic,
  subscribeConversationMessages,
  subscribeScopedFeedbackThreads,
  updateThreadResolutionStatus,
} from "@/lib/ticketConversationClient";
import type {
  FeedbackCategory,
  FeedbackMessage,
  FeedbackThread,
  FeedbackThreadStatus,
} from "@/types/feedback";
import {
  ArrowLeft,
  CheckCircle2,
  ExternalLink,
  Loader2,
  MessageSquarePlus,
  MessagesSquare,
  RotateCcw,
  Search,
} from "lucide-react";

type ThreadFilter = "all" | "ticket" | "general" | "open" | "resolved";

const GENERAL_CATEGORY_OPTIONS: Array<{
  value: FeedbackCategory;
  labelEn: string;
  labelBn: string;
  badgeClass: string;
}> = [
  {
    value: "future_issue",
    labelEn: "Future Issue",
    labelBn: "সম্ভাব্য সমস্যা",
    badgeClass:
      "bg-warning-container text-on-warning-container border-warning/25",
  },
  {
    value: "feedback",
    labelEn: "Feedback / Suggestion",
    labelBn: "মতামত / পরামর্শ",
    badgeClass:
      "bg-primary-container text-on-primary-container border-primary/25",
  },
  {
    value: "billing",
    labelEn: "Billing Question",
    labelBn: "বিল সংক্রান্ত প্রশ্ন",
    badgeClass:
      "bg-tertiary-container text-on-tertiary-container border-tertiary/25",
  },
  {
    value: "general",
    labelEn: "General",
    labelBn: "সাধারণ",
    badgeClass:
      "bg-surface-container-low text-on-surface-variant border-outline-variant",
  },
];

function getCategoryMeta(category: FeedbackCategory) {
  return (
    GENERAL_CATEGORY_OPTIONS.find((item) => item.value === category) ||
    GENERAL_CATEGORY_OPTIONS[3]
  );
}

function formatChatTimestamp(ms: number, lang: "en" | "bn"): string {
  if (!ms) return "";
  const d = new Date(ms);
  const now = new Date();
  const sameDay =
    d.getFullYear() === now.getFullYear() &&
    d.getMonth() === now.getMonth() &&
    d.getDate() === now.getDate();

  const locale = lang === "bn" ? "bn-BD" : "en-US";
  const raw = sameDay
    ? d.toLocaleTimeString(locale, { hour: "numeric", minute: "2-digit" })
    : d.toLocaleDateString(locale, {
        day: "numeric",
        month: "short",
      });

  return toLocaleDigits(raw, lang);
}

function formatUnitChip(
  thread: FeedbackThread,
  commonLabel: string,
  lang: "en" | "bn"
): string {
  const flat = thread.flatNumber?.trim();
  const isCommon =
    thread.ticketScope === "common" ||
    flat?.toUpperCase() === "COMMON" ||
    flat?.toUpperCase() === "COMMON AREA";
  if (isCommon) return commonLabel;
  if (!flat) return "";
  return lang === "bn" ? `ফ্ল্যাট ${flat}` : `Flat ${flat}`;
}

function FeedbackInboxContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const deepLinkTicketId = searchParams.get("ticketId")?.trim() || "";

  const {
    user,
    profile,
    activeBuildingId,
    activeMembership,
    loading: authLoading,
    isEmailVerified,
  } = useAuth();
  const { lang, easyMode } = usePreferences();
  const { toast } = useToast();
  const copy = useMemo(() => getTicketConversationCopy(lang), [lang]);
  const ticketChatEnabled = isTicketConversationsEnabled();

  const { isManagerOrAdmin, normalizedRole } = getRoleFlags(
    activeMembership?.role || profile?.role,
    activeMembership?.isFoundingOwner
  );
  const canStartNewFeedback =
    normalizedRole === "owner" || normalizedRole === "tenant";

  const assignedFlats = useMemo(
    () =>
      getAssignedFlats(
        activeMembership || (profile?.flatId ? { flatId: profile.flatId } : null)
      ),
    [activeMembership, profile?.flatId]
  );

  const [threads, setThreads] = useState<FeedbackThread[]>([]);
  const [threadsLoading, setThreadsLoading] = useState(true);
  const [filter, setFilter] = useState<ThreadFilter>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedThreadId, setSelectedThreadId] = useState<string | null>(null);

  // General-thread message stream + optimistic send/retry state
  const [generalMessages, setGeneralMessages] = useState<FeedbackMessage[]>([]);
  const [generalOptimistic, setGeneralOptimistic] = useState<FeedbackMessage[]>([]);
  const [generalLoading, setGeneralLoading] = useState(false);
  const [generalHasMore, setGeneralHasMore] = useState(false);
  const [generalPageSize, setGeneralPageSize] = useState(DEFAULT_CHAT_PAGE_SIZE);
  const [generalError, setGeneralError] = useState<string | null>(null);
  const [updatingStatus, setUpdatingStatus] = useState(false);

  // New general feedback modal state
  const [showNewModal, setShowNewModal] = useState(false);
  const [newCategory, setNewCategory] =
    useState<FeedbackCategory>("future_issue");
  const [newFlat, setNewFlat] = useState<string>("");
  const [newSubject, setNewSubject] = useState("");
  const [newFirstMessage, setNewFirstMessage] = useState("");
  const [creatingThread, setCreatingThread] = useState(false);

  const ensuredDeepLinkRef = useRef<string>("");

  useEffect(() => {
    if (!authLoading) {
      if (!user) router.push("/login");
      else if (!isEmailVerified) router.push("/verify-email");
      else if (profile?.mustChangePassword) router.push("/complete-profile");
      else if (!activeMembership || activeMembership.status !== "approved") {
        router.push("/onboarding");
      }
    }
  }, [
    user,
    profile?.mustChangePassword,
    authLoading,
    isEmailVerified,
    activeMembership,
    router,
  ]);

  useEffect(() => {
    if (showNewModal) {
      setNewFlat(assignedFlats[0] || "General");
    }
  }, [showNewModal, assignedFlats]);

  useEffect(() => {
    if (!showNewModal) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setShowNewModal(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [showNewModal]);

  // Scoped real-time thread inbox subscription
  useEffect(() => {
    if (
      !user ||
      !activeBuildingId ||
      !activeMembership ||
      activeMembership.status !== "approved"
    ) {
      setThreads([]);
      setThreadsLoading(false);
      return;
    }

    setThreadsLoading(true);
    const unsub = subscribeScopedFeedbackThreads({
      db,
      buildingId: activeBuildingId,
      uid: user.uid,
      isManagerOrAdmin,
      membership: activeMembership,
      onThreads: (list) => {
        const visible = ticketChatEnabled
          ? list
          : list.filter((t) => t.conversationType !== "ticket");
        setThreads(visible);
        setThreadsLoading(false);
      },
      onError: (err) => {
        console.error("[Feedback] Thread listener failed:", err);
        setThreadsLoading(false);
        toast.error(
          lang === "bn"
            ? "কথোপকথনের তালিকা লোড করা যায়নি।"
            : "Could not load conversations."
        );
      },
    });

    return () => unsub();
  }, [
    user,
    activeBuildingId,
    activeMembership,
    isManagerOrAdmin,
    ticketChatEnabled,
    lang,
    toast,
  ]);

  // Deep-link `/feedback?ticketId=<id>` support: select & initialize ticket thread on demand
  useEffect(() => {
    if (!ticketChatEnabled || !deepLinkTicketId || !user) return;
    const expectedId = getTicketConversationId(deepLinkTicketId);
    setSelectedThreadId(expectedId);

    if (ensuredDeepLinkRef.current === deepLinkTicketId) return;
    ensuredDeepLinkRef.current = deepLinkTicketId;

    user
      .getIdToken()
      .then((token) => ensureTicketConversation(token, deepLinkTicketId))
      .catch((err) => {
        console.warn("[Feedback] Could not pre-open ticket thread:", err);
      });
  }, [ticketChatEnabled, deepLinkTicketId, user]);

  const selectedThread = useMemo(
    () => threads.find((t) => t.id === selectedThreadId) || null,
    [threads, selectedThreadId]
  );

  const isSelectedTicketThread =
    selectedThread?.conversationType === "ticket" &&
    Boolean(selectedThread.ticketId);

  const activeTicketIdForHook = isSelectedTicketThread
    ? selectedThread?.ticketId || null
    : ticketChatEnabled && deepLinkTicketId && selectedThreadId === getTicketConversationId(deepLinkTicketId)
    ? deepLinkTicketId
    : null;

  const ticketChat = useTicketConversation({
    ticketId: activeTicketIdForHook,
    enabled: ticketChatEnabled && Boolean(activeTicketIdForHook),
    isOpen: Boolean(activeTicketIdForHook),
  });

  // General thread real-time message subscription + read sync
  useEffect(() => {
    if (!selectedThread?.id || isSelectedTicketThread) {
      setGeneralMessages([]);
      setGeneralOptimistic([]);
      setGeneralLoading(false);
      setGeneralHasMore(false);
      setGeneralError(null);
      return;
    }

    setGeneralOptimistic([]);
    setGeneralLoading(true);
    setGeneralPageSize(DEFAULT_CHAT_PAGE_SIZE);
    return undefined;
  }, [selectedThread?.id, isSelectedTicketThread]);

  useEffect(() => {
    if (!selectedThread?.id || isSelectedTicketThread) return;
    const unsub = subscribeConversationMessages({
      db,
      threadId: selectedThread.id,
      pageSize: generalPageSize,
      onMessages: (msgs) => {
        setGeneralMessages(msgs);
        setGeneralLoading(false);
      },
      onHasMore: (more) => setGeneralHasMore(more),
      onError: (err) => {
        setGeneralError(err.message);
        setGeneralLoading(false);
      },
    });
    return () => unsub();
  }, [selectedThread?.id, isSelectedTicketThread, generalPageSize]);

  useEffect(() => {
    if (!selectedThread?.id || isSelectedTicketThread || !user?.uid) return;
    if (!isFeedbackThreadUnreadForUser(selectedThread, user.uid, isManagerOrAdmin)) {
      return;
    }
    markGeneralThreadRead({
      db,
      threadId: selectedThread.id,
      uid: user.uid,
      isManagerOrAdmin,
    }).catch((err) => {
      console.error("[Feedback] Failed to mark general thread read:", err);
    });
  }, [selectedThread, isSelectedTicketThread, user?.uid, isManagerOrAdmin]);

  const counts = useMemo(() => {
    let ticket = 0;
    let general = 0;
    let open = 0;
    let resolved = 0;
    let unread = 0;

    for (const t of threads) {
      if (t.conversationType === "ticket") ticket += 1;
      else general += 1;
      if (t.status === "open") open += 1;
      else resolved += 1;
      if (user?.uid && isFeedbackThreadUnreadForUser(t, user.uid, isManagerOrAdmin)) {
        unread += 1;
      }
    }
    return {
      all: threads.length,
      ticket,
      general,
      open,
      resolved,
      unread,
    };
  }, [threads, user?.uid, isManagerOrAdmin]);

  const filteredThreads = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return threads.filter((t) => {
      if (filter === "ticket" && t.conversationType !== "ticket") return false;
      if (filter === "general" && t.conversationType === "ticket") return false;
      if (filter === "open" && t.status !== "open") return false;
      if (filter === "resolved" && t.status !== "resolved") return false;

      if (!q) return true;
      const haystack = `${t.subject} ${t.ticketTitle || ""} ${t.flatNumber} ${t.lastMessage} ${t.createdByName}`.toLowerCase();
      return haystack.includes(q);
    });
  }, [threads, filter, searchQuery]);

  const callerDisplayName =
    profile?.fullName ||
    user?.displayName ||
    profile?.username ||
    user?.email ||
    "Resident";

  const handleCreateGeneralThread = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !activeBuildingId) return;

    const cleanSubject = newSubject.trim();
    const cleanText = newFirstMessage.trim();
    if (!cleanSubject || !cleanText) {
      toast.error(
        lang === "bn"
          ? "বিষয় এবং প্রথম বার্তা লিখুন।"
          : "Please enter a subject and message."
      );
      return;
    }

    setCreatingThread(true);
    try {
      const now = Date.now();
      const threadRef = doc(collection(db, "feedback_threads"));
      const msgRef = doc(
        collection(db, "feedback_threads", threadRef.id, "messages")
      );
      const flatLabel =
        newFlat.trim() ||
        (assignedFlats.length > 0 ? assignedFlats.join(", ") : "General");
      const senderRole = normalizeFeedbackRole(normalizedRole);

      const threadPayload: FeedbackThread = {
        id: threadRef.id,
        buildingId: activeBuildingId,
        conversationType: "general",
        flatNumber: flatLabel,
        createdByUid: user.uid,
        createdByName: callerDisplayName,
        createdByRole: senderRole,
        category: newCategory,
        subject: cleanSubject,
        status: "open",
        lastMessage: cleanText,
        lastMessageAt: now,
        lastSenderUid: user.uid,
        lastSenderRole: senderRole,
        unreadByAdmin: !isManagerOrAdmin,
        unreadByResident: false,
        readAtByUid: { [user.uid]: now },
        createdAt: now,
        updatedAt: now,
      };

      const msgPayload: FeedbackMessage = {
        id: msgRef.id,
        senderUid: user.uid,
        senderName: callerDisplayName,
        senderRole,
        text: cleanText,
        createdAt: now,
      };

      await setDoc(threadRef, threadPayload);
      await setDoc(msgRef, msgPayload);

      setShowNewModal(false);
      setNewSubject("");
      setNewFirstMessage("");
      setNewCategory("future_issue");
      setSelectedThreadId(threadRef.id);
      toast.success(
        lang === "bn" ? "আপনার বার্তা পাঠানো হয়েছে।" : "Conversation started."
      );
    } catch (err) {
      console.error("[Feedback] Create thread failed:", err);
      toast.error(
        lang === "bn"
          ? "বার্তা পাঠানো যায়নি। আবার চেষ্টা করুন।"
          : "Failed to start conversation."
      );
    } finally {
      setCreatingThread(false);
    }
  };

  const sendGeneralWithOptimistic = useCallback(
    async (text: string, existingClientMessageId?: string) => {
      if (!user || !selectedThread || isSelectedTicketThread) return;
      const cleanText = text.trim();
      if (!cleanText) return;

      const clientMessageId =
        existingClientMessageId ||
        `gen_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
      const now = Date.now();
      const senderRole = normalizeFeedbackRole(normalizedRole);

      const optimisticMsg: FeedbackMessage = {
        id: clientMessageId,
        clientMessageId,
        senderUid: user.uid,
        senderName: callerDisplayName,
        senderRole,
        text: cleanText,
        createdAt: now,
        localStatus: "sending",
      };

      setGeneralError(null);
      setGeneralOptimistic((prev) => [
        ...prev.filter((m) => m.clientMessageId !== clientMessageId),
        optimisticMsg,
      ]);

      try {
        const msgRef = doc(
          collection(db, "feedback_threads", selectedThread.id, "messages")
        );

        await setDoc(msgRef, {
          id: msgRef.id,
          clientMessageId,
          senderUid: user.uid,
          senderName: callerDisplayName,
          senderRole,
          text: cleanText,
          createdAt: now,
        });

        const nextStatus: FeedbackThreadStatus =
          !isManagerOrAdmin && selectedThread.status === "resolved"
            ? "open"
            : selectedThread.status;

        const { updateDoc } = await import("firebase/firestore");
        await updateDoc(doc(db, "feedback_threads", selectedThread.id), {
          status: nextStatus,
          lastMessage: cleanText.slice(0, 180),
          lastMessageAt: now,
          lastSenderUid: user.uid,
          lastSenderRole: senderRole,
          unreadByAdmin: !isManagerOrAdmin,
          unreadByResident: isManagerOrAdmin,
          [`readAtByUid.${user.uid}`]: now,
          updatedAt: now,
        });

        setGeneralOptimistic((prev) =>
          prev.filter((m) => m.clientMessageId !== clientMessageId)
        );
      } catch (err: unknown) {
        const errMsg =
          err instanceof Error ? err.message : "Failed to send message.";
        setGeneralError(errMsg);
        setGeneralOptimistic((prev) =>
          prev.map((m) =>
            m.clientMessageId === clientMessageId
              ? { ...m, localStatus: "failed", errorMessage: errMsg }
              : m
          )
        );
        throw err;
      }
    },
    [
      user,
      selectedThread,
      isSelectedTicketThread,
      normalizedRole,
      callerDisplayName,
      isManagerOrAdmin,
    ]
  );

  const handleSendGeneralMessage = useCallback(
    async (text: string) => sendGeneralWithOptimistic(text),
    [sendGeneralWithOptimistic]
  );

  const handleRetryGeneralMessage = useCallback(
    async (failedMessage: FeedbackMessage) =>
      sendGeneralWithOptimistic(
        failedMessage.text,
        failedMessage.clientMessageId || failedMessage.id
      ),
    [sendGeneralWithOptimistic]
  );

  const mergedGeneralMessages = useMemo(
    () => mergeMessagesWithOptimistic(generalMessages, generalOptimistic),
    [generalMessages, generalOptimistic]
  );

  const handleToggleThreadStatus = async () => {
    if (!selectedThread || !isManagerOrAdmin || updatingStatus) return;
    const nextStatus: FeedbackThreadStatus =
      selectedThread.status === "open" ? "resolved" : "open";

    setUpdatingStatus(true);
    try {
      await updateThreadResolutionStatus({
        db,
        threadId: selectedThread.id,
        status: nextStatus,
      });
      toast.success(
        nextStatus === "resolved"
          ? lang === "bn"
            ? "সমাধান হিসেবে চিহ্নিত হয়েছে।"
            : "Conversation marked resolved."
          : lang === "bn"
          ? "কথোপকথন আবার খোলা হয়েছে।"
          : "Conversation reopened."
      );
    } catch (err) {
      console.error("[Feedback] Update status failed:", err);
      toast.error(
        lang === "bn"
          ? "স্ট্যাটাস পরিবর্তন করা যায়নি।"
          : "Could not update conversation status."
      );
    } finally {
      setUpdatingStatus(false);
    }
  };

  const showConversationPane = Boolean(selectedThread || activeTicketIdForHook);

  return (
    <AppShell
      title={copy.inboxTitle}
      subtitle={copy.inboxSubtitle}
      headerActions={
        canStartNewFeedback ? (
          <button
            type="button"
            onClick={() => setShowNewModal(true)}
            className={`${
              easyMode ? "min-h-[52px]" : "min-h-[44px]"
            } inline-flex items-center gap-2 px-4 rounded-xl bg-primary hover:bg-primary-hover text-on-primary text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring`}
          >
            <MessageSquarePlus className="w-4 h-4" />
            <span>{copy.newGeneralMessageCta}</span>
          </button>
        ) : undefined
      }
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:h-[calc(100vh-160px)] lg:min-h-[580px]">
        {/* Left Panel: Conversation Directory */}
        <section
          className={`${
            showConversationPane ? "hidden lg:flex" : "flex"
          } lg:col-span-5 xl:col-span-4 flex-col rounded-2xl border border-outline-variant bg-surface-container-low overflow-hidden`}
        >
          {/* Inbox Header + Search + Filter Chips */}
          <div className="p-4 border-b border-outline-variant bg-surface-container-lowest space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <MessagesSquare className="w-4 h-4 text-primary shrink-0" />
                <h2 className="text-base font-bold text-on-surface truncate">
                  {copy.repairConversationTitle}
                </h2>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {counts.unread > 0 && (
                  <span className="px-2.5 py-0.5 rounded-pill text-xs font-semibold bg-primary-container text-on-primary-container tabular-nums">
                    {copy.unreadBadge(counts.unread)}
                  </span>
                )}
                {canStartNewFeedback && (
                  <button
                    type="button"
                    onClick={() => setShowNewModal(true)}
                    className="lg:hidden min-h-[40px] px-3 rounded-button bg-primary text-on-primary text-xs font-bold inline-flex items-center gap-1"
                  >
                    <MessageSquarePlus className="w-3.5 h-3.5" />
                    <span>{lang === "bn" ? "নতুন" : "New"}</span>
                  </button>
                )}
              </div>
            </div>

            <div className="relative">
              <Search className="w-4 h-4 text-on-surface-variant absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={copy.searchPlaceholder}
                aria-label={copy.searchPlaceholder}
                className="w-full min-h-[44px] pl-9 pr-3 rounded-xl border border-outline-variant bg-background text-sm text-on-surface placeholder:text-on-surface-variant/75 focus:outline-none focus:ring-2 focus:ring-focus-ring"
              />
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { key: "all", label: copy.filterAll, count: counts.all },
                  ...(ticketChatEnabled
                    ? [
                        {
                          key: "ticket" as const,
                          label: copy.filterTicketChats,
                          count: counts.ticket,
                        },
                      ]
                    : []),
                  { key: "general", label: copy.filterGeneral, count: counts.general },
                  { key: "open", label: copy.filterOpen, count: counts.open },
                  { key: "resolved", label: copy.filterResolved, count: counts.resolved },
                ] as const
              ).map((chip) => {
                const active = filter === chip.key;
                return (
                  <button
                    key={chip.key}
                    type="button"
                    onClick={() => setFilter(chip.key)}
                    className={`min-h-[38px] px-3 rounded-pill text-xs font-semibold border transition-colors inline-flex items-center gap-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring ${
                      active
                        ? "bg-primary border-primary text-on-primary"
                        : "bg-surface-container-low border-outline-variant text-on-surface-variant hover:text-on-surface"
                    }`}
                  >
                    <span>{chip.label}</span>
                    <span className="text-[11px] font-mono tabular-nums opacity-85">
                      {toLocaleDigits(chip.count, lang)}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Thread Rows */}
          <div className="flex-1 overflow-y-auto p-3 space-y-2">
            {threadsLoading ? (
              <div className="space-y-2.5 py-2" aria-busy="true">
                {[1, 2, 3].map((i) => (
                  <div
                    key={i}
                    className="h-20 rounded-xl border border-outline-variant bg-surface-container-lowest animate-pulse"
                  />
                ))}
              </div>
            ) : filteredThreads.length === 0 ? (
              <EmptyStateCard
                icon={<MessagesSquare className="w-6 h-6 text-primary" />}
                title={copy.noThreadsMatch}
                description={
                  canStartNewFeedback
                    ? lang === "bn"
                      ? "নতুন প্রশ্ন বা মতামত পাঠাতে নিচের বোতামে ট্যাপ করুন।"
                      : "Start a private conversation with building management anytime."
                    : undefined
                }
                actionLabel={
                  canStartNewFeedback ? copy.newGeneralMessageCta : undefined
                }
                onAction={
                  canStartNewFeedback ? () => setShowNewModal(true) : undefined
                }
              />
            ) : (
              filteredThreads.map((thread) => {
                const isSelected = thread.id === selectedThreadId;
                const isUnread = Boolean(
                  user?.uid &&
                    isFeedbackThreadUnreadForUser(thread, user.uid, isManagerOrAdmin)
                );
                const unitLabel = formatUnitChip(thread, copy.commonAreaLabel, lang);
                const isTicket = thread.conversationType === "ticket";

                return (
                  <button
                    key={thread.id}
                    type="button"
                    onClick={() => setSelectedThreadId(thread.id)}
                    className={`w-full text-left p-3.5 rounded-xl border transition-colors flex flex-col gap-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring ${
                      isSelected
                        ? "bg-secondary-container border-primary/30 text-on-secondary-container"
                        : "bg-surface-container-lowest border-outline-variant hover:bg-surface-container-low text-on-surface"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        {isUnread && (
                          <span
                            className="w-2.5 h-2.5 rounded-full bg-primary shrink-0"
                            aria-label={copy.unreadLabel}
                          />
                        )}
                        <span
                          className={`text-sm truncate ${
                            isUnread ? "font-bold" : "font-semibold"
                          }`}
                        >
                          {thread.ticketTitle || thread.subject}
                        </span>
                      </div>
                      <span className="text-[11px] font-mono tabular-nums text-on-surface-variant shrink-0">
                        {formatChatTimestamp(
                          thread.lastMessageAt || thread.createdAt,
                          lang
                        )}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 text-xs">
                      {unitLabel && (
                        <span className="font-medium text-on-surface-variant">
                          {unitLabel}
                        </span>
                      )}
                      {isTicket && thread.ticketStatus && (
                        <StatusBadge
                          status={thread.ticketStatus}
                          isLocked={
                            thread.ticketStatus === "completed" ||
                            thread.ticketStatus === "closed"
                          }
                        />
                      )}
                      {!isTicket && (
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-pill border text-[11px] font-semibold ${
                            getCategoryMeta(thread.category).badgeClass
                          }`}
                        >
                          {lang === "bn"
                            ? getCategoryMeta(thread.category).labelBn
                            : getCategoryMeta(thread.category).labelEn}
                        </span>
                      )}
                    </div>

                    {thread.lastMessage && (
                      <p className="text-xs text-on-surface-variant line-clamp-1">
                        {thread.lastMessage}
                      </p>
                    )}
                  </button>
                );
              })
            )}
          </div>
        </section>

        {/* Right Panel: Active Thread Header + Chat Timeline */}
        <section
          className={`${
            showConversationPane ? "flex" : "hidden lg:flex"
          } lg:col-span-7 xl:col-span-8 flex-col rounded-2xl border border-outline-variant bg-surface-container-lowest overflow-hidden`}
        >
          {!showConversationPane ? (
            <div className="flex-1 flex flex-col items-center justify-center p-8 text-center space-y-3 bg-background">
              <div className="w-12 h-12 rounded-2xl bg-secondary-container text-primary flex items-center justify-center">
                <MessagesSquare className="w-6 h-6" />
              </div>
              <p className="text-sm text-on-surface-variant max-w-sm leading-relaxed">
                {copy.selectConversationPrompt}
              </p>
            </div>
          ) : (
            <>
              {/* Active Thread Header */}
              <div className="p-4 border-b border-outline-variant bg-surface-container-lowest flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-start gap-2.5 min-w-0 flex-1">
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedThreadId(null);
                      if (deepLinkTicketId) {
                        router.replace("/feedback");
                      }
                    }}
                    className="lg:hidden min-h-[48px] min-w-[48px] flex items-center justify-center rounded-xl border border-outline-variant bg-surface-container-low text-on-surface shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
                    aria-label={
                      lang === "bn" ? "কথোপকথনের তালিকায় ফিরুন" : "Back to conversations"
                    }
                  >
                    <ArrowLeft className="w-4 h-4" />
                  </button>
                  <div className="min-w-0 space-y-1">
                    <h3 className="text-base font-bold text-on-surface truncate">
                      {selectedThread?.ticketTitle ||
                        selectedThread?.subject ||
                        ticketChat.thread?.ticketTitle ||
                        copy.repairConversationTitle}
                    </h3>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-on-surface-variant">
                      {selectedThread && (
                        <>
                          {formatUnitChip(
                            selectedThread,
                            copy.commonAreaLabel,
                            lang
                          ) && (
                            <span className="font-medium">
                              {formatUnitChip(
                                selectedThread,
                                copy.commonAreaLabel,
                                lang
                              )}
                            </span>
                          )}
                          {selectedThread.ticketId && (
                            <>
                              <span aria-hidden="true">•</span>
                              <span className="font-mono tabular-nums">
                                {copy.ticketRefLabel(
                                  selectedThread.ticketId.slice(0, 8)
                                )}
                              </span>
                            </>
                          )}
                          {selectedThread.ticketStatus && (
                            <StatusBadge
                              status={selectedThread.ticketStatus}
                              isLocked={
                                selectedThread.ticketStatus === "completed" ||
                                selectedThread.ticketStatus === "closed"
                              }
                            />
                          )}
                        </>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {(selectedThread?.ticketId || activeTicketIdForHook) && (
                    <Link
                      href={`/tickets?ticketId=${encodeURIComponent(
                        selectedThread?.ticketId || activeTicketIdForHook || ""
                      )}`}
                      className="min-h-[44px] px-3.5 rounded-xl border border-outline-variant bg-surface-container-low hover:bg-secondary-container text-primary text-xs font-semibold inline-flex items-center gap-1.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
                    >
                      <span>{copy.viewRepairCta}</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </Link>
                  )}

                  {isManagerOrAdmin && selectedThread && (
                    <button
                      type="button"
                      onClick={handleToggleThreadStatus}
                      disabled={updatingStatus}
                      className="min-h-[48px] px-3.5 rounded-xl border border-outline-variant bg-surface-container-low hover:bg-secondary-container text-on-surface text-xs font-semibold inline-flex items-center gap-1.5 transition-colors disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
                    >
                      {updatingStatus ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : selectedThread.status === "open" ? (
                        <CheckCircle2 className="w-4 h-4 text-primary" />
                      ) : (
                        <RotateCcw className="w-4 h-4" />
                      )}
                      <span>
                        {selectedThread.status === "open"
                          ? copy.markResolvedCta
                          : copy.reopenCta}
                      </span>
                    </button>
                  )}
                </div>
              </div>

              {selectedThread?.status === "resolved" && (
                <div className="px-4 py-2 bg-surface-container-low border-b border-outline-variant text-xs text-on-surface-variant">
                  {copy.resolvedThreadBanner}
                </div>
              )}

              {/* Embedded Organic Expressive Chat Timeline & Composer */}
              <div className="flex-1 p-3 sm:p-4 flex flex-col min-h-0">
                {user?.uid &&
                  (activeTicketIdForHook ? (
                    <TicketConversationPanel
                      messages={ticketChat.messages}
                      currentUid={user.uid}
                      lang={lang}
                      easyMode={easyMode}
                      loading={ticketChat.loading || ticketChat.ensuring}
                      loadingOlder={ticketChat.loadingOlder}
                      hasMore={ticketChat.hasMore}
                      error={ticketChat.error}
                      maxHeightClass="h-full min-h-[360px]"
                      onSend={ticketChat.sendMessage}
                      onRetry={ticketChat.retryMessage}
                      onLoadOlder={ticketChat.loadOlderMessages}
                    />
                  ) : (
                    <TicketConversationPanel
                      messages={mergedGeneralMessages}
                      currentUid={user.uid}
                      lang={lang}
                      easyMode={easyMode}
                      loading={generalLoading}
                      hasMore={generalHasMore}
                      error={generalError}
                      maxHeightClass="h-full min-h-[360px]"
                      onSend={handleSendGeneralMessage}
                      onRetry={handleRetryGeneralMessage}
                      onLoadOlder={() =>
                        setGeneralPageSize((prev) =>
                          Math.min(200, prev + DEFAULT_CHAT_PAGE_SIZE)
                        )
                      }
                    />
                  ))}
              </div>
            </>
          )}
        </section>
      </div>

      {/* Accessible New General Feedback / Issue Modal */}
      <AccessibleDialog
        open={showNewModal}
        onClose={() => !creatingThread && setShowNewModal(false)}
        titleId="new-feedback-modal-title"
        descriptionId="new-feedback-modal-desc"
        maxWidthClass="max-w-lg"
        zIndexClass="z-[75]"
        disableBackdropClose={creatingThread}
        disableEscape={creatingThread}
        className="overflow-hidden"
      >
        <div className="px-5 py-4 border-b border-outline-variant bg-surface-container-lowest flex items-center justify-between gap-3">
          <div>
            <h3 id="new-feedback-modal-title" className="type-title-md text-fg">
              {copy.newGeneralMessageCta}
            </h3>
            <p id="new-feedback-modal-desc" className="text-xs text-fg-muted">
              {lang === "bn"
                ? "ভবন অ্যাডমিন ও ম্যানেজারের সাথে ব্যক্তিগতভাবে আলোচনা করুন"
                : "Start a private conversation with building management"}
            </p>
          </div>
          <DialogCloseButton
            onClick={() => setShowNewModal(false)}
            disabled={creatingThread}
            ariaLabel={lang === "bn" ? "বন্ধ করুন" : "Close modal"}
          />
        </div>

        <form onSubmit={handleCreateGeneralThread} className="p-5 space-y-4">
          <FormField
            id="new-feedback-category"
            label={lang === "bn" ? "ধরন নির্বাচন করুন" : "Category"}
          >
            <select
              id="new-feedback-category"
              value={newCategory}
              onChange={(e) => setNewCategory(e.target.value as FeedbackCategory)}
              className={oeSelectClass}
            >
              {GENERAL_CATEGORY_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {lang === "bn" ? opt.labelBn : opt.labelEn}
                </option>
              ))}
            </select>
          </FormField>

          {assignedFlats.length > 1 && (
            <FormField
              id="new-feedback-flat"
              label={lang === "bn" ? "ফ্ল্যাট" : "Flat"}
            >
              <select
                id="new-feedback-flat"
                value={newFlat}
                onChange={(e) => setNewFlat(e.target.value)}
                className={oeSelectClass}
              >
                {assignedFlats.map((flat) => (
                  <option key={flat} value={flat}>
                    Flat {flat}
                  </option>
                ))}
              </select>
            </FormField>
          )}

          <FormField
            id="new-feedback-subject"
            label={lang === "bn" ? "বিষয়" : "Subject"}
            required
          >
            <input
              id="new-feedback-subject"
              type="text"
              required
              maxLength={140}
              value={newSubject}
              onChange={(e) => setNewSubject(e.target.value)}
              placeholder={
                lang === "bn"
                  ? "যেমন: গ্যারেজ গেটে আলো কম বা জেনারেটর সময়সূচি"
                  : "e.g., Underground parking lighting or service bill query"
              }
              className={oeInputClass}
            />
          </FormField>

          <FormField
            id="new-feedback-first-msg"
            label={lang === "bn" ? "বিস্তারিত বার্তা" : "First Message"}
            required
          >
            <textarea
              id="new-feedback-first-msg"
              required
              rows={4}
              value={newFirstMessage}
              onChange={(e) => setNewFirstMessage(e.target.value)}
              placeholder={
                lang === "bn"
                  ? "আপনার মতামত বা প্রশ্নের বিস্তারিত লিখুন..."
                  : "Describe your suggestion, upcoming issue, or question..."
              }
              className={oeTextareaClass}
            />
          </FormField>

          <div className="pt-2 flex items-center justify-end gap-2.5">
            <Button
              variant="outline"
              size="md"
              onClick={() => setShowNewModal(false)}
              disabled={creatingThread}
            >
              {lang === "bn" ? "বাতিল" : "Cancel"}
            </Button>
            <Button
              type="submit"
              variant="primary"
              size="md"
              loading={creatingThread}
            >
              {lang === "bn" ? "আলোচনা শুরু করুন" : "Start Conversation"}
            </Button>
          </div>
        </form>
      </AccessibleDialog>
    </AppShell>
  );
}

export default function FeedbackPage() {
  return (
    <Suspense fallback={null}>
      <FeedbackInboxContent />
    </Suspense>
  );
}
