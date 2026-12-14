"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { collection, doc, setDoc } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useAuth, getAssignedFlats } from "@/context/AuthContext";
import { useI18n } from "@/context/I18nContext";
import { useWorkspaceData } from "@/context/WorkspaceDataContext";
import { useToast } from "@/components/ToastProvider";
import { getRoleFlags } from "@/lib/rbac";
import { useSpeechInput } from "@/lib/useSpeechInput";
import { Loader2, Mic, Square, Wrench, X } from "lucide-react";

type TicketCategoryKey = "Plumbing" | "Electrical" | "Lift/Generator" | "Civil";

const CATEGORY_OPTIONS: { key: TicketCategoryKey; labelEn: string; labelBn: string }[] = [
  { key: "Plumbing", labelEn: "Plumbing", labelBn: "প্লাম্বিং ও পানি" },
  { key: "Electrical", labelEn: "Electrical", labelBn: "ইলেকট্রিক্যাল" },
  { key: "Lift/Generator", labelEn: "Lift / Generator", labelBn: "লিফট ও জেনারেটর" },
  { key: "Civil", labelEn: "Civil / Repairs", labelBn: "সিভিল ও মেরামত" },
];

const DHAKA_PRESETS: {
  id: string;
  titleEn: string;
  titleBn: string;
  starterDescEn: string;
  starterDescBn: string;
  category: TicketCategoryKey;
  scope: "flat" | "common";
}[] = [
  {
    id: "tap_leak",
    titleEn: "Tap / Pipe Leak",
    titleBn: "কল বা পাইপ লিক",
    starterDescEn: "Tap or water pipe is leaking and needs plumbing repair.",
    starterDescBn: "কল বা পানির পাইপ লিক হচ্ছে, মেরামত প্রয়োজন।",
    category: "Plumbing",
    scope: "flat",
  },
  {
    id: "toilet_flush",
    titleEn: "Toilet Flush",
    titleBn: "টয়লেট ফ্লাশ সমস্যা",
    starterDescEn: "Toilet flush mechanism is malfunctioning or leaking water.",
    starterDescBn: "টয়লেট ফ্লাশ ঠিকমতো কাজ করছে না বা পানি পড়ছে।",
    category: "Plumbing",
    scope: "flat",
  },
  {
    id: "ac_cooling",
    titleEn: "AC Not Cooling",
    titleBn: "এসি ঠান্ডা হচ্ছে না",
    starterDescEn: "Air conditioner is running but not cooling properly; please check electrical/AC connection.",
    starterDescBn: "এসি চলছে কিন্তু ঘর ঠান্ডা হচ্ছে না; বৈদ্যুতিক সংযোগ পরীক্ষা করা প্রয়োজন।",
    category: "Electrical",
    scope: "flat",
  },
  {
    id: "switch_breaker",
    titleEn: "Switch / Breaker Trip",
    titleBn: "সুইচ বা ব্রেকার ট্রিপ",
    starterDescEn: "Electrical switch or circuit breaker keeps tripping.",
    starterDescBn: "বৈদ্যুতিক সুইচ বা সার্কিট ব্রেকার বারবার ট্রিপ করছে।",
    category: "Electrical",
    scope: "flat",
  },
  {
    id: "door_lock",
    titleEn: "Door / Lock Issue",
    titleBn: "দরজা বা তালা সমস্যা",
    starterDescEn: "Door latch, hinge, or lock is damaged or jammed.",
    starterDescBn: "দরজার ছিটকিনি, কব্জা বা তালা নষ্ট বা আটকে গেছে।",
    category: "Civil",
    scope: "flat",
  },
  {
    id: "wall_damp",
    titleEn: "Wall Damp / Seepage",
    titleBn: "দেয়ালের ড্যাম্প/পানি চুঁইয়ে পড়া",
    starterDescEn: "Dampness or water seepage noticed on wall/ceiling.",
    starterDescBn: "দেয়াল বা ছাদে ড্যাম্প ও পানি চুঁইয়ে পড়ার সমস্যা দেখা দিয়েছে।",
    category: "Plumbing",
    scope: "flat",
  },
  {
    id: "lift_problem",
    titleEn: "Lift Problem",
    titleBn: "লিফট সমস্যা",
    starterDescEn: "Building lift is malfunctioning or stopped working.",
    starterDescBn: "বিল্ডিংয়ের লিফট ঠিকমতো কাজ করছে না বা বন্ধ হয়ে আছে।",
    category: "Lift/Generator",
    scope: "common",
  },
  {
    id: "water_shortage",
    titleEn: "Water Shortage",
    titleBn: "পানির সমস্যা",
    starterDescEn: "Common water supply pressure is low or water is unavailable.",
    starterDescBn: "পানির সাপ্লাই কম বা একদম পানি আসছে না।",
    category: "Plumbing",
    scope: "common",
  },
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

  const [selectedPresetId, setSelectedPresetId] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState<TicketCategoryKey>("Plumbing");
  const [scope, setScope] = useState<"flat" | "common">("flat");
  const [flatId, setFlatId] = useState("");
  const [isInterFlat, setIsInterFlat] = useState(false);
  const [preferredSlot, setPreferredSlot] = useState<"9AM-12PM" | "12PM-5PM" | "5PM-9PM">("9AM-12PM");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const wasOpenRef = useRef(false);
  const defaultFlat = assignedFlats[0] || activeMembership?.flatId || profile?.flatId || "";

  const speechInput = useSpeechInput(lang, (spoken) => {
    setDescription((prev) => {
      const existing = prev.trim();
      return existing ? `${existing} ${spoken}` : spoken;
    });
  });
  const { isListening: isSpeechListening, stopListening: stopSpeechListening } = speechInput;

  useEffect(() => {
    if (createModalOpen && !wasOpenRef.current) {
      setSelectedPresetId(null);
      setTitle("");
      setDescription("");
      setCategory("Plumbing");
      setScope("flat");
      setFlatId(defaultFlat);
      setIsInterFlat(false);
      setPreferredSlot("9AM-12PM");
      setError(null);
      setSubmitting(false);
    } else if (!createModalOpen && wasOpenRef.current) {
      setSelectedPresetId(null);
      if (isSpeechListening) {
        stopSpeechListening();
      }
    }
    wasOpenRef.current = createModalOpen;
  }, [createModalOpen, defaultFlat, isSpeechListening, stopSpeechListening]);

  // If flat metadata hydrates while open on flat scope, populate flatId without wiping user edits
  useEffect(() => {
    if (createModalOpen && scope === "flat" && !flatId && defaultFlat) {
      setFlatId(defaultFlat);
    }
  }, [createModalOpen, scope, flatId, defaultFlat]);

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
    if (submitting) return;
    if (!user?.uid || !activeBuildingId) {
      const msg =
        lang === "bn"
          ? "ব্যবহারকারীর সেশন বা বিল্ডিং তথ্য পাওয়া যায়নি।"
          : "Missing authenticated user or active building.";
      setError(msg);
      toast.error(msg);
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
      const msg =
        lang === "bn"
          ? "শিরোনাম এবং সমস্যার বিবরণ উভয়ই লিখুন।"
          : "Title and Description are required.";
      setError(msg);
      toast.error(msg);
      return;
    }
    if (scope === "flat" && !resolvedFlatId) {
      const msg =
        lang === "bn"
          ? "ফ্ল্যাটের সমস্যার জন্য ফ্ল্যাট নম্বর দিন।"
          : "Flat Unit ID is required for flat tickets.";
      setError(msg);
      toast.error(msg);
      return;
    }

    try {
      setSubmitting(true);
      setError(null);

      const ticketRef = doc(collection(db, "tickets"));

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
        otpSealed: true,
        issuePhotoUrls: [],
        receiptPhotoUrl: "",
        otpVerified: false,
        receiptVerificationStatus: "none",
        createdBy: user.uid,
        createdAt: Date.now(),
      });

      try {
        const idToken = await user.getIdToken();
        const otpRes = await fetch("/api/tickets/otp", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${idToken}`,
          },
          body: JSON.stringify({
            ticketId: ticketRef.id,
            buildingId: activeBuildingId,
          }),
        });
        if (!otpRes.ok) {
          console.warn("Could not pre-seal ticket completion code:", otpRes.status);
        }
      } catch (otpErr) {
        console.warn("Ticket OTP seal request deferred:", otpErr);
      }

      toast.success(
        lang === "bn"
          ? `টিকিট জমা হয়েছে (${resolvedFlatId})`
          : `Repair ticket submitted (${resolvedFlatId})`
      );
      setSelectedPresetId(null);
      closeCreateTicketModal();
      openTicketDrawer(ticketRef.id);
    } catch (err: unknown) {
      console.error("Could not raise ticket:", err);
      const errMsg =
        err instanceof Error ? err.message : "Failed to submit ticket.";
      setError(errMsg);
      toast.error(errMsg);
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
              const starterDesc =
                lang === "bn" ? preset.starterDescBn : preset.starterDescEn;
              const selected = selectedPresetId === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => {
                    const prevPreset = DHAKA_PRESETS.find((p) => p.id === selectedPresetId);
                    const isPrevAutoDesc = prevPreset
                      ? [
                          prevPreset.titleEn,
                          prevPreset.titleBn,
                          prevPreset.starterDescEn,
                          prevPreset.starterDescBn,
                        ].includes(description.trim())
                      : false;
                    setSelectedPresetId(preset.id);
                    setTitle(label);
                    setCategory(preset.category);
                    setScope(preset.scope);
                    setError(null);
                    if (preset.scope === "common") {
                      setIsInterFlat(false);
                      setFlatId("COMMON");
                    } else if (flatId === "COMMON" || !flatId) {
                      setFlatId(defaultFlat);
                    }
                    if (!description.trim() || isPrevAutoDesc) {
                      setDescription(starterDesc);
                    }
                  }}
                  className={`min-h-[44px] px-3 py-1.5 rounded-xl border text-xs font-medium cursor-pointer transition-colors ${
                    selected
                      ? "border-[#007AFF] bg-[#007AFF]/10 text-[#007AFF] font-semibold"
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

        <form onSubmit={handleSubmit} noValidate className="space-y-3.5">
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
                onChange={(e) => setCategory(e.target.value as TicketCategoryKey)}
                className="w-full px-3 py-2 border border-slate-200 dark:border-[#26262c] bg-white dark:bg-[#1c1c21] text-slate-900 dark:text-zinc-100 rounded-lg text-xs font-medium focus:ring-2 focus:ring-[#007AFF] focus:outline-none"
              >
                {CATEGORY_OPTIONS.map((opt) => (
                  <option key={opt.key} value={opt.key}>
                    {lang === "bn" ? opt.labelBn : opt.labelEn}
                  </option>
                ))}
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
              onChange={(e) => {
                const nextTitle = e.target.value;
                setTitle(nextTitle);
                if (selectedPresetId) {
                  const activePreset = DHAKA_PRESETS.find((p) => p.id === selectedPresetId);
                  if (
                    !activePreset ||
                    (nextTitle !== activePreset.titleEn && nextTitle !== activePreset.titleBn)
                  ) {
                    setSelectedPresetId(null);
                  }
                }
              }}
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
