"use client";

import React, { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { collection, deleteDoc, doc, setDoc } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useAuth } from "@/context/AuthContext";
import { usePreferences } from "@/context/PreferencesContext";
import { NoticeRecord, useWorkspaceData } from "@/context/WorkspaceDataContext";
import { useToast } from "@/components/ToastProvider";
import { getRoleFlags } from "@/lib/rbac";
import { formatShortDate, toLocaleDigits } from "@/lib/formatters";
import AppShell from "@/components/AppShell";
import ConfirmModal from "@/components/ConfirmModal";
import {
  CheckCheck,
  ChevronDown,
  ChevronUp,
  Eye,
  EyeOff,
  Loader2,
  Megaphone,
  Plus,
  Square,
  Trash2,
  Volume2,
  X,
} from "lucide-react";

const URGENT_KEYWORDS = ["urgent", "emergency", "outage", "water", "shutdown", "জরুরি", "বন্ধ"];
const CATEGORIES = ["General", "Maintenance", "Water/Utility", "Committee"] as const;

type NoticeFilter = "all" | "urgent" | "unread";

function isUrgentNotice(n: NoticeRecord): boolean {
  if (n.priority === "urgent") return true;
  return URGENT_KEYWORDS.some((kw) => `${n.title} ${n.body}`.toLowerCase().includes(kw));
}

function hasBanglaText(text: string): boolean {
  return /[\u0980-\u09FF]/.test(text);
}

