"use client";

import React, { useEffect, useId, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { collection, deleteDoc, doc, setDoc } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useAuth } from "@/context/AuthContext";
import { usePreferences } from "@/context/PreferencesContext";
import { useSeniorPreferences } from "@/context/SeniorPreferencesContext";
import { NoticeRecord, useWorkspaceData } from "@/context/WorkspaceDataContext";
import { useToast } from "@/components/ToastProvider";
import { getRoleFlags } from "@/lib/rbac";
import { formatShortDate, toLocaleDigits } from "@/lib/formatters";
import { useWebSpeech } from "@/lib/webSpeech";
import AppShell from "@/components/AppShell";
import ConfirmModal from "@/components/ConfirmModal";
import Card from "@/components/ui/Card";
import Button from "@/components/ui/Button";
import EmptyStateCard from "@/components/ui/EmptyStateCard";
import AudioReadButton from "@/components/ui/AudioReadButton";
import AccessibleDialog, {
  DialogCloseButton,
} from "@/components/ui/AccessibleDialog";
import FormField, {
  oeInputClass,
  oeTextareaClass,
} from "@/components/ui/FormField";
import { DashboardPageSkeleton } from "@/components/ui/BashaCareSkeleton";
import {
  CheckCheck,
  ChevronDown,
  ChevronUp,
  Eye,
  EyeOff,
  Megaphone,
  Plus,
  Trash2,
} from "lucide-react";

const URGENT_KEYWORDS = [
  "urgent",
  "emergency",
  "outage",
  "water",
  "shutdown",
  "জরুরি",
  "বন্ধ",
];
const CATEGORIES = ["General", "Maintenance", "Water/Utility", "Committee"] as const;

type NoticeFilter = "all" | "urgent" | "unread";

function isUrgentNotice(n: NoticeRecord): boolean {
  if (n.priority === "urgent") return true;
  return URGENT_KEYWORDS.some((kw) =>
    `${n.title} ${n.body}`.toLowerCase().includes(kw)
  );
}

function hasBanglaText(text: string): boolean {
  return /[\u0980-\u09FF]/.test(text);
}

