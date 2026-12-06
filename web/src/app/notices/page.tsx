"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { collection, deleteDoc, doc, setDoc } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useAuth } from "@/context/AuthContext";
import { usePreferences } from "@/context/PreferencesContext";
import { useWorkspaceData } from "@/context/WorkspaceDataContext";
import { useToast } from "@/components/ToastProvider";
import { getRoleFlags } from "@/lib/rbac";
import { formatShortDate } from "@/lib/formatters";
import AppShell from "@/components/AppShell";
import ConfirmModal from "@/components/ConfirmModal";
import { Loader2, Megaphone, Plus, Trash2, X } from "lucide-react";

const URGENT_KEYWORDS = ["urgent", "emergency", "outage", "water", "shutdown", "জরুরি", "বন্ধ"];

export default function NoticesPage() {
  const router = useRouter();
  const { user, profile, activeBuildingId, activeMembership, loading: authLoading, isEmailVerified } =
    useAuth();
  const { lang } = usePreferences();
  const { notices, dataLoading, markNoticesRead } = useWorkspaceData();
  const { toast } = useToast();

  const { isAdmin, isManagerOrAdmin } = getRoleFlags(
    activeMembership?.role || profile?.role,
    activeMembership?.isFoundingOwner
  );

  const [showPostModal, setShowPostModal] = useState(false);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [deleteTargetId, setDeleteTargetId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (!authLoading) {
      if (!user) router.push("/login");
      else if (!isEmailVerified) router.push("/verify-email");
      else if (profile?.mustChangePassword) router.push("/complete-profile");
      else if (!activeMembership || activeMembership.status !== "approved") router.push("/onboarding");
    }
  }, [user, profile?.mustChangePassword, authLoading, isEmailVerified, activeMembership, router]);

  useEffect(() => {
    if (notices.length > 0) {
      markNoticesRead(notices.map((n) => n.id));
    }
  }, [notices, markNoticesRead]);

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
        createdBy: user.uid,
        createdAt: Date.now(),
      });
      toast.success("Notice published to all residents.");
      setTitle("");
      setBody("");
      setShowPostModal(false);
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
      await deleteDoc(doc(db, "notices", deleteTargetId));
      toast.success("Notice deleted.");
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

  return (
    <AppShell title="Building Notices" subtitle="Official committee announcements & schedules">
      <div className="space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold tracking-tight text-slate-900 dark:text-zinc-100">
              {lang === "bn" ? "ভবনের নোটিশ বোর্ড" : "Notice Board"}
            </h2>
            <p className="text-xs text-slate-500 dark:text-zinc-400">
              {notices.length} announcement(s)
            </p>
          </div>
          {isManagerOrAdmin && (
            <button
              type="button"
              onClick={() => setShowPostModal(true)}
              className="inline-flex items-center gap-1.5 px-3.5 h-9 rounded-lg bg-[#007AFF] hover:bg-[#0062cc] text-white text-xs font-semibold"
            >
              <Plus className="w-4 h-4" />
              <span>Post Notice</span>
            </button>
          )}
        </div>

        {dataLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 animate-pulse">
            {[1, 2, 3, 4].map((i) => (
              <div
                key={i}
                className="h-28 rounded-xl border border-slate-200 dark:border-[#26262c] bg-white dark:bg-[#141417]"
              />
            ))}
          </div>
        ) : notices.length === 0 ? (
          <div className="py-12 rounded-xl border border-dashed border-slate-200 dark:border-[#26262c] bg-white dark:bg-[#141417] text-center space-y-2">
            <Megaphone className="w-7 h-7 text-slate-400 mx-auto" />
            <div className="text-xs font-semibold text-slate-700 dark:text-zinc-300">
              No notices posted yet
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {notices.map((n) => {
              const urgent = URGENT_KEYWORDS.some((kw) =>
                `${n.title} ${n.body}`.toLowerCase().includes(kw)
              );
              return (
                <div
                  key={n.id}
                  className="p-4 rounded-xl border border-slate-200 dark:border-[#26262c] bg-white dark:bg-[#141417] space-y-2"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <h3 className="text-sm font-semibold text-slate-900 dark:text-zinc-100 truncate">
                        {n.title}
                      </h3>
                      {urgent && (
                        <span className="px-1.5 py-0.5 rounded bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 text-[10px] font-semibold text-red-700 dark:text-red-300 shrink-0">
                          Urgent
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="text-[11px] font-mono text-slate-400 dark:text-zinc-500 tabular-nums">
                        {formatShortDate(n.createdAt, lang)}
                      </span>
                      {isAdmin && (
                        <button
                          type="button"
                          onClick={() => setDeleteTargetId(n.id)}
                          className="p-1 rounded hover:bg-red-50 dark:hover:bg-red-950/40 text-slate-400 hover:text-red-600"
                          title="Delete Notice"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-zinc-300 leading-relaxed whitespace-pre-line">
                    {n.body}
                  </p>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Post Notice Modal */}
      {showPostModal && isManagerOrAdmin && (
        <div
          className="fixed inset-0 z-[75] bg-black/45 flex items-center justify-center p-4"
          onClick={() => !submitting && setShowPostModal(false)}
        >
          <div
            className="w-full max-w-md rounded-xl border border-slate-200 dark:border-[#26262c] bg-white dark:bg-[#141417] p-5 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900 dark:text-zinc-100">
                Post Building Notice
              </h3>
              <button
                type="button"
                onClick={() => setShowPostModal(false)}
                className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-zinc-200"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleCreateNotice} className="space-y-3">
              <input
                type="text"
                required
                placeholder="Notice title..."
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-[#26262c] bg-slate-50 dark:bg-[#1c1c21] text-xs text-slate-900 dark:text-zinc-100 focus:ring-2 focus:ring-[#007AFF] focus:outline-none"
              />
              <textarea
                required
                rows={4}
                placeholder="Notice details..."
                value={body}
                onChange={(e) => setBody(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-[#26262c] bg-slate-50 dark:bg-[#1c1c21] text-xs text-slate-900 dark:text-zinc-100 focus:ring-2 focus:ring-[#007AFF] focus:outline-none"
              />
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setShowPostModal(false)}
                  className="flex-1 py-2 rounded-lg border border-slate-200 dark:border-[#26262c] text-xs font-semibold text-slate-700 dark:text-zinc-300"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="flex-1 py-2 rounded-lg bg-[#007AFF] hover:bg-[#0062cc] text-white text-xs font-semibold disabled:opacity-50"
                >
                  {submitting ? "Publishing..." : "Publish Notice"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmModal
        open={Boolean(deleteTargetId)}
        title="Delete Building Notice?"
        description="This notice will be permanently removed for all residents."
        confirmLabel="Delete Notice"
        destructive
        loading={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTargetId(null)}
      />
    </AppShell>
  );
}
