"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  collection,
  doc,
  onSnapshot,
  query,
  setDoc,
  updateDoc,
  where,
} from "firebase/firestore";
import { db } from "@/lib/firebase";
import { getAssignedFlats, useAuth } from "@/context/AuthContext";
import { usePreferences } from "@/context/PreferencesContext";
import { useToast } from "@/components/ToastProvider";
import { getRoleFlags } from "@/lib/rbac";
import { toLocaleDigits } from "@/lib/formatters";
import AppShell from "@/components/AppShell";
import type {
  FeedbackCategory,
  FeedbackMessage,
  FeedbackRole,
  FeedbackThread,
  FeedbackThreadStatus,
} from "@/types/feedback";
import {
  ArrowLeft,
  CheckCircle2,
  Loader2,
  MessageSquarePlus,
  MessagesSquare,
  RotateCcw,
  Send,
  X,
} from "lucide-react";

type ThreadFilter = "all" | "open" | "resolved";

const CATEGORY_OPTIONS: Array<{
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
      "bg-amber-500/12 text-amber-700 dark:text-amber-300 border-amber-500/25",
  },
  {
    value: "feedback",
    labelEn: "Feedback / Suggestion",
    labelBn: "মতামত / পরামর্শ",
    badgeClass:
      "bg-[#007AFF]/12 text-[#007AFF] dark:text-[#4DA3FF] border-[#007AFF]/25",
  },
  {
    value: "billing",
    labelEn: "Billing Question",
    labelBn: "বিল সংক্রান্ত প্রশ্ন",
    badgeClass:
      "bg-purple-500/12 text-purple-700 dark:text-purple-300 border-purple-500/25",
  },
  {
    value: "general",
    labelEn: "General",
    labelBn: "সাধারণ",
    badgeClass:
      "bg-slate-500/12 text-slate-700 dark:text-zinc-300 border-slate-500/25",
  },
];

function getCategoryMeta(category: FeedbackCategory) {
  return (
    CATEGORY_OPTIONS.find((item) => item.value === category) ||
    CATEGORY_OPTIONS[3]
  );
}

function getRoleBadgeLabel(role: string, lang: "en" | "bn"): string {
  const clean = (role || "resident").toLowerCase();
  if (lang === "bn") {
    if (clean === "admin") return "অ্যাডমিন";
    if (clean === "manager") return "ম্যানেজার";
    if (clean === "owner") return "মালিক";
    if (clean === "tenant") return "ভাড়াটিয়া";
    return "সদস্য";
  }
  if (clean === "admin") return "Admin";
  if (clean === "manager") return "Manager";
  if (clean === "owner") return "Owner";
  if (clean === "tenant") return "Tenant";
  return "Resident";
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
      }) +
      ", " +
      d.toLocaleTimeString(locale, { hour: "numeric", minute: "2-digit" });

  return toLocaleDigits(raw, lang);
}

function normalizeFeedbackRole(role: string): FeedbackRole {
  const r = role.toLowerCase();
  if (r === "admin" || r === "manager" || r === "owner" || r === "tenant") {
    return r;
  }
  return "tenant";
}

