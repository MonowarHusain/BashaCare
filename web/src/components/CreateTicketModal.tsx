"use client";

import React, { useEffect, useId, useMemo, useRef, useState } from "react";
import { collection, doc, setDoc } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useAuth, getAssignedFlats } from "@/context/AuthContext";
import { useI18n } from "@/context/I18nContext";
import { useWorkspaceData } from "@/context/WorkspaceDataContext";
import { useToast } from "@/components/ToastProvider";
import { getRoleFlags } from "@/lib/rbac";
import { useSpeechInput } from "@/lib/useSpeechInput";
import AccessibleDialog, {
  DialogCloseButton,
} from "@/components/ui/AccessibleDialog";
import Button from "@/components/ui/Button";
import FormField, {
  oeInputClass,
  oeSelectClass,
  oeTextareaClass,
} from "@/components/ui/FormField";
import StatusBanner from "@/components/ui/StatusBanner";
import { Mic, Square, Wrench } from "lucide-react";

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
    starterDescEn:
      "Air conditioner is running but not cooling properly; please check electrical/AC connection.",
    starterDescBn:
      "এসি চলছে কিন্তু ঘর ঠান্ডা হচ্ছে না; বৈদ্যুতিক সংযোগ পরীক্ষা করা প্রয়োজন।",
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
  const { createModalOpen, closeCreateTicketModal, openTicketDrawer } =
    useWorkspaceData();
  const { toast } = useToast();
  const titleId = useId();
  const descId = useId();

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
  const [preferredSlot, setPreferredSlot] = useState<
    "9AM-12PM" | "12PM-5PM" | "5PM-9PM"
  >("9AM-12PM");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const wasOpenRef = useRef(false);
  const defaultFlat =
    assignedFlats[0] || activeMembership?.flatId || profile?.flatId || "";

  const speechInput = useSpeechInput(lang, (spoken) => {
    setDescription((prev) => {
      const existing = prev.trim();
      return existing ? `${existing} ${spoken}` : spoken;
    });
  });
  const { isListening: isSpeechListening, stopListening: stopSpeechListening } =
    speechInput;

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

  useEffect(() => {
    if (createModalOpen && scope === "flat" && !flatId && defaultFlat) {
      setFlatId(defaultFlat);
    }
  }, [createModalOpen, scope, flatId, defaultFlat]);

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
    <AccessibleDialog
      open={createModalOpen}
      onClose={() => !submitting && closeCreateTicketModal()}
      titleId={titleId}
      descriptionId={descId}
      maxWidthClass="max-w-lg"
      zIndexClass="z-[75]"
      disableBackdropClose={submitting}
      disableEscape={submitting}
      className="p-5 sm:p-6 max-h-[90vh] overflow-y-auto space-y-4"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-10 h-10 rounded-icon bg-secondary-container text-on-secondary-container border border-outline-variant flex items-center justify-center shrink-0">
            <Wrench className="w-5 h-5" aria-hidden="true" />
          </div>
          <div>
            <h3 id={titleId} className="type-title-md text-fg">
              {t("raiseTicketTitle")}
            </h3>
            <p id={descId} className="text-xs text-fg-muted">
              {t("raiseTicketSubtitle")}
            </p>
          </div>
        </div>
        <DialogCloseButton
          onClick={closeCreateTicketModal}
          disabled={submitting}
          ariaLabel={t("cancel")}
        />
      </div>

      {/* 1-Tap Dhaka Issue Presets */}
      <div className="space-y-2">
        <div className="text-xs font-bold uppercase tracking-wider text-fg-muted">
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
                  const prevPreset = DHAKA_PRESETS.find(
                    (p) => p.id === selectedPresetId
                  );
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
                className={`min-h-touch px-3.5 py-2 rounded-button border-[1.5px] text-xs font-semibold transition-colors ${
                  selected
                    ? "border-primary bg-secondary-container text-on-secondary-container"
                    : "border-outline-variant bg-surface-container-low text-fg hover:bg-surface-container"
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>
      </div>

      {error && <StatusBanner variant="error" message={error} />}

      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <div className="space-y-1.5">
          <span className="block text-sm font-bold text-fg">
            {t("ticketScopeLabel")}
          </span>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => {
                setScope("flat");
                if (flatId === "COMMON" || !flatId) {
                  setFlatId(assignedFlats[0] || activeMembership?.flatId || "");
                }
              }}
              className={`min-h-touch py-2 px-3 rounded-button text-xs font-bold border-[1.5px] transition-colors ${
                scope === "flat"
                  ? "border-primary bg-secondary-container text-on-secondary-container"
                  : "border-outline-variant text-fg-muted hover:bg-surface-container"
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
              className={`min-h-touch py-2 px-3 rounded-button text-xs font-bold border-[1.5px] transition-colors ${
                scope === "common"
                  ? "border-primary bg-secondary-container text-on-secondary-container"
                  : "border-outline-variant text-fg-muted hover:bg-surface-container"
              }`}
            >
              {t("scopeCommonOption")}
            </button>
          </div>
        </div>

        {scope === "flat" && (
          <FormField
            id="ticket-flat-input"
            label={
              !isManagerOrAdmin && assignedFlats.length > 1
                ? `Select Flat (${t("flatUnit")})`
                : t("flatUnit")
            }
            required
          >
            {!isManagerOrAdmin && assignedFlats.length > 1 ? (
              <div className="flex flex-wrap gap-2">
                {assignedFlats.map((flatOption) => {
                  const selected = flatId.trim().toUpperCase() === flatOption;
                  return (
                    <button
                      key={flatOption}
                      type="button"
                      onClick={() => setFlatId(flatOption)}
                      className={`min-h-touch px-3.5 py-2 rounded-button text-xs font-bold border-[1.5px] transition-colors ${
                        selected
                          ? "border-primary bg-secondary-container text-on-secondary-container"
                          : "border-outline-variant bg-surface-container-lowest text-fg hover:bg-surface-container"
                      }`}
                    >
                      Flat {flatOption}
                    </button>
                  );
                })}
              </div>
            ) : (
              <input
                id="ticket-flat-input"
                type="text"
                required
                disabled={!isManagerOrAdmin && assignedFlats.length === 1}
                placeholder="e.g. 4A"
                value={flatId}
                onChange={(e) => setFlatId(e.target.value)}
                className={`${oeInputClass} uppercase font-semibold disabled:opacity-60`}
              />
            )}
          </FormField>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <FormField id="ticket-category-select" label={t("category")}>
            <select
              id="ticket-category-select"
              value={category}
              onChange={(e) => setCategory(e.target.value as TicketCategoryKey)}
              className={oeSelectClass}
            >
              {CATEGORY_OPTIONS.map((opt) => (
                <option key={opt.key} value={opt.key}>
                  {lang === "bn" ? opt.labelBn : opt.labelEn}
                </option>
              ))}
            </select>
          </FormField>

          <FormField id="ticket-slot-select" label={t("preferredSlotLabel")}>
            <select
              id="ticket-slot-select"
              value={preferredSlot}
              onChange={(e) =>
                setPreferredSlot(
                  e.target.value as "9AM-12PM" | "12PM-5PM" | "5PM-9PM"
                )
              }
              className={oeSelectClass}
            >
              <option value="9AM-12PM">9AM-12PM</option>
              <option value="12PM-5PM">12PM-5PM</option>
              <option value="5PM-9PM">5PM-9PM</option>
            </select>
          </FormField>
        </div>

        {scope === "flat" && (
          <label className="min-h-touch flex items-center gap-2.5 text-sm font-medium text-fg cursor-pointer">
            <input
              type="checkbox"
              checked={isInterFlat}
              onChange={(e) => setIsInterFlat(e.target.checked)}
              className="w-5 h-5 rounded border-outline accent-primary"
            />
            <span>{t("interFlatCheckbox")}</span>
          </label>
        )}

        <FormField
          id="ticket-title-input"
          label={t("ticketTitleLabel")}
          required
        >
          <input
            id="ticket-title-input"
            type="text"
            required
            placeholder="e.g. Bathroom tap leakage"
            value={title}
            onChange={(e) => {
              const nextTitle = e.target.value;
              setTitle(nextTitle);
              if (selectedPresetId) {
                const activePreset = DHAKA_PRESETS.find(
                  (p) => p.id === selectedPresetId
                );
                if (
                  !activePreset ||
                  (nextTitle !== activePreset.titleEn &&
                    nextTitle !== activePreset.titleBn)
                ) {
                  setSelectedPresetId(null);
                }
              }
            }}
            className={oeInputClass}
          />
        </FormField>

        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label
              htmlFor="ticket-desc-input"
              className="block text-sm font-bold text-fg"
            >
              {t("ticketDescLabel")} <span className="text-danger">*</span>
            </label>
            {speechInput.isSupported && (
              <button
                type="button"
                onClick={() => {
                  if (speechInput.isListening) speechInput.stopListening();
                  else speechInput.startListening();
                }}
                className={`oe-btn-standard inline-flex items-center gap-2 px-3.5 border-[1.5px] text-xs font-bold ${
                  speechInput.isListening
                    ? "border-danger bg-danger text-on-danger animate-pulse"
                    : "border-outline-variant bg-secondary-container text-on-secondary-container hover:bg-secondary-container/80"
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
            <div className="px-3.5 py-2.5 rounded-button border border-primary/30 bg-secondary-container/60 text-xs text-fg">
              {speechInput.transcript}
            </div>
          )}
          {speechInput.error && (
            <p role="alert" className="text-xs font-semibold text-danger">
              {speechInput.error}
            </p>
          )}

          <textarea
            id="ticket-desc-input"
            required
            rows={3}
            placeholder="Describe the maintenance issue cleanly..."
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className={oeTextareaClass}
          />
        </div>

        <div className="flex flex-wrap gap-2.5 pt-2">
          <Button
            variant="outline"
            size="lg"
            onClick={closeCreateTicketModal}
            disabled={submitting}
            className="flex-1"
          >
            {t("cancel")}
          </Button>
          <Button
            type="submit"
            variant="primary"
            size="lg"
            loading={submitting}
            className="flex-1"
          >
            {t("submitTicketBtn")}
          </Button>
        </div>
      </form>
    </AccessibleDialog>
  );
}