export default function NoticesPage() {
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
  const { easyMode } = useSeniorPreferences();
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

  const postTitleId = useId();
  const postDescId = useId();

  const {
    isSupported: ttsSupported,
    loadingId: speechLoadingId,
    speakingId,
    speak,
    stop: stopSpeech,
  } = useWebSpeech(lang);

  useEffect(() => {
    if (!authLoading) {
      if (!user) router.push("/login");
      else if (!isEmailVerified) router.push("/verify-email");
      else if (profile?.mustChangePassword) router.push("/complete-profile");
      else if (!activeMembership || activeMembership.status !== "approved")
        router.push("/onboarding");
    }
  }, [
    user,
    profile?.mustChangePassword,
    authLoading,
    isEmailVerified,
    activeMembership,
    router,
  ]);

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

  const handleToggleSpeak = (notice: NoticeRecord) => {
    if (!ttsSupported) return;
    if (speakingId === notice.id || speechLoadingId === notice.id) {
      stopSpeech();
      return;
    }
    if (!seenNoticeIds.has(notice.id)) {
      markNoticesRead([notice.id]);
    }
    const text = `${notice.title}. ${notice.body}`;
    const noticeLang = hasBanglaText(text) || lang === "bn" ? "bn" : "en";
    void speak(notice.id, text, noticeLang);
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
        lang === "bn"
          ? "নোটিশ প্রকাশিত হয়েছে।"
          : "Notice published to all residents."
      );
      setTitle("");
      setBody("");
      setPriority("normal");
      setCategory("General");
      setShowPostDrawer(false);
    } catch (err: unknown) {
      toast.error(
        err instanceof Error ? err.message : "Failed to publish notice."
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!isAdmin || !deleteTargetId) return;
    try {
      setDeleting(true);
      if (
        (speakingId === deleteTargetId || speechLoadingId === deleteTargetId) &&
        ttsSupported
      ) {
        stopSpeech();
      }
      await deleteDoc(doc(db, "notices", deleteTargetId));
      toast.success(
        lang === "bn" ? "নোটিশ মুছে ফেলা হয়েছে।" : "Notice deleted."
      );
      setDeleteTargetId(null);
    } catch (err: unknown) {
      toast.error(
        err instanceof Error ? err.message : "Failed to delete notice."
      );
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
    return <DashboardPageSkeleton />;
  }

  const filterTabs: { key: NoticeFilter; label: string; count: number }[] = [
    { key: "all", label: lang === "bn" ? "সব" : "All", count: notices.length },
    {
      key: "urgent",
      label: lang === "bn" ? "জরুরি" : "Urgent",
      count: urgentCount,
    },
    {
      key: "unread",
      label: lang === "bn" ? "অপঠিত" : "Unread",
      count: unreadNoticesCount,
    },
  ];

  return (
    <AppShell
      title={lang === "bn" ? "নোটিশ বোর্ড" : "Notices"}
      subtitle={
        lang === "bn"
          ? "ভবন কমিটির আনুষ্ঠানিক ঘোষণা ও সময়সূচি"
          : "Official building announcements & schedules"
      }
    >
      <div className="space-y-4">
        {/* Top Action & Filter Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            {filterTabs.map((tab) => {
              const active = filter === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setFilter(tab.key)}
                  className={`min-h-touch inline-flex items-center gap-2 px-4 py-2 rounded-pill text-xs sm:text-sm font-bold border whitespace-nowrap transition-colors ${
                    active
                      ? "bg-primary text-on-primary border-transparent"
                      : "bg-surface-container-lowest text-fg-muted border-outline-variant hover:bg-surface-container hover:text-fg"
                  }`}
                >
                  <span>{tab.label}</span>
                  <span
                    className={`px-2 py-0.5 rounded-pill text-xs font-mono tabular-nums ${
                      active
                        ? "bg-on-primary/20 text-on-primary"
                        : "bg-surface-container-high text-fg"
                    }`}
                  >
                    {toLocaleDigits(tab.count, lang)}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {unreadNoticesCount > 0 && (
              <Button
                variant="outline"
                size="md"
                onClick={() => {
                  markNoticesRead();
                  toast.success(
                    lang === "bn"
                      ? "সব নোটিশ পঠিত হিসেবে চিহ্নিত হয়েছে।"
                      : "All notices marked as read."
                  );
                }}
                leftIcon={<CheckCheck className="w-4 h-4 text-primary" />}
              >
                {lang === "bn" ? "সব পঠিত" : "Mark all read"}
              </Button>
            )}

            {isManagerOrAdmin && (
              <Button
                variant="primary"
                size="md"
                onClick={() => setShowPostDrawer(true)}
                leftIcon={<Plus className="w-4 h-4" />}
              >
                {lang === "bn" ? "নতুন নোটিশ দিন" : "Post Notice"}
              </Button>
            )}
          </div>
        </div>

        {/* Notices Grid */}
        {dataLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 animate-pulse">
            {[1, 2, 3, 4].map((i) => (
              <div
                key={i}
                className="h-36 rounded-card border border-outline-variant bg-surface-container-lowest"
              />
            ))}
          </div>
        ) : filteredNotices.length === 0 ? (
          <EmptyStateCard
            icon={<Megaphone className="w-6 h-6 text-tertiary" />}
            title={
              filter === "unread"
                ? lang === "bn"
                  ? "কোনো অপঠিত নোটিশ নেই"
                  : "All caught up"
                : filter === "urgent"
                ? lang === "bn"
                  ? "কোনো জরুরি নোটিশ নেই"
                  : "No urgent notices"
                : lang === "bn"
                ? "এখনো কোনো নোটিশ নেই"
                : "No notices posted yet"
            }
            description={
              filter === "unread"
                ? lang === "bn"
                  ? "আপনি সব নোটিশ পড়েছেন।"
                  : "You have read every building notice."
                : lang === "bn"
                ? "ভবন কমিটি কোনো ঘোষণা প্রকাশ করলে এখানে দেখা যাবে।"
                : "Announcements from your building committee will appear here."
            }
          />
        ) : (
          <div
            className={`grid gap-4 ${
              easyMode ? "grid-cols-1" : "grid-cols-1 md:grid-cols-2"
            }`}
          >
            {filteredNotices.map((n) => {
              const urgent = isUrgentNotice(n);
              const unread = !seenNoticeIds.has(n.id);
              const expanded = expandedIds.has(n.id);
              const isLoadingSpeech = speechLoadingId === n.id;
              const isSpeaking = speakingId === n.id;

              return (
                <Card
                  key={n.id}
                  variant={urgent ? "peach" : unread ? "muted" : "default"}
                  padding="md"
                  onClick={() => handleCardInteract(n)}
                  className={`cursor-pointer space-y-3 transition-colors hover:border-primary ${
                    urgent ? "border-l-[4px] border-l-danger" : ""
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0 flex-wrap">
                      {unread && (
                        <span
                          className="w-2.5 h-2.5 rounded-full bg-primary shrink-0"
                          aria-label={lang === "bn" ? "অপঠিত" : "Unread"}
                          title="Unread"
                        />
                      )}
                      <h3
                        className={`text-base text-fg leading-snug ${
                          unread ? "font-bold" : "font-semibold"
                        }`}
                      >
                        {n.title}
                      </h3>
                      {urgent && (
                        <span className="px-2.5 py-0.5 rounded-pill bg-danger-container border border-danger/35 text-xs font-bold text-on-danger-container shrink-0">
                          {lang === "bn" ? "জরুরি" : "Urgent"}
                        </span>
                      )}
                      {n.category && (
                        <span className="px-2.5 py-0.5 rounded-pill bg-surface-container border border-outline-variant text-xs font-semibold text-fg-muted shrink-0">
                          {n.category}
                        </span>
                      )}
                    </div>

                    <span className="text-xs font-mono text-fg-muted tabular-nums shrink-0">
                      {formatShortDate(n.createdAt, lang)}
                    </span>
                  </div>

                  <p
                    className={`text-sm text-fg/90 leading-relaxed whitespace-pre-line ${
                      expanded ? "" : "line-clamp-3"
                    }`}
                  >
                    {n.body}
                  </p>

                  {/* Card Footer Controls */}
                  <div
                    className="pt-2.5 border-t border-outline-variant/60 flex flex-wrap items-center justify-between gap-2"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      {ttsSupported && (
                        <AudioReadButton
                          isPlaying={isSpeaking}
                          isLoading={isLoadingSpeech}
                          isSupported={ttsSupported}
                          lang={lang}
                          listenLabel={lang === "bn" ? "শুনুন" : "Listen"}
                          stopLabel={lang === "bn" ? "থামুন" : "Stop"}
                          onPlay={() => handleToggleSpeak(n)}
                          onStop={stopSpeech}
                          variant="outline"
                        />
                      )}

                      <button
                        type="button"
                        onClick={() => toggleNoticeRead(n.id)}
                        className="min-h-touch inline-flex items-center gap-1.5 px-3 py-1.5 rounded-button text-xs font-semibold text-fg-muted hover:text-fg hover:bg-surface-container transition-colors"
                      >
                        {unread ? (
                          <>
                            <Eye className="w-4 h-4" />
                            <span>
                              {lang === "bn" ? "পঠিত করুন" : "Mark read"}
                            </span>
                          </>
                        ) : (
                          <>
                            <EyeOff className="w-4 h-4" />
                            <span>
                              {lang === "bn" ? "অপঠিত করুন" : "Mark unread"}
                            </span>
                          </>
                        )}
                      </button>
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => handleCardInteract(n)}
                        aria-label={expanded ? "Collapse notice" : "Expand notice"}
                        className="min-h-touch min-w-[44px] inline-flex items-center justify-center rounded-button text-fg-muted hover:text-fg hover:bg-surface-container"
                      >
                        {expanded ? (
                          <ChevronUp className="w-4 h-4" />
                        ) : (
                          <ChevronDown className="w-4 h-4" />
                        )}
                      </button>
                      {isAdmin && (
                        <button
                          type="button"
                          onClick={() => setDeleteTargetId(n.id)}
                          className="min-h-touch min-w-[44px] inline-flex items-center justify-center rounded-button hover:bg-danger-container text-fg-muted hover:text-danger transition-colors"
                          aria-label="Delete Notice"
                          title="Delete Notice"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                </Card>
              );
            })}
          </div>
        )}
      </div>

      {/* Accessible Slide-Over Post Notice Drawer */}
      {isManagerOrAdmin && (
        <AccessibleDialog
          open={showPostDrawer}
          onClose={() => !submitting && setShowPostDrawer(false)}
          titleId={postTitleId}
          descriptionId={postDescId}
          variant="drawer"
          disableBackdropClose={submitting}
          disableEscape={submitting}
        >
          <div className="px-5 py-4 border-b border-outline-variant flex items-center justify-between gap-3 shrink-0">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-icon bg-tertiary-container text-on-tertiary-container border border-tertiary/25 flex items-center justify-center shrink-0">
                <Megaphone className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h3 id={postTitleId} className="type-title-md text-fg truncate">
                  {lang === "bn" ? "নতুন নোটিশ প্রকাশ করুন" : "Post Building Notice"}
                </h3>
                <p id={postDescId} className="text-xs text-fg-muted truncate">
                  Broadcast announcement to all residents
                </p>
              </div>
            </div>
            <DialogCloseButton
              onClick={() => setShowPostDrawer(false)}
              disabled={submitting}
            />
          </div>

          <form
            id="post-notice-form"
            onSubmit={handleCreateNotice}
            className="flex-1 overflow-y-auto p-5 space-y-4"
          >
            <FormField id="notice-title-input" label="Title" required>
              <input
                id="notice-title-input"
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Overhead Water Tank Cleaning Schedule"
                className={oeInputClass}
              />
            </FormField>

            <div className="space-y-1.5">
              <span className="block text-sm font-bold text-fg">Priority</span>
              <div className="grid grid-cols-2 gap-2">
                {(["normal", "urgent"] as const).map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setPriority(p)}
                    className={`min-h-touch py-2 px-3 rounded-button text-xs font-bold border-[1.5px] capitalize transition-colors ${
                      priority === p
                        ? p === "urgent"
                          ? "border-danger bg-danger-container text-on-danger-container"
                          : "border-primary bg-secondary-container text-on-secondary-container"
                        : "border-outline-variant text-fg-muted hover:bg-surface-container"
                    }`}
                  >
                    {p === "urgent" ? "Urgent (Pinned)" : "Normal"}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <span className="block text-sm font-bold text-fg">Category</span>
              <div className="grid grid-cols-2 gap-2">
                {CATEGORIES.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCategory(cat)}
                    className={`min-h-touch py-2 px-3 rounded-button text-xs font-bold border-[1.5px] transition-colors ${
                      category === cat
                        ? "border-primary bg-secondary-container text-on-secondary-container"
                        : "border-outline-variant text-fg-muted hover:bg-surface-container"
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </div>

            <FormField
              id="notice-body-input"
              label="Announcement Message"
              required
            >
              <textarea
                id="notice-body-input"
                rows={6}
                required
                value={body}
                onChange={(e) => setBody(e.target.value)}
                placeholder="Write details, dates, timings, or resident instructions (English or বাংলা)..."
                className={oeTextareaClass}
              />
            </FormField>
          </form>

          <div className="px-5 py-4 border-t border-outline-variant flex items-center justify-end gap-2.5 bg-surface-container-low shrink-0">
            <Button
              variant="outline"
              size="md"
              onClick={() => setShowPostDrawer(false)}
              disabled={submitting}
            >
              {lang === "bn" ? "বাতিল" : "Cancel"}
            </Button>
            <Button
              type="submit"
              form="post-notice-form"
              variant="primary"
              size="md"
              loading={submitting}
            >
              {lang === "bn" ? "প্রকাশ করুন" : "Publish Notice"}
            </Button>
          </div>
        </AccessibleDialog>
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