export default function NoticesPage() {
  const router = useRouter();
  const { user, profile, activeBuildingId, activeMembership, loading: authLoading, isEmailVerified } =
    useAuth();
  const { lang } = usePreferences();
  const {
    notices,
    seenNoticeIds,
    unreadNoticesCount,
    markNoticesRead,
    toggleNoticeRead,
    dataLoading,
  } = useWorkspaceData();
  const { toast } = useToast();

  const { isAdmin, isManagerOrAdmin } = getRoleFlags(
    activeMembership?.role || profile?.role,
    activeMembership?.isFoundingOwner
  );

  const [filter, setFilter] = useState<NoticeFilter>("all");
  const [expandedIds, setExpandedIds] = useState<Set<string>>(new Set());

  // Post Notice Drawer state
  const [showPostDrawer, setShowPostDrawer] = useState(false);
  const [title, setTitle] = useState("");
  const [priority, setPriority] = useState<"normal" | "urgent">("normal");
  const [category, setCategory] = useState<string>("General");
  const [body, setBody] = useState("");
  const [submitting, setSubmitting] = useState(false);

  // Delete confirmation
  const [deleteTargetId, setDeleteTargetId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  // Native Web Speech API TTS
  const [ttsSupported, setTtsSupported] = useState(false);
  const [speakingId, setSpeakingId] = useState<string | null>(null);

  useEffect(() => {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      setTtsSupported(true);
    }
    return () => {
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  useEffect(() => {
    if (!showPostDrawer) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setShowPostDrawer(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [showPostDrawer]);

  useEffect(() => {
    if (!authLoading) {
      if (!user) router.push("/login");
      else if (!isEmailVerified) router.push("/verify-email");
      else if (profile?.mustChangePassword) router.push("/complete-profile");
      else if (!activeMembership || activeMembership.status !== "approved") router.push("/onboarding");
    }
  }, [user, profile?.mustChangePassword, authLoading, isEmailVerified, activeMembership, router]);

  const sortedNotices = useMemo(() => {
    return [...notices].sort((a, b) => {
      const aUrg = isUrgentNotice(a) ? 1 : 0;
      const bUrg = isUrgentNotice(b) ? 1 : 0;
      if (aUrg !== bUrg) return bUrg - aUrg;
      return b.createdAt - a.createdAt;
    });
  }, [notices]);

  const urgentCount = useMemo(
    () => notices.filter((n) => isUrgentNotice(n)).length,
    [notices]
  );

  const filteredNotices = useMemo(() => {
    return sortedNotices.filter((n) => {
      if (filter === "urgent") return isUrgentNotice(n);
      if (filter === "unread") return !seenNoticeIds.has(n.id);
      return true;
    });
  }, [sortedNotices, filter, seenNoticeIds]);

  const handleCardInteract = (notice: NoticeRecord) => {
    if (!seenNoticeIds.has(notice.id)) {
      markNoticesRead([notice.id]);
    }
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(notice.id)) next.delete(notice.id);
      else next.add(notice.id);
      return next;
    });
  };

  const handleToggleSpeak = (e: React.MouseEvent, notice: NoticeRecord) => {
    e.stopPropagation();
    if (!ttsSupported) return;
    const synth = window.speechSynthesis;

    if (speakingId === notice.id) {
      synth.cancel();
      setSpeakingId(null);
      return;
    }

    synth.cancel();
    if (!seenNoticeIds.has(notice.id)) {
      markNoticesRead([notice.id]);
    }

    const text = `${notice.title}. ${notice.body}`;
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = hasBanglaText(text) || lang === "bn" ? "bn-BD" : "en-US";
    utterance.rate = 0.98;
    utterance.onend = () => setSpeakingId((curr) => (curr === notice.id ? null : curr));
    utterance.onerror = () => setSpeakingId((curr) => (curr === notice.id ? null : curr));
    setSpeakingId(notice.id);
    synth.speak(utterance);
  };

  const handleCreateNotice = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user?.uid || !activeBuildingId || !isManagerOrAdmin) return;
    if (!title.trim() || !body.trim()) return;

    try {
      setSubmitting(true);
      const ref = doc(collection(db, "notices"));
      await setDoc(ref, {
        id: ref.id,
        buildingId: activeBuildingId,
        title: title.trim(),
        body: body.trim(),
        priority,
        category,
        createdBy: user.uid,
        createdAt: Date.now(),
      });
      toast.success(
        lang === "bn" ? "নোটিশ প্রকাশিত হয়েছে।" : "Notice published to all residents."
      );
      setTitle("");
      setBody("");
      setPriority("normal");
      setCategory("General");
      setShowPostDrawer(false);
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed to publish notice.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!isAdmin || !deleteTargetId) return;
    try {
      setDeleting(true);
      if (speakingId === deleteTargetId && ttsSupported) {
        window.speechSynthesis.cancel();
        setSpeakingId(null);
      }
      await deleteDoc(doc(db, "notices", deleteTargetId));
      toast.success(lang === "bn" ? "নোটিশ মুছে ফেলা হয়েছে।" : "Notice deleted.");
      setDeleteTargetId(null);
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed to delete notice.");
    } finally {
      setDeleting(false);
    }
  };

  if (
    authLoading ||
    !user ||
    !isEmailVerified ||
    profile?.mustChangePassword ||
    !activeMembership ||
    activeMembership.status !== "approved"
  ) {
    return (
      <div className="min-h-screen bg-[#FBFBFD] dark:bg-[#0B0B0D] flex items-center justify-center">
        <Loader2 className="w-7 h-7 animate-spin text-[#007AFF]" />
      </div>
    );
  }

  const filterTabs: { key: NoticeFilter; label: string; count: number }[] = [
    { key: "all", label: lang === "bn" ? "সব" : "All", count: notices.length },
    { key: "urgent", label: lang === "bn" ? "জরুরি" : "Urgent", count: urgentCount },
    { key: "unread", label: lang === "bn" ? "অপঠিত" : "Unread", count: unreadNoticesCount },
  ];

  return (
    <AppShell
      title={lang === "bn" ? "নোটিশ বোর্ড" : "Notice Board"}
      subtitle={
        lang === "bn"
          ? "ভবন কমিটির আনুষ্ঠানিক ঘোষণা ও সময়সূচি"
          : "Official committee announcements & schedules"
      }
    >
      <div className="space-y-4">
        {/* Top Action & Filter Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-1.5 overflow-x-auto">
            {filterTabs.map((tab) => {
              const active = filter === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setFilter(tab.key)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border whitespace-nowrap transition-colors ${
                    active
                      ? "bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 border-transparent"
                      : "bg-white dark:bg-[#141417] text-zinc-600 dark:text-zinc-300 border-black/[0.08] dark:border-white/[0.08] hover:bg-zinc-50 dark:hover:bg-white/[0.04]"
                  }`}
                >
                  <span>{tab.label}</span>
                  <span
                    className={`px-1.5 py-0.2 rounded-full text-[10px] font-semibold tabular-nums ${
                      active
                        ? "bg-white/20 dark:bg-black/15"
                        : "bg-zinc-100 dark:bg-white/[0.08] text-zinc-600 dark:text-zinc-300"
                    }`}
                  >
                    {toLocaleDigits(tab.count, lang)}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {unreadNoticesCount > 0 && (
              <button
                type="button"
                onClick={() => {
                  markNoticesRead();
                  toast.success(
                    lang === "bn" ? "সব নোটিশ পঠিত হিসেবে চিহ্নিত হয়েছে।" : "All notices marked as read."
                  );
                }}
                className="inline-flex items-center gap-1.5 px-3 h-9 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-white dark:bg-[#141417] text-zinc-700 dark:text-zinc-200 hover:bg-zinc-50 dark:hover:bg-white/[0.04] text-xs font-medium transition-colors"
              >
                <CheckCheck className="w-3.5 h-3.5 text-[#007AFF]" />
                <span>{lang === "bn" ? "সব পঠিত" : "Mark all read"}</span>
              </button>
            )}

            {isManagerOrAdmin && (
              <button
                type="button"
                onClick={() => setShowPostDrawer(true)}
                className="inline-flex items-center gap-1.5 px-3.5 h-9 rounded-lg bg-[#007AFF] hover:bg-[#0066D6] text-white text-xs font-semibold transition-colors"
              >
                <Plus className="w-4 h-4" />
                <span>{lang === "bn" ? "+ নোটিশ দিন" : "Post Notice"}</span>
              </button>
            )}
          </div>
        </div>

        {/* Notices Grid */}
        {dataLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 animate-pulse">
            {[1, 2, 3, 4].map((i) => (
              <div
                key={i}
                className="h-32 rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-white dark:bg-[#141417]"
              />
            ))}
          </div>
        ) : filteredNotices.length === 0 ? (
          <div className="py-12 rounded-xl border border-dashed border-black/[0.1] dark:border-white/[0.1] bg-white dark:bg-[#141417] text-center space-y-2">
            <Megaphone className="w-7 h-7 text-zinc-400 mx-auto" />
            <div className="text-xs font-medium text-zinc-600 dark:text-zinc-400">
              {filter === "unread"
                ? lang === "bn"
                  ? "কোনো অপঠিত নোটিশ নেই।"
                  : "All caught up — no unread notices."
                : filter === "urgent"
                ? lang === "bn"
                  ? "কোনো জরুরি নোটিশ নেই।"
                  : "No urgent notices right now."
                : lang === "bn"
                ? "এখনো কোনো নোটিশ প্রকাশ করা হয়নি।"
                : "No notices posted yet."}
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {filteredNotices.map((n) => {
              const urgent = isUrgentNotice(n);
              const unread = !seenNoticeIds.has(n.id);
              const expanded = expandedIds.has(n.id);
              const isSpeaking = speakingId === n.id;

              return (
                <div
                  key={n.id}
                  onClick={() => handleCardInteract(n)}
                  className={`cursor-pointer rounded-xl border bg-white dark:bg-[#141417] p-4 space-y-3 transition-colors hover:border-black/[0.16] dark:hover:border-white/[0.16] ${
                    urgent
                      ? "border-black/[0.08] dark:border-white/[0.08] border-l-[3px] border-l-red-500"
                      : "border-black/[0.08] dark:border-white/[0.08]"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0 flex-wrap">
                      {unread && (
                        <span
                          className="w-2 h-2 rounded-full bg-[#007AFF] shrink-0"
                          title="Unread"
                        />
                      )}
                      <h3
                        className={`text-sm text-zinc-900 dark:text-zinc-50 ${
                          unread ? "font-semibold" : "font-medium"
                        }`}
                      >
                        {n.title}
                      </h3>
                      {urgent && (
                        <span className="px-1.5 py-0.5 rounded bg-red-500/10 border border-red-500/20 text-[10px] font-semibold text-red-600 dark:text-red-400 shrink-0">
                          {lang === "bn" ? "জরুরি" : "Urgent"}
                        </span>
                      )}
                      {n.category && (
                        <span className="px-1.5 py-0.5 rounded bg-zinc-100 dark:bg-white/[0.08] text-[10px] font-medium text-zinc-600 dark:text-zinc-300 shrink-0">
                          {n.category}
                        </span>
                      )}
                    </div>

                    <span className="text-[11px] font-mono text-zinc-400 dark:text-zinc-500 tabular-nums shrink-0">
                      {formatShortDate(n.createdAt, lang)}
                    </span>
                  </div>

                  <p
                    className={`text-xs text-zinc-600 dark:text-zinc-300 leading-relaxed whitespace-pre-line ${
                      expanded ? "" : "line-clamp-3"
                    }`}
                  >
                    {n.body}
                  </p>

                  {/* Card Footer Controls */}
                  <div className="pt-2 border-t border-black/[0.05] dark:border-white/[0.06] flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      {ttsSupported && (
                        <button
                          type="button"
                          onClick={(e) => handleToggleSpeak(e, n)}
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-medium border transition-colors ${
                            isSpeaking
                              ? "border-[#007AFF] bg-[#007AFF]/10 text-[#007AFF] dark:text-[#0A84FF]"
                              : "border-black/[0.08] dark:border-white/[0.08] text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-white/[0.05]"
                          }`}
                        >
                          {isSpeaking ? (
                            <>
                              <Square className="w-3 h-3 fill-current" />
                              <span>{lang === "bn" ? "থামুন" : "Stop"}</span>
                            </>
                          ) : (
                            <>
                              <Volume2 className="w-3.5 h-3.5" />
                              <span>{lang === "bn" ? "শুনুন" : "Listen"}</span>
                            </>
                          )}
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleNoticeRead(n.id);
                        }}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-white/[0.05] transition-colors"
                      >
                        {unread ? (
                          <>
                            <Eye className="w-3 h-3" />
                            <span>{lang === "bn" ? "পঠিত করুন" : "Mark read"}</span>
                          </>
                        ) : (
                          <>
                            <EyeOff className="w-3 h-3" />
                            <span>{lang === "bn" ? "অপঠিত করুন" : "Mark unread"}</span>
                          </>
                        )}
                      </button>
                    </div>

                    <div className="flex items-center gap-1">
                      <span className="inline-flex items-center gap-0.5 text-[11px] text-zinc-400">
                        {expanded ? (
                          <ChevronUp className="w-3.5 h-3.5" />
                        ) : (
                          <ChevronDown className="w-3.5 h-3.5" />
                        )}
                      </span>
                      {isAdmin && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setDeleteTargetId(n.id);
                          }}
                          className="p-1 rounded-md hover:bg-red-500/10 text-zinc-400 hover:text-red-600 dark:hover:text-red-400 transition-colors"
                          title="Delete Notice"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Slide-Over Post Notice Drawer */}
      {showPostDrawer && isManagerOrAdmin && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <div
            className="fixed inset-0 bg-black/40 backdrop-blur-[1px]"
            onClick={() => setShowPostDrawer(false)}
          />
          <aside className="relative z-10 w-full max-w-[460px] h-full bg-white dark:bg-[#141417] border-l border-black/[0.08] dark:border-white/[0.08] flex flex-col shadow-2xl">
            <div className="px-5 py-4 border-b border-black/[0.08] dark:border-white/[0.08] flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-[#007AFF]/10 text-[#007AFF] flex items-center justify-center">
                  <Megaphone className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-50">
                    {lang === "bn" ? "নতুন নোটিশ প্রকাশ করুন" : "Post Building Notice"}
                  </h3>
                  <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                    Broadcast announcement to all residents
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowPostDrawer(false)}
                className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 hover:bg-black/[0.04] dark:hover:bg-white/[0.06]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form
              id="post-notice-form"
              onSubmit={handleCreateNotice}
              className="flex-1 overflow-y-auto p-5 space-y-4"
            >
              <div>
                <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
                  Title *
                </label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Overhead Water Tank Cleaning Schedule"
                  className="w-full px-3 py-2 text-xs rounded-lg bg-[#FBFBFD] dark:bg-[#0B0B0D] border border-black/[0.08] dark:border-white/[0.08] text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-[#007AFF]/40"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
                  Priority
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {(["normal", "urgent"] as const).map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => setPriority(p)}
                      className={`py-2 px-3 rounded-lg text-xs font-medium border capitalize transition-colors ${
                        priority === p
                          ? p === "urgent"
                            ? "border-red-500 bg-red-500/10 text-red-600 dark:text-red-400"
                            : "border-[#007AFF] bg-[#007AFF]/10 text-[#007AFF] dark:text-[#0A84FF]"
                          : "border-black/[0.08] dark:border-white/[0.08] text-zinc-600 dark:text-zinc-300"
                      }`}
                    >
                      {p === "urgent" ? "Urgent (Pinned)" : "Normal"}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
                  Category
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {CATEGORIES.map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setCategory(cat)}
                      className={`py-2 px-3 rounded-lg text-xs font-medium border transition-colors ${
                        category === cat
                          ? "border-[#007AFF] bg-[#007AFF]/10 text-[#007AFF] dark:text-[#0A84FF]"
                          : "border-black/[0.08] dark:border-white/[0.08] text-zinc-600 dark:text-zinc-300"
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
                  Announcement Message *
                </label>
                <textarea
                  rows={6}
                  required
                  value={body}
                  onChange={(e) => setBody(e.target.value)}
                  placeholder="Write details, dates, timings, or resident instructions (English or বাংলা)..."
                  className="w-full px-3 py-2 text-xs rounded-lg bg-[#FBFBFD] dark:bg-[#0B0B0D] border border-black/[0.08] dark:border-white/[0.08] text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-[#007AFF]/40"
                />
              </div>
            </form>

            <div className="px-5 py-3.5 border-t border-black/[0.08] dark:border-white/[0.08] flex items-center justify-end gap-2 bg-[#FBFBFD] dark:bg-[#18181C]">
              <button
                type="button"
                onClick={() => setShowPostDrawer(false)}
                className="px-3.5 py-2 rounded-lg text-xs font-medium border border-black/[0.08] dark:border-white/[0.08] text-zinc-700 dark:text-zinc-300 hover:bg-black/[0.03] dark:hover:bg-white/[0.05]"
              >
                {lang === "bn" ? "বাতিল" : "Cancel"}
              </button>
              <button
                type="submit"
                form="post-notice-form"
                disabled={submitting}
                className="px-4 py-2 rounded-lg bg-[#007AFF] hover:bg-[#0066D6] text-white text-xs font-semibold disabled:opacity-50 inline-flex items-center gap-1.5"
              >
                {submitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>{lang === "bn" ? "প্রকাশ করুন" : "Publish Notice"}</span>
              </button>
            </div>
          </aside>
        </div>
      )}

      <ConfirmModal
        open={Boolean(deleteTargetId)}
        title={lang === "bn" ? "নোটিশ মুছে ফেলুন" : "Delete Notice"}
        description="Are you sure you want to permanently remove this notice for all building residents?"
        confirmLabel={lang === "bn" ? "মুছে ফেলুন" : "Delete"}
        destructive
        loading={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTargetId(null)}
      />
    </AppShell>
  );
}
