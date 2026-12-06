"use client";

import React, { useEffect, useMemo, useState } from "react";
import { collection, doc, setDoc } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useAuth, getAssignedFlats } from "@/context/AuthContext";
import { useI18n } from "@/context/I18nContext";
import { useWorkspaceData } from "@/context/WorkspaceDataContext";
import { useToast } from "@/components/ToastProvider";
import { getRoleFlags } from "@/lib/rbac";
import { useSpeechInput } from "@/lib/useSpeechInput";
import { Loader2, Mic, Square, Wrench, X } from "lucide-react";

const DHAKA_PRESETS: {
  titleEn: string;
  titleBn: string;
  category: "Plumbing" | "Electrical" | "Lift/Generator" | "Civil";
  scope: "flat" | "common";
}[] = [
  { titleEn: "Tap / Pipe Leak", titleBn: "কল বা পাইপ লিক", category: "Plumbing", scope: "flat" },
  { titleEn: "Toilet Flush", titleBn: "টয়লেট ফ্লাশ সমস্যা", category: "Plumbing", scope: "flat" },
  { titleEn: "AC Not Cooling", titleBn: "এসি ঠান্ডা হচ্ছে না", category: "Electrical", scope: "flat" },
  { titleEn: "Switch / Breaker Trip", titleBn: "সুইচ বা ব্রেকার ট্রিপ", category: "Electrical", scope: "flat" },
  { titleEn: "Door / Lock Issue", titleBn: "দরজা বা তালা সমস্যা", category: "Civil", scope: "flat" },
  { titleEn: "Wall Damp / Seepage", titleBn: "দেয়ালের ড্যাম্প/পানি চুঁইয়ে পড়া", category: "Plumbing", scope: "flat" },
  { titleEn: "Lift Problem", titleBn: "লিফট সমস্যা", category: "Lift/Generator", scope: "common" },
  { titleEn: "Water Shortage", titleBn: "পানির সমস্যা", category: "Plumbing", scope: "common" },
];