export default function FeedbackPage() {
  const router = useRouter();
  const {
    user,
    profile,
    activeBuildingId,
    activeMembership,
    loading: authLoading,
    isEmailVerified,
  } = useAuth();
  const { lang } = usePreferences();
  const { toast } = useToast();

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
  const [selectedThreadId, setSelectedThreadId] = useState<string | null>(null);

  const [messages, setMessages] = useState<FeedbackMessage[]>([]);
  const [messagesLoading, setMessagesLoading] = useState(false);

  // Composer state
  const [replyText, setReplyText] = useState("");
  const [sendingReply, setSendingReply] = useState(false);
  const [updatingStatus, setUpdatingStatus] = useState(false);

  // New feedback modal/form state
  const [showNewModal, setShowNewModal] = useState(false);
  const [newCategory, setNewCategory] =
    useState<FeedbackCategory>("future_issue");
  const [newFlat, setNewFlat] = useState<string>("");
  const [newSubject, setNewSubject] = useState("");
  const [newFirstMessage, setNewFirstMessage] = useState("");
  const [creatingThread, setCreatingThread] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement>(null);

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

  // Default flat selection when modal opens
  useEffect(() => {
    if (showNewModal) {
      setNewFlat(assignedFlats[0] || "General");
    }
  }, [showNewModal, assignedFlats]);

  // Close new feedback modal on Escape
  useEffect(() => {
    if (!showNewModal) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setShowNewModal(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [showNewModal]);

  // Live subscription for building feedback threads (role-scoped so no composite index is required)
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
    const q = isManagerOrAdmin
      ? query(
          collection(db, "feedback_threads"),
          where("buildingId", "==", activeBuildingId)
        )
      : query(
          collection(db, "feedback_threads"),
          where("buildingId", "==", activeBuildingId),
          where("createdByUid", "==", user.uid)
        );

    const unsub = onSnapshot(
      q,
      (snap) => {
        const list: FeedbackThread[] = snap.docs.map((d) => {
          const data = d.data() || {};
          return {
            id: String(data.id || d.id),
            buildingId: String(data.buildingId || activeBuildingId),
            flatNumber: String(data.flatNumber || ""),
            createdByUid: String(data.createdByUid || ""),
            createdByName: String(data.createdByName || "Resident"),
            createdByRole: normalizeFeedbackRole(
              String(data.createdByRole || "tenant")
            ),
            category: (data.category as FeedbackCategory) || "general",
            subject: String(data.subject || ""),
            status: (data.status as FeedbackThreadStatus) || "open",
            lastMessage: String(data.lastMessage || ""),
            lastMessageAt: Number(data.lastMessageAt || data.createdAt || 0),
            lastSenderRole: String(data.lastSenderRole || ""),
            unreadByAdmin: Boolean(data.unreadByAdmin),
            unreadByResident: Boolean(data.unreadByResident),
            createdAt: Number(data.createdAt || 0),
            updatedAt: Number(data.updatedAt || 0),
          };
        });
        list.sort((a, b) => b.lastMessageAt - a.lastMessageAt);
        setThreads(list);
        setThreadsLoading(false);
      },
      (err) => {
        console.error("[Feedback] Thread listener failed:", err);
        setThreadsLoading(false);
        toast.error(
          lang === "bn"
            ? "মতামত থ্রেড লোড করা যায়নি।"
            : "Could not load feedback threads."
        );
      }
    );

    return () => unsub();
  }, [
    user,
    activeBuildingId,
    activeMembership,
    isManagerOrAdmin,
    lang,
    toast,
  ]);

  const selectedThread = useMemo(
    () => threads.find((t) => t.id === selectedThreadId) || null,
    [threads, selectedThreadId]
  );

  // Live subscription for messages inside the active thread
  useEffect(() => {
    if (!selectedThread?.id) {
      setMessages([]);
      setMessagesLoading(false);
      return;
    }

    setMessagesLoading(true);
    const msgsQuery = collection(
      db,
      "feedback_threads",
      selectedThread.id,
      "messages"
    );

    const unsub = onSnapshot(
      msgsQuery,
      (snap) => {
        const list: FeedbackMessage[] = snap.docs
          .map((d) => {
            const data = d.data() || {};
            return {
              id: String(data.id || d.id),
              senderUid: String(data.senderUid || ""),
              senderName: String(data.senderName || "User"),
              senderRole: String(data.senderRole || ""),
              text: String(data.text || ""),
              createdAt: Number(data.createdAt || 0),
            };
          })
          .sort((a, b) => a.createdAt - b.createdAt);
        setMessages(list);
        setMessagesLoading(false);
      },
      (err) => {
        console.error("[Feedback] Messages listener failed:", err);
        setMessagesLoading(false);
      }
    );

    return () => unsub();
  }, [selectedThread?.id]);

  // Clear unread indicator when thread is open
  useEffect(() => {
    if (!selectedThread?.id) return;
    const shouldClearAdmin = isManagerOrAdmin && selectedThread.unreadByAdmin;
    const shouldClearResident =
      !isManagerOrAdmin && selectedThread.unreadByResident;

    if (!shouldClearAdmin && !shouldClearResident) return;

    const patch: Record<string, unknown> = { updatedAt: Date.now() };
    if (shouldClearAdmin) patch.unreadByAdmin = false;
    if (shouldClearResident) patch.unreadByResident = false;

    updateDoc(doc(db, "feedback_threads", selectedThread.id), patch).catch(
      (err) => {
        console.error("[Feedback] Failed to clear unread flag:", err);
      }
    );
  }, [
    selectedThread?.id,
    selectedThread?.unreadByAdmin,
    selectedThread?.unreadByResident,
    isManagerOrAdmin,
  ]);

  // Auto-scroll to newest message
  useEffect(() => {
    if (messages.length > 0) {
      messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages.length, selectedThread?.id]);

  const counts = useMemo(() => {
    let open = 0;
    let resolved = 0;
    let unread = 0;
    for (const t of threads) {
      if (t.status === "open") open += 1;
      else resolved += 1;
      if (isManagerOrAdmin ? t.unreadByAdmin : t.unreadByResident) unread += 1;
    }
    return { all: threads.length, open, resolved, unread };
  }, [threads, isManagerOrAdmin]);

  const filteredThreads = useMemo(() => {
    if (filter === "open") return threads.filter((t) => t.status === "open");
    if (filter === "resolved")
      return threads.filter((t) => t.status === "resolved");
    return threads;
  }, [threads, filter]);

  const callerDisplayName =
    profile?.fullName ||
    user?.displayName ||
    profile?.username ||
    user?.email ||
    "Resident";

  const handleCreateThread = async (e: React.FormEvent) => {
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
        flatNumber: flatLabel,
        createdByUid: user.uid,
        createdByName: callerDisplayName,
        createdByRole: senderRole,
        category: newCategory,
        subject: cleanSubject,
        status: "open",
        lastMessage: cleanText,
        lastMessageAt: now,
        lastSenderRole: senderRole,
        unreadByAdmin: !isManagerOrAdmin,
        unreadByResident: false,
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
        lang === "bn"
          ? "আপনার মতামত পাঠানো হয়েছে।"
          : "Feedback thread started."
      );
    } catch (err) {
      console.error("[Feedback] Create thread failed:", err);
      toast.error(
        lang === "bn"
          ? "মতামত পাঠানো যায়নি। আবার চেষ্টা করুন।"
          : "Failed to start feedback thread."
      );
    } finally {
      setCreatingThread(false);
    }
  };

  const handleSendMessage = async () => {
    if (!user || !selectedThread || sendingReply) return;
    const cleanText = replyText.trim();
    if (!cleanText) return;

    setSendingReply(true);
    try {
      const now = Date.now();
      const senderRole = normalizeFeedbackRole(normalizedRole);
      const msgRef = doc(
        collection(db, "feedback_threads", selectedThread.id, "messages")
      );

      const msgPayload: FeedbackMessage = {
        id: msgRef.id,
        senderUid: user.uid,
        senderName: callerDisplayName,
        senderRole,
        text: cleanText,
        createdAt: now,
      };

      await setDoc(msgRef, msgPayload);

      const nextStatus: FeedbackThreadStatus =
        !isManagerOrAdmin && selectedThread.status === "resolved"
          ? "open"
          : selectedThread.status;

      await updateDoc(doc(db, "feedback_threads", selectedThread.id), {
        status: nextStatus,
        lastMessage: cleanText,
        lastMessageAt: now,
        lastSenderRole: senderRole,
        unreadByAdmin: !isManagerOrAdmin,
        unreadByResident: isManagerOrAdmin,
        updatedAt: now,
      });

      setReplyText("");
    } catch (err) {
      console.error("[Feedback] Send message failed:", err);
      toast.error(
        lang === "bn"
          ? "বার্তা পাঠানো যায়নি।"
          : "Failed to send message."
      );
    } finally {
      setSendingReply(false);
    }
  };

  const handleToggleThreadStatus = async () => {
    if (!selectedThread || !isManagerOrAdmin || updatingStatus) return;
    const nextStatus: FeedbackThreadStatus =
      selectedThread.status === "open" ? "resolved" : "open";

    setUpdatingStatus(true);
    try {
      await updateDoc(doc(db, "feedback_threads", selectedThread.id), {
        status: nextStatus,
        updatedAt: Date.now(),
      });
      toast.success(
        nextStatus === "resolved"
          ? lang === "bn"
            ? "সমাধান হিসেবে চিহ্নিত হয়েছে।"
            : "Thread marked as resolved."
          : lang === "bn"
          ? "থ্রেড পুনরায় খোলা হয়েছে।"
          : "Thread reopened."
      );
    } catch (err) {
      console.error("[Feedback] Update status failed:", err);
      toast.error(
        lang === "bn"
          ? "স্ট্যাটাস পরিবর্তন করা যায়নি।"
          : "Could not update thread status."
      );
    } finally {
      setUpdatingStatus(false);
    }
  };

  const handleComposerKeyDown = (
    e: React.KeyboardEvent<HTMLTextAreaElement>
  ) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      void handleSendMessage();
    }
  };

  return (
    <AppShell
      title={lang === "bn" ? "মতামত ও চ্যাট" : "Feedback & Chat"}
      subtitle={
        lang === "bn"
          ? "ভবন ব্যবস্থাপনা ও বাসিন্দাদের ব্যক্তিগত যোগাযোগ"
          : "Private threaded chat between residents and building management"
      }
      headerActions={
        canStartNewFeedback ? (
          <button
            type="button"
            onClick={() => setShowNewModal(true)}
            className="min-h-[44px] inline-flex items-center gap-2 px-3.5 rounded-xl bg-[#007AFF] hover:bg-[#0066D6] text-white text-xs font-semibold transition-colors"
          >
            <MessageSquarePlus className="w-4 h-4" />
            <span>
              {lang === "bn" ? "+ নতুন মতামত" : "+ New Feedback / Issue"}
            </span>
          </button>
        ) : undefined
      }
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 h-[calc(100vh-148px)] min-h-[540px]">
        {/* Left Panel: Thread List */}
        <section
          className={`${
            selectedThread ? "hidden lg:flex" : "flex"
          } lg:col-span-5 xl:col-span-4 flex-col rounded-2xl border border-[#D1D1D6] dark:border-[#2C2C2E] bg-[#FBFBFD] dark:bg-[#0B0B0D] overflow-hidden`}
        >
          {/* Filter Header */}
          <div className="p-3.5 border-b border-[#D1D1D6] dark:border-[#2C2C2E] bg-white dark:bg-[#1C1C1E] space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <MessagesSquare className="w-4 h-4 text-[#007AFF]" />
                <h2 className="text-sm font-bold text-[#111114] dark:text-[#F2F2F7]">
                  {lang === "bn" ? "বার্তার তালিকা" : "Conversations"}
                </h2>
              </div>
              {counts.unread > 0 && (
                <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-[#007AFF]/12 text-[#007AFF] tabular-nums">
                  {toLocaleDigits(counts.unread, lang)}{" "}
                  {lang === "bn" ? "অপঠিত" : "unread"}
                </span>
              )}
            </div>

            <div className="flex items-center gap-1.5">
              {(
                [
                  {
                    key: "all",
                    label: lang === "bn" ? "সব" : "All",
                    count: counts.all,
                  },
                  {
                    key: "open",
                    label: lang === "bn" ? "খোলা" : "Open",
                    count: counts.open,
                  },
                  {
                    key: "resolved",
                    label: lang === "bn" ? "সমাধান" : "Resolved",
                    count: counts.resolved,
                  },
                ] as const
              ).map((chip) => {
                const active = filter === chip.key;
                return (
                  <button
                    key={chip.key}
                    type="button"
                    onClick={() => setFilter(chip.key)}
                    className={`min-h-[38px] px-3 rounded-xl text-xs font-semibold border transition-colors inline-flex items-center gap-1.5 ${
                      active
                        ? "bg-[#007AFF] border-[#007AFF] text-white"
                        : "bg-[#F2F2F7] dark:bg-[#141417] border-[#D1D1D6] dark:border-[#2C2C2E] text-[#3A3A3C] dark:text-[#AEAEB2] hover:text-[#111114] dark:hover:text-white"
                    }`}
                  >
                    <span>{chip.label}</span>
                    <span
                      className={`text-[10px] font-mono tabular-nums ${
                        active ? "text-white/90" : "opacity-75"
                      }`}
                    >
                      {toLocaleDigits(chip.count, lang)}
                    </span>
                  </button>
                );
              })}
            </div>

            {canStartNewFeedback && (
              <button
                type="button"
                onClick={() => setShowNewModal(true)}
                className="sm:hidden w-full min-h-[44px] inline-flex items-center justify-center gap-2 px-3 rounded-xl bg-[#007AFF] hover:bg-[#0066D6] text-white text-xs font-semibold transition-colors"
              >
                <MessageSquarePlus className="w-4 h-4" />
                <span>
                  {lang === "bn"
                    ? "+ নতুন মতামত / সমস্যা"
                    : "+ New Feedback / Issue"}
                </span>
              </button>
            )}
          </div>

          {/* Thread Rows */}
          <div className="flex-1 overflow-y-auto divide-y divide-[#E5E5EA] dark:divide-[#2C2C2E]">
            {threadsLoading ? (
              <div className="p-8 flex flex-col items-center justify-center gap-2 text-xs text-[#48484A] dark:text-[#AEAEB2]">
                <Loader2 className="w-5 h-5 animate-spin text-[#007AFF]" />
                <span>
                  {lang === "bn"
                    ? "বার্তা লোড হচ্ছে..."
                    : "Loading conversations..."}
                </span>
              </div>
            ) : filteredThreads.length === 0 ? (
              <div className="p-8 text-center space-y-2">
                <MessagesSquare className="w-8 h-8 mx-auto text-[#8E8E93]" />
                <p className="text-sm font-semibold text-[#111114] dark:text-[#F2F2F7]">
                  {lang === "bn"
                    ? "কোনো বার্তা পাওয়া যায়নি"
                    : "No conversations yet"}
                </p>
                <p className="text-xs text-[#48484A] dark:text-[#AEAEB2] max-w-xs mx-auto">
                  {canStartNewFeedback
                    ? lang === "bn"
                      ? "সম্ভাব্য সমস্যা, পরামর্শ বা বিল সংক্রান্ত প্রশ্ন জানাতে '+ নতুন মতামত' চাপুন।"
                      : "Start a private thread with building management for suggestions, future issues, or billing questions."
                    : lang === "bn"
                    ? "বাসিন্দারা কোনো মতামত বা বার্তা পাঠালে এখানে দেখা যাবে।"
                    : "Resident feedback and private inquiries will appear here in real time."}
                </p>
              </div>
            ) : (
              filteredThreads.map((thread) => {
                const isSelected = thread.id === selectedThreadId;
                const isUnread = isManagerOrAdmin
                  ? thread.unreadByAdmin
                  : thread.unreadByResident;
                const catMeta = getCategoryMeta(thread.category);

                return (
                  <button
                    key={thread.id}
                    type="button"
                    onClick={() => setSelectedThreadId(thread.id)}
                    className={`w-full text-left p-3.5 transition-colors flex flex-col gap-1.5 ${
                      isSelected
                        ? "bg-[#007AFF]/10 dark:bg-[#007AFF]/15"
                        : "hover:bg-white dark:hover:bg-[#141417]"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        {isUnread && (
                          <span
                            className="w-2.5 h-2.5 rounded-full bg-[#007AFF] shrink-0"
                            aria-label="Unread"
                          />
                        )}
                        <span
                          className={`text-sm truncate ${
                            isUnread
                              ? "font-bold text-[#111114] dark:text-white"
                              : "font-semibold text-[#1C1C1E] dark:text-[#F2F2F7]"
                          }`}
                        >
                          {thread.subject}
                        </span>
                      </div>
                      <span className="text-[11px] font-mono tabular-nums text-[#48484A] dark:text-[#AEAEB2] shrink-0">
                        {formatChatTimestamp(thread.lastMessageAt, lang)}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded-md border text-[10px] font-semibold ${catMeta.badgeClass}`}
                      >
                        {lang === "bn" ? catMeta.labelBn : catMeta.labelEn}
                      </span>

                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded-md border text-[10px] font-semibold ${
                          thread.status === "open"
                            ? "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border-emerald-500/25"
                            : "bg-slate-500/12 text-slate-600 dark:text-zinc-400 border-slate-500/25"
                        }`}
                      >
                        {thread.status === "open"
                          ? lang === "bn"
                            ? "খোলা"
                            : "Open"
                          : lang === "bn"
                          ? "সমাধান"
                          : "Resolved"}
                      </span>

                      {thread.flatNumber && (
                        <span className="inline-flex items-center px-2 py-0.5 rounded-md border border-[#D1D1D6] dark:border-[#2C2C2E] bg-white dark:bg-[#1C1C1E] text-[10px] font-mono font-semibold text-[#3A3A3C] dark:text-[#AEAEB2]">
                          {thread.flatNumber}
                        </span>
                      )}

                      {isManagerOrAdmin && (
                        <span className="text-[11px] text-[#48484A] dark:text-[#AEAEB2] truncate">
                          {thread.createdByName} (
                          {getRoleBadgeLabel(thread.createdByRole, lang)})
                        </span>
                      )}
                    </div>

                    <p className="text-xs text-[#48484A] dark:text-[#AEAEB2] line-clamp-1">
                      {thread.lastMessage}
                    </p>
                  </button>
                );
              })
            )}
          </div>
        </section>

        {/* Right Panel: Active Chat Thread */}
        <section
          className={`${
            selectedThread ? "flex" : "hidden lg:flex"
          } lg:col-span-7 xl:col-span-8 flex-col rounded-2xl border border-[#D1D1D6] dark:border-[#2C2C2E] bg-white dark:bg-[#1C1C1E] overflow-hidden`}
        >
          {!selectedThread ? (
            <div className="flex-1 flex flex-col items-center justify-center p-8 text-center space-y-3 bg-[#FBFBFD] dark:bg-[#0B0B0D]">
              <div className="w-12 h-12 rounded-2xl bg-[#007AFF]/12 text-[#007AFF] flex items-center justify-center">
                <MessagesSquare className="w-6 h-6" />
              </div>
              <div className="space-y-1 max-w-sm">
                <h3 className="text-base font-bold text-[#111114] dark:text-[#F2F2F7]">
                  {lang === "bn"
                    ? "একটি কথোপকথন নির্বাচন করুন"
                    : "Select a conversation"}
                </h3>
                <p className="text-xs text-[#48484A] dark:text-[#AEAEB2] leading-relaxed">
                  {canStartNewFeedback
                    ? lang === "bn"
                      ? "বাম তালিকা থেকে কোনো থ্রেড খুলুন অথবা নতুন মতামত / সম্ভাব্য সমস্যা পাঠান।"
                      : "Pick a thread from the left panel or start a new feedback thread with building management."
                    : lang === "bn"
                    ? "বাসিন্দাদের বার্তা পড়তে ও উত্তর দিতে বাম তালিকা থেকে একটি থ্রেড বেছে নিন।"
                    : "Select a resident thread on the left to read messages, reply, or mark it resolved."}
                </p>
              </div>
              {canStartNewFeedback && (
                <button
                  type="button"
                  onClick={() => setShowNewModal(true)}
                  className="min-h-[44px] inline-flex items-center gap-2 px-4 rounded-xl bg-[#007AFF] hover:bg-[#0066D6] text-white text-xs font-semibold transition-colors"
                >
                  <MessageSquarePlus className="w-4 h-4" />
                  <span>
                    {lang === "bn"
                      ? "+ নতুন মতামত / সমস্যা"
                      : "+ New Feedback / Issue"}
                  </span>
                </button>
              )}
            </div>
          ) : (
            <>
              {/* Active Thread Header */}
              <div className="p-3.5 sm:p-4 border-b border-[#D1D1D6] dark:border-[#2C2C2E] bg-[#FBFBFD] dark:bg-[#0B0B0D] flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-start gap-2.5 min-w-0 flex-1">
                  <button
                    type="button"
                    onClick={() => setSelectedThreadId(null)}
                    className="lg:hidden min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl border border-[#D1D1D6] dark:border-[#2C2C2E] bg-white dark:bg-[#1C1C1E] text-[#111114] dark:text-[#F2F2F7] shrink-0"
                    aria-label="Back to threads"
                  >
                    <ArrowLeft className="w-4 h-4" />
                  </button>
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-sm sm:text-base font-bold text-[#111114] dark:text-[#F2F2F7] truncate">
                        {selectedThread.subject}
                      </h3>
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded-md border text-[10px] font-semibold ${
                          getCategoryMeta(selectedThread.category).badgeClass
                        }`}
                      >
                        {lang === "bn"
                          ? getCategoryMeta(selectedThread.category).labelBn
                          : getCategoryMeta(selectedThread.category).labelEn}
                      </span>
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded-md border text-[10px] font-semibold ${
                          selectedThread.status === "open"
                            ? "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border-emerald-500/25"
                            : "bg-slate-500/12 text-slate-600 dark:text-zinc-400 border-slate-500/25"
                        }`}
                      >
                        {selectedThread.status === "open"
                          ? lang === "bn"
                            ? "খোলা (Open)"
                            : "Open"
                          : lang === "bn"
                          ? "সমাধান (Resolved)"
                          : "Resolved"}
                      </span>
                    </div>
                    <div className="text-xs text-[#48484A] dark:text-[#AEAEB2] flex flex-wrap items-center gap-2">
                      <span className="font-medium text-[#111114] dark:text-[#F2F2F7]">
                        {selectedThread.createdByName}
                      </span>
                      <span>•</span>
                      <span>
                        {getRoleBadgeLabel(selectedThread.createdByRole, lang)}
                      </span>
                      {selectedThread.flatNumber && (
                        <>
                          <span>•</span>
                          <span className="font-mono font-semibold">
                            {lang === "bn" ? "ফ্ল্যাট" : "Flat"}{" "}
                            {selectedThread.flatNumber}
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                {isManagerOrAdmin && (
                  <button
                    type="button"
                    onClick={handleToggleThreadStatus}
                    disabled={updatingStatus}
                    className={`min-h-[44px] inline-flex items-center gap-1.5 px-3.5 rounded-xl border text-xs font-semibold transition-colors shrink-0 ${
                      selectedThread.status === "open"
                        ? "border-emerald-500/30 bg-emerald-500/10 hover:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                        : "border-[#D1D1D6] dark:border-[#2C2C2E] bg-white dark:bg-[#1C1C1E] hover:bg-[#F2F2F7] dark:hover:bg-[#2C2C2E] text-[#111114] dark:text-[#F2F2F7]"
                    }`}
                  >
                    {updatingStatus ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : selectedThread.status === "open" ? (
                      <CheckCircle2 className="w-4 h-4" />
                    ) : (
                      <RotateCcw className="w-4 h-4" />
                    )}
                    <span>
                      {selectedThread.status === "open"
                        ? lang === "bn"
                          ? "সমাধান চিহ্নিত করুন"
                          : "Mark Resolved"
                        : lang === "bn"
                        ? "পুনরায় খুলুন"
                        : "Reopen"}
                    </span>
                  </button>
                )}
              </div>

              {/* Messages Stream */}
              <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-[#FBFBFD] dark:bg-[#0B0B0D]">
                {messagesLoading ? (
                  <div className="h-full flex items-center justify-center gap-2 text-xs text-[#48484A] dark:text-[#AEAEB2]">
                    <Loader2 className="w-4 h-4 animate-spin text-[#007AFF]" />
                    <span>
                      {lang === "bn" ? "লোড হচ্ছে..." : "Loading messages..."}
                    </span>
                  </div>
                ) : messages.length === 0 ? (
                  <div className="h-full flex items-center justify-center text-xs text-[#48484A] dark:text-[#AEAEB2]">
                    {lang === "bn"
                      ? "এখনো কোনো বার্তা নেই।"
                      : "No messages in this thread yet."}
                  </div>
                ) : (
                  messages.map((msg) => {
                    const isMine = msg.senderUid === user?.uid;
                    return (
                      <div
                        key={msg.id}
                        className={`flex flex-col ${
                          isMine ? "items-end" : "items-start"
                        }`}
                      >
                        <div className="flex items-center gap-1.5 mb-1 px-1 text-[11px] text-[#48484A] dark:text-[#AEAEB2]">
                          <span className="font-semibold text-[#1C1C1E] dark:text-[#E5E5EA]">
                            {isMine
                              ? lang === "bn"
                                ? "আপনি"
                                : "You"
                              : msg.senderName}
                          </span>
                          <span className="px-1.5 py-0.5 rounded bg-black/[0.05] dark:bg-white/[0.08] text-[10px] font-semibold">
                            {getRoleBadgeLabel(msg.senderRole, lang)}
                          </span>
                          <span className="font-mono tabular-nums text-[10px]">
                            {formatChatTimestamp(msg.createdAt, lang)}
                          </span>
                        </div>
                        <div
                          className={`max-w-[85%] sm:max-w-[72%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed whitespace-pre-wrap break-words ${
                            isMine
                              ? "bg-[#007AFF] text-white rounded-br-md"
                              : "bg-white dark:bg-[#1C1C1E] border border-[#D1D1D6] dark:border-[#2C2C2E] text-[#111114] dark:text-[#F2F2F7] rounded-bl-md"
                          }`}
                        >
                          {msg.text}
                        </div>
                      </div>
                    );
                  })
                )}
                <div ref={messagesEndRef} />
              </div>

              {/* Message Composer */}
              <div className="p-3 sm:p-4 border-t border-[#D1D1D6] dark:border-[#2C2C2E] bg-white dark:bg-[#1C1C1E]">
                {selectedThread.status === "resolved" && !isManagerOrAdmin && (
                  <p className="text-[11px] text-[#48484A] dark:text-[#AEAEB2] mb-2">
                    {lang === "bn"
                      ? "এই থ্রেডটি সমাধান করা হয়েছে। নতুন বার্তা পাঠালে এটি পুনরায় খোলা হবে।"
                      : "This thread is marked resolved. Sending a reply will reopen it."}
                  </p>
                )}
                <div className="flex items-end gap-2">
                  <textarea
                    value={replyText}
                    onChange={(e) => setReplyText(e.target.value)}
                    onKeyDown={handleComposerKeyDown}
                    rows={2}
                    placeholder={
                      lang === "bn"
                        ? "বার্তা লিখুন... (পাঠাতে Enter চাপুন, নতুন লাইনে Shift+Enter)"
                        : "Write a message... (Enter to send, Shift+Enter for newline)"
                    }
                    className="flex-1 min-h-[48px] max-h-32 resize-y rounded-xl border border-[#D1D1D6] dark:border-[#2C2C2E] bg-[#FBFBFD] dark:bg-[#0B0B0D] px-3.5 py-2.5 text-sm text-[#111114] dark:text-[#F2F2F7] placeholder:text-[#8E8E93] focus:outline-none focus:ring-2 focus:ring-[#007AFF]/40 focus:border-[#007AFF]"
                  />
                  <button
                    type="button"
                    onClick={() => void handleSendMessage()}
                    disabled={sendingReply || !replyText.trim()}
                    className="min-h-[48px] px-4 rounded-xl bg-[#007AFF] hover:bg-[#0066D6] disabled:opacity-50 disabled:cursor-not-allowed text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors shrink-0"
                  >
                    {sendingReply ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Send className="w-4 h-4" />
                    )}
                    <span>{lang === "bn" ? "পাঠান" : "Send"}</span>
                  </button>
                </div>
              </div>
            </>
          )}
        </section>
      </div>

      {/* New Feedback / Issue Modal */}
      {showNewModal && (
        <div
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-[1px] flex items-center justify-center p-4"
          onClick={() => setShowNewModal(false)}
        >
          <div
            className="w-full max-w-lg rounded-2xl border border-[#D1D1D6] dark:border-[#2C2C2E] bg-[#FBFBFD] dark:bg-[#0B0B0D] shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-[#D1D1D6] dark:border-[#2C2C2E] bg-white dark:bg-[#1C1C1E] flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-[#111114] dark:text-[#F2F2F7]">
                  {lang === "bn"
                    ? "নতুন মতামত বা সম্ভাব্য সমস্যা"
                    : "New Feedback / Issue"}
                </h3>
                <p className="text-xs text-[#48484A] dark:text-[#AEAEB2]">
                  {lang === "bn"
                    ? "সরাসরি ভবন অ্যাডমিন ও ম্যানেজারের সাথে ব্যক্তিগতভাবে আলোচনা করুন"
                    : "Start a private conversation with building management"}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowNewModal(false)}
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-[#48484A] hover:text-[#111114] dark:text-[#AEAEB2] dark:hover:text-white"
                aria-label="Close modal"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateThread} className="p-5 space-y-4">
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-[#111114] dark:text-[#F2F2F7]">
                  {lang === "bn" ? "ধরন নির্বাচন করুন" : "Category"}
                </label>
                <select
                  value={newCategory}
                  onChange={(e) =>
                    setNewCategory(e.target.value as FeedbackCategory)
                  }
                  className="w-full min-h-[44px] rounded-xl border border-[#D1D1D6] dark:border-[#2C2C2E] bg-white dark:bg-[#1C1C1E] px-3.5 text-sm text-[#111114] dark:text-[#F2F2F7] focus:outline-none focus:ring-2 focus:ring-[#007AFF]/40 focus:border-[#007AFF]"
                >
                  {CATEGORY_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {lang === "bn" ? opt.labelBn : opt.labelEn}
                    </option>
                  ))}
                </select>
              </div>

              {assignedFlats.length > 1 && (
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-[#111114] dark:text-[#F2F2F7]">
                    {lang === "bn" ? "ফ্ল্যাট" : "Flat"}
                  </label>
                  <select
                    value={newFlat}
                    onChange={(e) => setNewFlat(e.target.value)}
                    className="w-full min-h-[44px] rounded-xl border border-[#D1D1D6] dark:border-[#2C2C2E] bg-white dark:bg-[#1C1C1E] px-3.5 text-sm text-[#111114] dark:text-[#F2F2F7] focus:outline-none focus:ring-2 focus:ring-[#007AFF]/40 focus:border-[#007AFF]"
                  >
                    {assignedFlats.map((flat) => (
                      <option key={flat} value={flat}>
                        Flat {flat}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-[#111114] dark:text-[#F2F2F7]">
                  {lang === "bn" ? "বিষয় *" : "Subject *"}
                </label>
                <input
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
                  className="w-full min-h-[44px] rounded-xl border border-[#D1D1D6] dark:border-[#2C2C2E] bg-white dark:bg-[#1C1C1E] px-3.5 text-sm text-[#111114] dark:text-[#F2F2F7] placeholder:text-[#8E8E93] focus:outline-none focus:ring-2 focus:ring-[#007AFF]/40 focus:border-[#007AFF]"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-[#111114] dark:text-[#F2F2F7]">
                  {lang === "bn" ? "বিস্তারিত বার্তা *" : "First Message *"}
                </label>
                <textarea
                  required
                  rows={4}
                  value={newFirstMessage}
                  onChange={(e) => setNewFirstMessage(e.target.value)}
                  placeholder={
                    lang === "bn"
                      ? "আপনার মতামত বা সম্ভাব্য সমস্যার বিস্তারিত লিখুন..."
                      : "Describe your suggestion, upcoming issue, or question..."
                  }
                  className="w-full rounded-xl border border-[#D1D1D6] dark:border-[#2C2C2E] bg-white dark:bg-[#1C1C1E] px-3.5 py-2.5 text-sm text-[#111114] dark:text-[#F2F2F7] placeholder:text-[#8E8E93] focus:outline-none focus:ring-2 focus:ring-[#007AFF]/40 focus:border-[#007AFF]"
                />
              </div>

              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowNewModal(false)}
                  className="min-h-[44px] px-4 rounded-xl border border-[#D1D1D6] dark:border-[#2C2C2E] bg-white dark:bg-[#1C1C1E] text-xs font-semibold text-[#111114] dark:text-[#F2F2F7]"
                >
                  {lang === "bn" ? "বাতিল" : "Cancel"}
                </button>
                <button
                  type="submit"
                  disabled={creatingThread}
                  className="min-h-[44px] px-4 rounded-xl bg-[#007AFF] hover:bg-[#0066D6] disabled:opacity-50 text-white text-xs font-semibold inline-flex items-center gap-2 transition-colors"
                >
                  {creatingThread && (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  )}
                  <span>
                    {lang === "bn" ? "আলোচনা শুরু করুন" : "Send Feedback"}
                  </span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AppShell>
  );
}