export default function CreateTicketModal() {
  const { user, profile, activeBuildingId, activeMembership } = useAuth();
  const { lang, t } = useI18n();
  const { createModalOpen, closeCreateTicketModal, openTicketDrawer } = useWorkspaceData();
  const { toast } = useToast();

  const { isManagerOrAdmin } = getRoleFlags(
    activeMembership?.role || profile?.role,
    activeMembership?.isFoundingOwner
  );

  const assignedFlats = useMemo(
    () =>
      getAssignedFlats(
        activeMembership || (profile?.flatId ? { flatId: profile.flatId } : null)
      ),
    [activeMembership, profile?.flatId]
  );

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState<"Plumbing" | "Electrical" | "Lift/Generator" | "Civil">("Plumbing");
  const [scope, setScope] = useState<"flat" | "common">("flat");
  const [flatId, setFlatId] = useState("");
  const [isInterFlat, setIsInterFlat] = useState(false);
  const [preferredSlot, setPreferredSlot] = useState<"9AM-12PM" | "12PM-5PM" | "5PM-9PM">("9AM-12PM");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const speechInput = useSpeechInput(lang, (spoken) => {
    setDescription((prev) => {
      const existing = prev.trim();
      return existing ? `${existing} ${spoken}` : spoken;
    });
  });

  useEffect(() => {
    if (createModalOpen) {
      setTitle("");
      setDescription("");
      setCategory("Plumbing");
      setScope("flat");
      setFlatId(assignedFlats[0] || activeMembership?.flatId || profile?.flatId || "");
      setIsInterFlat(false);
      setPreferredSlot("9AM-12PM");
      setError(null);
    } else if (speechInput.isListening) {
      speechInput.stopListening();
    }
  }, [createModalOpen, assignedFlats, activeMembership?.flatId, profile?.flatId, speechInput]);

  useEffect(() => {
    if (!createModalOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !submitting) closeCreateTicketModal();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [createModalOpen, submitting, closeCreateTicketModal]);

  if (!createModalOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user?.uid || !activeBuildingId) {
      setError("Missing authenticated user or activeBuildingId.");
      return;
    }

    const cleanTitle = title.trim();
    const cleanDesc = description.trim();
    const candidateFlat = flatId.trim().toUpperCase();
    const resolvedFlatId =
      scope === "common"
        ? "COMMON"
        : isManagerOrAdmin
        ? candidateFlat
        : assignedFlats.includes(candidateFlat)
        ? candidateFlat
        : assignedFlats[0] || candidateFlat;

    if (!cleanTitle || !cleanDesc) {
      setError("Title and Description are required.");
      return;
    }
    if (scope === "flat" && !resolvedFlatId) {
      setError("Flat Unit ID is required for flat tickets.");
      return;
    }

    try {
      setSubmitting(true);
      setError(null);

      const ticketRef = doc(collection(db, "tickets"));
      const otp = String(Math.floor(1000 + Math.random() * 9000));

      await setDoc(ticketRef, {
        id: ticketRef.id,
        buildingId: activeBuildingId,
        flatId: resolvedFlatId,
        title: cleanTitle,
        description: cleanDesc,
        category,
        scope,
        isInterFlat: scope === "flat" ? isInterFlat : false,
        preferredSlot,
        status: "open",
        vendorName: "",
        vendorPhone: "",
        partsCost: 0,
        laborCost: 0,
        pettyCashCost: 0,
        totalCost: 0,
        paidFrom: "petty_cash",
        chargedTo: scope === "common" ? "common_fund" : "flat",
        isEmergencyOverride: false,
        emergencyReason: "",
        isLocked: false,
        completionOtp: otp,
        createdBy: user.uid,
        createdAt: Date.now(),
      });

      toast.success(
        lang === "bn"
          ? `টিকিট জমা হয়েছে (${resolvedFlatId})`
          : `Repair ticket submitted (${resolvedFlatId})`
      );
      closeCreateTicketModal();
      openTicketDrawer(ticketRef.id);
    } catch (err: unknown) {
      console.error("Could not raise ticket:", err);
      setError(err instanceof Error ? err.message : "Failed to submit ticket.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[75] bg-black/45 flex items-center justify-center p-4 no-print"
      onClick={() => !submitting && closeCreateTicketModal()}
    >
      <div
        className="w-full max-w-lg rounded-2xl bg-white dark:bg-[#1C1C1E] border border-[#D1D1D6] dark:border-[#2C2C2E] p-6 max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-1">
          <div className="flex items-center gap-2">
            <div className="p-2 rounded-xl bg-[#007AFF]/10 text-[#007AFF]">
              <Wrench className="w-4 h-4" />
            </div>
            <h3 className="text-base font-bold text-[#111114] dark:text-[#F2F2F7]">
              {t("raiseTicketTitle")}
            </h3>
          </div>
          <button
            type="button"
            disabled={submitting}
            onClick={closeCreateTicketModal}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-[#48484A] hover:text-[#111114] dark:text-[#AEAEB2] dark:hover:text-[#F2F2F7]"
            aria-label="Close modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        <p className="text-xs text-[#48484A] dark:text-[#AEAEB2] mb-4">
          {t("raiseTicketSubtitle")}
        </p>

        {/* 1-Tap Dhaka Issue Presets */}
        <div className="mb-4">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-[#48484A] dark:text-[#AEAEB2] mb-2">
            {lang === "bn" ? "সাধারণ সমস্যা (১-ট্যাপ)" : "Quick Issue Presets"}
          </div>
          <div className="flex flex-wrap gap-2">
            {DHAKA_PRESETS.map((preset) => {
              const label = lang === "bn" ? preset.titleBn : preset.titleEn;
              const selected = title === label;
              return (
                <button
                  key={preset.titleEn}
                  type="button"
                  onClick={() => {
                    setTitle(label);
                    setCategory(preset.category);
                    setScope(preset.scope);
                    if (preset.scope === "common") {
                      setIsInterFlat(false);
                      setFlatId("COMMON");
                    } else if (flatId === "COMMON" || !flatId) {
                      setFlatId(assignedFlats[0] || activeMembership?.flatId || "");
                    }
                    if (!description.trim()) {
                      setDescription(label);
                    }
                  }}
                  className={`min-h-[44px] px-3 py-1.5 rounded-xl border text-xs font-medium transition-colors ${
                    selected
                      ? "border-[#007AFF] bg-[#007AFF]/12 text-[#007AFF] font-semibold"
                      : "border-[#D1D1D6] dark:border-[#2C2C2E] bg-[#F2F2F7] dark:bg-black text-[#111114] dark:text-[#F2F2F7] hover:border-[#007AFF]"
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>
        </div>

        {error && (
          <div className="mb-3 p-3 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-red-700 dark:text-red-300 text-xs font-medium">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-zinc-300 mb-1">
              {t("ticketScopeLabel")}
            </label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  setScope("flat");
                  if (flatId === "COMMON" || !flatId) {
                    setFlatId(assignedFlats[0] || activeMembership?.flatId || "");
                  }
                }}
                className={`py-2 rounded-lg text-xs font-semibold border transition-colors ${
                  scope === "flat"
                    ? "border-[#007AFF] bg-[#007AFF]/10 text-[#007AFF]"
                    : "border-slate-200 dark:border-[#26262c] text-slate-600 dark:text-zinc-400"
                }`}
              >
                {t("scopeFlatOption")}
              </button>
              <button
                type="button"
                onClick={() => {
                  setScope("common");
                  setIsInterFlat(false);
                  setFlatId("COMMON");
                }}
                className={`py-2 rounded-lg text-xs font-semibold border transition-colors ${
                  scope === "common"
                    ? "border-[#007AFF] bg-[#007AFF]/10 text-[#007AFF]"
                    : "border-slate-200 dark:border-[#26262c] text-slate-600 dark:text-zinc-400"
                }`}
              >
                {t("scopeCommonOption")}
              </button>
            </div>
          </div>

          {scope === "flat" && (
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-zinc-300 mb-1">
                {!isManagerOrAdmin && assignedFlats.length > 1
                  ? `Select Flat (${t("flatUnit")}) *`
                  : `${t("flatUnit")} *`}
              </label>
              {!isManagerOrAdmin && assignedFlats.length > 1 ? (
                <div className="flex flex-wrap gap-2">
                  {assignedFlats.map((flatOption) => {
                    const selected = flatId.trim().toUpperCase() === flatOption;
                    return (
                      <button
                        key={flatOption}
                        type="button"
                        onClick={() => setFlatId(flatOption)}
                        className={`px-3.5 py-2 rounded-lg text-xs font-semibold border transition-colors ${
                          selected
                            ? "border-[#007AFF] bg-[#007AFF]/10 text-[#007AFF]"
                            : "border-slate-200 dark:border-[#26262c] bg-white dark:bg-[#1c1c21] text-slate-700 dark:text-zinc-300"
                        }`}
                      >
                        Flat {flatOption}
                      </button>
                    );
                  })}
                </div>
              ) : (
                <input
                  type="text"
                  required
                  disabled={!isManagerOrAdmin && assignedFlats.length === 1}
                  placeholder="e.g. 4A"
                  value={flatId}
                  onChange={(e) => setFlatId(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 dark:border-[#26262c] bg-white dark:bg-[#1c1c21] text-slate-900 dark:text-zinc-100 rounded-lg text-xs uppercase font-semibold disabled:opacity-60 focus:ring-2 focus:ring-[#007AFF] focus:outline-none"
                />
              )}
            </div>
          )}

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-zinc-300 mb-1">
                {t("category")}
              </label>
              <select
                value={category}
                onChange={(e) =>
                  setCategory(
                    e.target.value as "Plumbing" | "Electrical" | "Lift/Generator" | "Civil"
                  )
                }
                className="w-full px-3 py-2 border border-slate-200 dark:border-[#26262c] bg-white dark:bg-[#1c1c21] text-slate-900 dark:text-zinc-100 rounded-lg text-xs font-medium focus:ring-2 focus:ring-[#007AFF] focus:outline-none"
              >
                <option value="Plumbing">Plumbing</option>
                <option value="Electrical">Electrical</option>
                <option value="Lift/Generator">Lift/Generator</option>
                <option value="Civil">Civil</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-zinc-300 mb-1">
                {t("preferredSlotLabel")}
              </label>
              <select
                value={preferredSlot}
                onChange={(e) =>
                  setPreferredSlot(
                    e.target.value as "9AM-12PM" | "12PM-5PM" | "5PM-9PM"
                  )
                }
                className="w-full px-3 py-2 border border-slate-200 dark:border-[#26262c] bg-white dark:bg-[#1c1c21] text-slate-900 dark:text-zinc-100 rounded-lg text-xs font-medium focus:ring-2 focus:ring-[#007AFF] focus:outline-none"
              >
                <option value="9AM-12PM">9AM-12PM</option>
                <option value="12PM-5PM">12PM-5PM</option>
                <option value="5PM-9PM">5PM-9PM</option>
              </select>
            </div>
          </div>

          {scope === "flat" && (
            <label className="flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-zinc-300">
              <input
                type="checkbox"
                checked={isInterFlat}
                onChange={(e) => setIsInterFlat(e.target.checked)}
                className="rounded border-slate-300 text-[#007AFF] focus:ring-[#007AFF]"
              />
              <span>{t("interFlatCheckbox")}</span>
            </label>
          )}

          <div>
            <label className="block text-xs font-semibold text-[#111114] dark:text-[#F2F2F7] mb-1.5">
              {t("ticketTitleLabel")} *
            </label>
            <input
              type="text"
              required
              placeholder="e.g. Bathroom tap leakage"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full min-h-[48px] px-3.5 py-2 border border-[#D1D1D6] dark:border-[#2C2C2E] bg-white dark:bg-black text-[#111114] dark:text-[#F2F2F7] rounded-xl text-sm focus:ring-2 focus:ring-[#007AFF] focus:outline-none"
            />
          </div>

          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="block text-xs font-semibold text-[#111114] dark:text-[#F2F2F7]">
                {t("ticketDescLabel")} *
              </label>
              {speechInput.isSupported && (
                <button
                  type="button"
                  onClick={() => {
                    if (speechInput.isListening) speechInput.stopListening();
                    else speechInput.startListening();
                  }}
                  className={`min-h-[48px] inline-flex items-center gap-2 px-3.5 rounded-xl border text-xs font-semibold transition-colors ${
                    speechInput.isListening
                      ? "border-red-500 bg-red-600 text-white animate-pulse"
                      : "border-[#007AFF]/40 bg-[#007AFF]/10 text-[#007AFF] hover:bg-[#007AFF]/15"
                  }`}
                >
                  {speechInput.isListening ? (
                    <>
                      <Square className="w-3.5 h-3.5 fill-current" />
                      <span>
                        {lang === "bn" ? "থামুন (শুনছি...)" : "Stop Listening"}
                      </span>
                    </>
                  ) : (
                    <>
                      <Mic className="w-4 h-4" />
                      <span>
                        {lang === "bn" ? "কথা বলে লিখুন" : "Speak Problem"}
                      </span>
                    </>
                  )}
                </button>
              )}
            </div>

            {speechInput.isListening && speechInput.transcript && (
              <div className="px-3 py-2 rounded-xl border border-[#007AFF]/30 bg-[#007AFF]/5 text-xs text-[#111114] dark:text-[#F2F2F7]">
                {speechInput.transcript}
              </div>
            )}
            {speechInput.error && (
              <div className="text-xs font-medium text-red-600 dark:text-red-400">
                {speechInput.error}
              </div>
            )}

            <textarea
              required
              rows={3}
              placeholder="Describe the maintenance issue cleanly..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full px-3.5 py-2.5 border border-[#D1D1D6] dark:border-[#2C2C2E] bg-white dark:bg-black text-[#111114] dark:text-[#F2F2F7] rounded-xl text-sm focus:ring-2 focus:ring-[#007AFF] focus:outline-none"
            />
          </div>

          <div className="flex gap-2.5 pt-2">
            <button
              type="button"
              onClick={closeCreateTicketModal}
              className="flex-1 min-h-[48px] border border-[#D1D1D6] dark:border-[#2C2C2E] hover:bg-[#F2F2F7] dark:hover:bg-[#2C2C2E] text-[#111114] dark:text-[#F2F2F7] text-xs font-semibold rounded-xl"
            >
              {t("cancel")}
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="flex-1 min-h-[48px] bg-[#007AFF] hover:bg-[#0062cc] text-white text-xs font-semibold rounded-xl disabled:opacity-50 flex items-center justify-center gap-1.5"
            >
              {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : t("submitTicketBtn")}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
