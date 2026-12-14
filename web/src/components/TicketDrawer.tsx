"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { arrayRemove, arrayUnion, doc, onSnapshot, updateDoc } from "firebase/firestore";
import jsPDF from "jspdf";
import { auth, db } from "@/lib/firebase";
import { useAuth, getAssignedFlats } from "@/context/AuthContext";
import { useI18n } from "@/context/I18nContext";
import { usePreferences } from "@/context/PreferencesContext";
import { useWorkspaceData } from "@/context/WorkspaceDataContext";
import { useToast } from "@/components/ToastProvider";
import ConfirmModal from "@/components/ConfirmModal";
import IMonoAttribution from "@/components/IMonoAttribution";
import { StatusBadge as SharedStatusBadge } from "@/components/Badges";
import TicketConversationPanel from "@/components/messaging/TicketConversationPanel";
import { isTicketConversationsEnabled } from "@/lib/featureFlags";
import { getTicketConversationCopy } from "@/lib/ticketConversationCopy";
import { isFeedbackThreadUnreadForUser } from "@/lib/ticketConversationPolicy";
import { useTicketConversation } from "@/hooks/useTicketConversation";
import {
  APPROVAL_THRESHOLD_BDT,
  MAX_ISSUE_PHOTOS_PER_TICKET,
  MAX_PROOF_PHOTOS_PER_TICKET,
  MAX_RECEIPT_PHOTOS_PER_TICKET,
  PETTY_CASH_CAP_BDT,
  isTicketFinalized,
} from "@/lib/constants";
import { isPettyCashWithinCap, requiresOwnerApproval } from "@/lib/domainMath";
import {
  getImageKitThumbUrl,
  getImageKitZoomUrl,
} from "@/lib/imageCompression";
import {
  uploadTicketPhoto,
  UploadProgressStage,
} from "@/lib/imageUpload";
import { getRoleFlags } from "@/lib/rbac";
import { formatShortDate, formatSpacedOtp, formatTaka } from "@/lib/formatters";
import { getBdMobileError, normalizeBdMobileInput } from "@/lib/phoneValidation";
import { TicketRecord, mapFirestoreTicket, toMillis } from "@/lib/exportUtils";
import { useWebSpeech } from "@/lib/webSpeech";
import {
  AlertTriangle,
  Camera,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  KeyRound,
  Loader2,
  Lock,
  MessageCircle,
  Phone,
  Printer,
  Receipt,
  ShieldCheck,
  Square,
  Trash2,
  User,
  Volume2,
  Wrench,
  X,
  XCircle,
} from "lucide-react";

function TicketPhotoImage({
  rawUrl,
  transformUrl,
  alt,
  className,
}: {
  rawUrl: string;
  transformUrl: string;
  alt: string;
  className: string;
}) {
  const [useRawFallback, setUseRawFallback] = useState(false);

  useEffect(() => {
    setUseRawFallback(false);
  }, [rawUrl, transformUrl]);

  const activeSrc = useRawFallback || !transformUrl ? rawUrl : transformUrl;

  return (
    /* eslint-disable-next-line @next/next/no-img-element */
    <img
      src={activeSrc}
      alt={alt}
      loading="lazy"
      referrerPolicy="no-referrer"
      onError={() => {
        if (!useRawFallback && activeSrc !== rawUrl) {
          console.warn("[WebPhotoRender] Transform URL failed, falling back to raw URL:", activeSrc);
          setUseRawFallback(true);
        }
      }}
      className={className}
    />
  );
}

export function getTicketStepIndex(ticket: TicketRecord): number {
  if (isTicketFinalized(ticket.status, ticket.isLocked)) return 3;
  if (
    ticket.status === "in_progress" ||
    ticket.status === "awaiting_verification" ||
    ticket.status === "work_done"
  ) {
    return 2;
  }
  if (ticket.status === "awaiting_approval" || ticket.status === "pending_approval") return 1;
  return 0;
}

export function StatusBadge({ status, isLocked }: { status: string; isLocked?: boolean }) {
  const label =
    isTicketFinalized(status, isLocked)
      ? "Locked"
      : status === "work_done"
      ? "Work Done"
      : status === "awaiting_approval" || status === "pending_approval"
      ? "Awaiting Approval"
      : status === "awaiting_verification"
      ? "OTP Ready"
      : status === "in_progress"
      ? "Working"
      : status === "rejected"
      ? "Rejected"
      : "Open";
  return <SharedStatusBadge status={status} isLocked={isTicketFinalized(status, isLocked)} label={label} />;
}

function downloadSingleTicketReceiptPdf(ticket: TicketRecord, buildingName: string) {
  const pdf = new jsPDF({ orientation: "portrait", unit: "pt", format: "a4" });
  const total =
    ticket.totalCost ||
    ticket.partsCost + (ticket.laborCost ?? ticket.mozuriCost) + ticket.pettyCashCost;

  pdf.setFontSize(18);
  pdf.setTextColor(15, 23, 42);
  pdf.text("BashaCare — Verified Maintenance Receipt", 48, 56);

  pdf.setFontSize(10);
  pdf.setTextColor(100, 116, 139);
  pdf.text(`${buildingName} • Ticket #${ticket.id.slice(0, 10)}`, 48, 76);
  pdf.text(`Generated: ${new Date().toLocaleString()}`, 48, 92);

  pdf.setDrawColor(226, 232, 240);
  pdf.line(48, 108, 548, 108);

  pdf.setFontSize(12);
  pdf.setTextColor(15, 23, 42);
  pdf.text(`Issue: ${ticket.title}`, 48, 134);
  pdf.setFontSize(10);
  pdf.text(`Unit / Flat: ${ticket.flatId}`, 48, 154);
  pdf.text(`Category: ${ticket.category} (${ticket.scope || "flat"})`, 48, 170);
  pdf.text(
    `Vendor: ${ticket.vendorName || "N/A"} ${ticket.vendorPhone ? `(${ticket.vendorPhone})` : ""}`,
    48,
    186
  );
  pdf.text(
    `Status: ${ticket.status.toUpperCase()} ${ticket.isLocked ? "• PERMANENTLY LOCKED" : ""}`,
    48,
    202
  );

  pdf.setFillColor(248, 250, 252);
  pdf.roundedRect(48, 224, 500, 118, 6, 6, "FD");
  pdf.setFontSize(10);
  pdf.text(`Parts & Materials:`, 64, 250);
  pdf.text(`BDT ${ticket.partsCost.toLocaleString()}`, 440, 250);
  pdf.text(`Labor / Mozuri:`, 64, 272);
  pdf.text(`BDT ${(ticket.laborCost ?? ticket.mozuriCost).toLocaleString()}`, 440, 272);
  pdf.text(`Petty Cash (<= 500 cap):`, 64, 294);
  pdf.text(`BDT ${ticket.pettyCashCost.toLocaleString()}`, 440, 294);
  pdf.setFontSize(12);
  pdf.text(`Total Verified Cost:`, 64, 324);
  pdf.text(`BDT ${total.toLocaleString()}`, 440, 324);

  pdf.save(`BashaCare_Receipt_${ticket.flatId}_${ticket.id.slice(0, 6)}.pdf`);
}

export default function TicketDrawer() {
  const { user, profile, activeBuildingId, activeMembership } = useAuth();
  const { lang, t } = useI18n();
  const { easyMode } = usePreferences();
  const { selectedTicket, closeTicketDrawer } = useWorkspaceData();
  const { toast } = useToast();
  const speech = useWebSpeech(lang);
  const chatCopy = useMemo(() => getTicketConversationCopy(lang), [lang]);
  const chatFeatureEnabled = isTicketConversationsEnabled();

  const issueFileInputRef = useRef<HTMLInputElement | null>(null);
  const proofFileInputRef = useRef<HTMLInputElement | null>(null);
  const receiptFileInputRef = useRef<HTMLInputElement | null>(null);

  const { isAdmin, isManager, isOwner, isTenant, isManagerOrAdmin } = getRoleFlags(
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

  // Manager/Admin inline estimate state
  const [vendorName, setVendorName] = useState("");
  const [vendorPhone, setVendorPhone] = useState("");
  const [parts, setParts] = useState("0");
  const [labor, setLabor] = useState("0");
  const [petty, setPetty] = useState("0");
  const [paidFrom, setPaidFrom] = useState<"petty_cash" | "committee_fund">("petty_cash");
  const [chargedTo, setChargedTo] = useState<"flat" | "common_fund">("flat");
  const [isEmergency, setIsEmergency] = useState(false);
  const [emergencyReason, setEmergencyReason] = useState("");

  // OTP & Admin Override inputs
  const [otpInput, setOtpInput] = useState("");
  const [copiedOtp, setCopiedOtp] = useState(false);
  const [revealedOtp, setRevealedOtp] = useState<string>("");
  const [loadingOtp, setLoadingOtp] = useState(false);
  const [showOverridePanel, setShowOverridePanel] = useState(false);
  const [overrideReason, setOverrideReason] = useState("");
  const [waiveReceipt, setWaiveReceipt] = useState(false);
  const [busy, setBusy] = useState(false);
  const [uploadingPhotoKind, setUploadingPhotoKind] = useState<
    "issue" | "proof" | "receipt" | null
  >(null);
  const [uploadStage, setUploadStage] = useState<UploadProgressStage | null>(null);
  const [photoSizeMap, setPhotoSizeMap] = useState<Record<string, number>>({});
  const [verifyingReceipt, setVerifyingReceipt] = useState(false);
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [rejectConfirmOpen, setRejectConfirmOpen] = useState(false);
  const [chatPanelOpen, setChatPanelOpen] = useState(false);
  const [chatPrefillText, setChatPrefillText] = useState("");
  const [chatFocusNonce, setChatFocusNonce] = useState(0);
  const [workDoneOtpRevealed, setWorkDoneOtpRevealed] = useState(false);

  // Live Firestore document subscription + immediate local photo sync
  const [liveTicket, setLiveTicket] = useState<TicketRecord | null>(null);
  const [localAddedPhotos, setLocalAddedPhotos] = useState<{
    issue: string[];
    proof: string[];
    receipt: string[];
  }>({ issue: [], proof: [], receipt: [] });
  const [localRemovedPhotos, setLocalRemovedPhotos] = useState<string[]>([]);

  const activeTicketId = selectedTicket?.id || null;

  useEffect(() => {
    if (!activeTicketId) {
      setLiveTicket(null);
      return;
    }
    const unsubscribe = onSnapshot(
      doc(db, "tickets", activeTicketId),
      (snap) => {
        if (snap.exists()) {
          setLiveTicket(
            mapFirestoreTicket(snap.id, snap.data() as Record<string, unknown>)
          );
        }
      },
      (err) => {
        console.error("[TicketDrawer] Live ticket listener error:", err);
      }
    );
    return () => unsubscribe();
  }, [activeTicketId]);

  // Sync form fields only when opening or switching to a different ticket
  useEffect(() => {
    if (!selectedTicket) return;
    setVendorName(selectedTicket.vendorName || "");
    setVendorPhone(selectedTicket.vendorPhone || "");
    setParts(String(selectedTicket.partsCost || 0));
    setLabor(String(selectedTicket.laborCost ?? selectedTicket.mozuriCost ?? 0));
    setPetty(String(selectedTicket.pettyCashCost || 0));
    setPaidFrom(
      selectedTicket.paidFrom === "MANAGER_PETTY_CASH" ? "petty_cash" : "committee_fund"
    );
    setChargedTo(selectedTicket.chargedTo === "COMMON_FUND" ? "common_fund" : "flat");
    setIsEmergency(Boolean(selectedTicket.isEmergencyOverride));
    setEmergencyReason(selectedTicket.emergencyReason || "");
    setOtpInput("");
    setShowOverridePanel(false);
    setOverrideReason("");
    setWaiveReceipt(false);
    setFormError(null);
    setPhotoError(null);
    setCopiedOtp(false);
    setUploadingPhotoKind(null);
    setUploadStage(null);
    setVerifyingReceipt(false);
    setLightboxUrl(null);
    setChatPanelOpen(false);
    setChatPrefillText("");
    setChatFocusNonce(0);
    setWorkDoneOtpRevealed(false);
    setLiveTicket(selectedTicket);
    setLocalAddedPhotos({ issue: [], proof: [], receipt: [] });
    setLocalRemovedPhotos([]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTicketId]);

  // Esc key closes lightbox first, then drawer
  useEffect(() => {
    if (!selectedTicket) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (lightboxUrl) {
          setLightboxUrl(null);
          return;
        }
        if (!rejectConfirmOpen && !busy && !uploadingPhotoKind) {
          closeTicketDrawer();
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [selectedTicket, lightboxUrl, rejectConfirmOpen, busy, uploadingPhotoKind, closeTicketDrawer]);

  const activeTicket =
    selectedTicket && liveTicket?.id === selectedTicket.id ? liveTicket : selectedTicket;
  const isCommon = activeTicket
    ? activeTicket.scope?.toLowerCase() === "common" ||
      activeTicket.flatId?.toUpperCase() === "COMMON"
    : false;
  const tkFlatUpper = (activeTicket?.flatId || "").trim().toUpperCase();
  const isMyFlat = Boolean(activeTicket) && assignedFlats.includes(tkFlatUpper);
  const isFinalized = activeTicket
    ? isTicketFinalized(activeTicket.status, activeTicket.isLocked)
    : false;

  // STRICT RBAC: Manager MUST NEVER see completionOtp
  const canViewOtp =
    Boolean(activeTicket) &&
    !isFinalized &&
    !isManager &&
    (isCommon ? isAdmin : (isOwner || isTenant || isAdmin) && isMyFlat);

  const canParticipateInTicketChat = Boolean(
    activeTicket &&
      user?.uid &&
      (isManagerOrAdmin ||
        (isCommon
          ? activeTicket.createdBy === user.uid
          : isMyFlat || activeTicket.createdBy === user.uid))
  );

  const ticketChat = useTicketConversation({
    ticketId: activeTicket?.id || null,
    enabled: chatFeatureEnabled && canParticipateInTicketChat,
    isOpen: chatPanelOpen,
  });

  const isVerificationStage =
    activeTicket?.status === "awaiting_verification" ||
    activeTicket?.status === "work_done";

  useEffect(() => {
    let cancelled = false;
    if (!activeTicket || !canViewOtp || !isVerificationStage || !user) {
      setRevealedOtp("");
      setLoadingOtp(false);
      return;
    }

    const loadProtectedOtp = async () => {
      try {
        setLoadingOtp(true);
        const token = await user.getIdToken();
        const res = await fetch(
          `/api/tickets/otp?ticketId=${encodeURIComponent(activeTicket.id)}`,
          {
            method: "GET",
            headers: { Authorization: `Bearer ${token}` },
            cache: "no-store",
          }
        );
        if (!res.ok) {
          if (!cancelled) {
            setRevealedOtp(activeTicket.completionOtp || "");
          }
          return;
        }
        const data = (await res.json()) as { completionOtp?: string };
        if (!cancelled) {
          setRevealedOtp(
            String(data.completionOtp || activeTicket.completionOtp || "").trim()
          );
        }
      } catch {
        if (!cancelled) {
          setRevealedOtp(activeTicket.completionOtp || "");
        }
      } finally {
        if (!cancelled) setLoadingOtp(false);
      }
    };

    void loadProtectedOtp();
    return () => {
      cancelled = true;
    };
  }, [
    activeTicket,
    canViewOtp,
    isVerificationStage,
    user,
  ]);

  if (!activeTicket) return null;

  const ticket = activeTicket;

  const canApproveEstimate =
    !isFinalized &&
    (isAdmin || (isOwner && !isCommon && (assignedFlats.length === 0 || isMyFlat)));

  const activeOtpValue = revealedOtp || ticket.completionOtp || "";

  const totalCost =
    ticket.totalCost ||
    ticket.partsCost + (ticket.laborCost ?? ticket.mozuriCost) + ticket.pettyCashCost;

  const removedSet = new Set(localRemovedPhotos);
  const mergeUniquePhotos = (lists: Array<string[] | undefined>, max: number) => {
    const out: string[] = [];
    for (const list of lists) {
      if (!Array.isArray(list)) continue;
      for (const raw of list) {
        const clean = typeof raw === "string" ? raw.trim() : "";
        if (clean && !removedSet.has(clean) && !out.includes(clean)) {
          out.push(clean);
        }
      }
    }
    return out.slice(0, max);
  };

  const issuePhotos = mergeUniquePhotos(
    [ticket.issuePhotoUrls, ticket.photoUrls, localAddedPhotos.issue],
    MAX_ISSUE_PHOTOS_PER_TICKET
  );
  const proofPhotos = mergeUniquePhotos(
    [ticket.proofPhotoUrls, localAddedPhotos.proof],
    MAX_PROOF_PHOTOS_PER_TICKET
  );
  const receiptPhotos = mergeUniquePhotos(
    [
      ticket.receiptPhotoUrls,
      ticket.receiptPhotoUrl ? [ticket.receiptPhotoUrl] : undefined,
      localAddedPhotos.receipt,
    ],
    MAX_RECEIPT_PHOTOS_PER_TICKET
  );

  const effectiveBuildingId = ticket.buildingId || activeBuildingId || "";
  const canManageIssuePhoto =
    !isFinalized &&
    Boolean(effectiveBuildingId) &&
    (isManagerOrAdmin || ticket.createdBy === user?.uid || isCommon || isMyFlat);
  const canUploadIssuePhoto =
    canManageIssuePhoto && issuePhotos.length < MAX_ISSUE_PHOTOS_PER_TICKET;

  const canManageProofPhoto =
    !isFinalized && isManagerOrAdmin && Boolean(effectiveBuildingId);
  const canUploadProofPhoto =
    canManageProofPhoto && proofPhotos.length < MAX_PROOF_PHOTOS_PER_TICKET;

  const canManageReceiptPhoto =
    !isFinalized && isManagerOrAdmin && Boolean(effectiveBuildingId);
  const canUploadReceiptPhoto =
    canManageReceiptPhoto && receiptPhotos.length < MAX_RECEIPT_PHOTOS_PER_TICKET;

  const canVerifyReceipt =
    !isManager &&
    receiptPhotos.length > 0 &&
    ticket.receiptVerificationStatus !== "verified" &&
    (isAdmin || ((isOwner || isTenant) && (isMyFlat || isCommon)));

  const hasReceiptGateSatisfied = receiptPhotos.length > 0 || totalCost <= 0;
  const isOtpGateSatisfied = Boolean(ticket.otpVerified || isFinalized);

  const estPartsNum = Math.max(0, Number(parts) || 0);
  const estLaborNum = Math.max(0, Number(labor) || 0);
  const estPettyNum = Math.max(0, Number(petty) || 0);
  const estTotalPreview = estPartsNum + estLaborNum + estPettyNum;

  const stepIndex = getTicketStepIndex(ticket);
  const steps = ["Reported", "Approved", "Working", "Locked"];

  const statusGuidance = (() => {
    if (isFinalized) {
      if (ticket.closureMethod === "admin_override") {
        return ticket.overrideReason
          ? `Closed & permanently locked via Admin Override: "${ticket.overrideReason}".`
          : "Closed & permanently locked via Admin Override in the building financial ledger.";
      }
      return "Verified via 4-digit OTP and permanently locked in the building financial ledger.";
    }
    if (ticket.status === "rejected") {
      return "Estimate was rejected. Manager may revise and re-submit or close the ticket.";
    }
    if (ticket.status === "work_done") {
      return isManager
        ? "Work is marked Done (Awaiting Verification). Enter resident OTP (with receipt if > ৳0) to close, or Admin can override."
        : "Work is marked Done (Awaiting Verification)! Share the 4-digit OTP below once you've inspected the repair.";
    }
    if (ticket.status === "awaiting_verification") {
      return isManager
        ? "Ask the resident for their 4-digit Completion OTP to finalize and lock this bill."
        : "Job is finished! Read the 4-digit Completion OTP below to the Manager when satisfied.";
    }
    if (ticket.status === "awaiting_approval" || ticket.status === "pending_approval") {
      return "Estimate exceeds ৳ 2,000. Waiting for Flat Owner / Admin approval before work begins.";
    }
    if (ticket.status === "in_progress") {
      return "Repair work is currently in progress. Mark ready for verification once finished.";
    }
    return "Ticket reported. Waiting for Manager inspection and cost estimate.";
  })();

  const handleCopyOtp = () => {
    if (!activeOtpValue || isManager) return;
    navigator.clipboard.writeText(activeOtpValue);
    setCopiedOtp(true);
    toast.success("4-digit Completion OTP copied!");
    setTimeout(() => setCopiedOtp(false), 2000);
  };

  const handleSaveEstimate = async (markVerificationReady: boolean) => {
    if (ticket.isLocked || !isManagerOrAdmin) return;
    if (!isPettyCashWithinCap(estPettyNum)) {
      setFormError(t("pettyCashLimitError"));
      return;
    }
    if (isEmergency && !emergencyReason.trim()) {
      setFormError(t("emergencyReasonRequiredError"));
      return;
    }
    const vendorPhoneError = getBdMobileError(vendorPhone, lang, false);
    if (vendorPhoneError) {
      setFormError(vendorPhoneError);
      return;
    }
    const normalizedVendorPhone = vendorPhone.trim()
      ? normalizeBdMobileInput(vendorPhone)
      : "";

    const nextStatus = markVerificationReady
      ? "awaiting_verification"
      : requiresOwnerApproval(estTotalPreview, isEmergency)
      ? "awaiting_approval"
      : "in_progress";

    try {
      setBusy(true);
      setFormError(null);
      await updateDoc(doc(db, "tickets", ticket.id), {
        vendorName: vendorName.trim(),
        vendorPhone: normalizedVendorPhone,
        partsCost: estPartsNum,
        laborCost: estLaborNum,
        mozuriCost: estLaborNum,
        pettyCashCost: estPettyNum,
        totalCost: estTotalPreview,
        estimatedCost: estTotalPreview,
        paidFrom,
        chargedTo,
        isEmergencyOverride: isEmergency,
        emergencyReason: isEmergency ? emergencyReason.trim() : "",
        status: nextStatus,
        updatedAt: Date.now(),
      });
      toast.success(
        markVerificationReady
          ? "Marked Ready for Verification — resident OTP is now active."
          : nextStatus === "awaiting_approval"
          ? "Estimate saved (> ৳2,000). Sent to Owner/Admin for approval."
          : "Estimate saved and ticket moved to Working."
      );
    } catch (err: unknown) {
      setFormError(err instanceof Error ? err.message : "Failed to update ticket.");
    } finally {
      setBusy(false);
    }
  };

  const uploadStageLabel = (stage: UploadProgressStage | null) => {
    switch (stage) {
      case "compressing":
        return lang === "bn" ? "কম্প্রেস হচ্ছে..." : "Compressing...";
      case "signing":
        return lang === "bn" ? "স্বাক্ষর নেওয়া হচ্ছে..." : "Signing...";
      case "uploading":
        return lang === "bn" ? "আপলোড হচ্ছে..." : "Uploading...";
      case "saving":
        return lang === "bn" ? "সংরক্ষণ হচ্ছে..." : "Saving...";
      default:
        return lang === "bn" ? "প্রস্তুত হচ্ছে..." : "Processing...";
    }
  };

  const handleUploadIssuePhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (ticket.isLocked || !canUploadIssuePhoto || !effectiveBuildingId) {
      const msg = "Cannot upload issue photo: ticket is locked, permission denied, or building missing.";
      console.error("[WebPhotoUpload]", "issue_precheck", {
        isLocked: ticket.isLocked,
        canUploadIssuePhoto,
        effectiveBuildingId,
      });
      setPhotoError(msg);
      toast.error(msg);
      return;
    }

    try {
      setUploadingPhotoKind("issue");
      setUploadStage("compressing");
      setFormError(null);
      setPhotoError(null);
      const { url, sizeKb } = await uploadTicketPhoto({
        buildingId: effectiveBuildingId,
        ticketId: ticket.id,
        file,
        kind: "issue",
        onStageChange: setUploadStage,
      });
      setUploadStage("saving");
      setPhotoSizeMap((prev) => ({ ...prev, [url]: sizeKb }));
      await updateDoc(doc(db, "tickets", ticket.id), {
        issuePhotoUrls: arrayUnion(url),
        photoUrls: arrayUnion(url),
        updatedAt: Date.now(),
      });
      setLocalRemovedPhotos((prev) => prev.filter((u) => u !== url));
      setLocalAddedPhotos((prev) => ({
        ...prev,
        issue: prev.issue.includes(url) ? prev.issue : [...prev.issue, url],
      }));
      setLiveTicket((prev) => {
        const base = prev || ticket;
        const merged = Array.from(
          new Set([...(base.issuePhotoUrls || []), ...(base.photoUrls || []), url])
        );
        return { ...base, issuePhotoUrls: merged, photoUrls: merged };
      });
      toast.success(
        lang === "bn"
          ? `ছবি যুক্ত হয়েছে (${sizeKb} KB)`
          : `Issue photo added (${sizeKb} KB WebP).`
      );
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to upload issue photo.";
      console.error("[WebPhotoUpload]", "issue", err);
      setPhotoError(msg);
      setFormError(msg);
      toast.error(msg);
    } finally {
      setUploadingPhotoKind(null);
      setUploadStage(null);
    }
  };

  const handleDeleteIssuePhoto = async (urlToRemove: string) => {
    if (ticket.isLocked || !canManageIssuePhoto) return;
    try {
      setUploadingPhotoKind("issue");
      setUploadStage("saving");
      setFormError(null);
      setPhotoError(null);
      await updateDoc(doc(db, "tickets", ticket.id), {
        issuePhotoUrls: arrayRemove(urlToRemove),
        photoUrls: arrayRemove(urlToRemove),
        updatedAt: Date.now(),
      });
      setLocalAddedPhotos((prev) => ({
        ...prev,
        issue: prev.issue.filter((u) => u !== urlToRemove),
      }));
      setLocalRemovedPhotos((prev) =>
        prev.includes(urlToRemove) ? prev : [...prev, urlToRemove]
      );
      setLiveTicket((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          issuePhotoUrls: (prev.issuePhotoUrls || []).filter((u) => u !== urlToRemove),
          photoUrls: (prev.photoUrls || []).filter((u) => u !== urlToRemove),
        };
      });
      toast.success(lang === "bn" ? "ছবি মুছে ফেলা হয়েছে।" : "Issue photo removed.");
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to remove issue photo.";
      console.error("[WebPhotoUpload]", "issue_delete", err);
      setPhotoError(msg);
      setFormError(msg);
      toast.error(msg);
    } finally {
      setUploadingPhotoKind(null);
      setUploadStage(null);
    }
  };

  const callCloseGateApi = async (payload: {
    mode?: "mark_work_done" | "verify_otp" | "admin_override";
    otp?: string;
    receiptPhotoUrl?: string;
    receiptPhotoUrls?: string[];
    proofPhotoUrls?: string[];
    overrideReason?: string;
    waiveReceipt?: boolean;
  }) => {
    const idToken = await auth.currentUser?.getIdToken();
    if (!idToken) {
      throw new Error("Please sign in again before updating closure gates.");
    }
    const res = await fetch("/api/tickets/close-gate", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${idToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        buildingId: effectiveBuildingId,
        ticketId: ticket.id,
        ...payload,
      }),
    });
    const raw = await res.text().catch(() => "");
    let data: {
      code?: string;
      error?: string;
      message?: string;
      isLocked?: boolean;
      otpVerified?: boolean;
      proofPhotoUrls?: string[];
      receiptPhotoUrls?: string[];
      receiptPhotoUrl?: string | null;
      receiptVerificationStatus?: "unverified" | "verified" | "none";
    } = {};
    if (raw) {
      try {
        data = JSON.parse(raw) as typeof data;
      } catch {
        data = {};
      }
    }
    if (!res.ok) {
      const detail =
        data.message || data.error || data.code || raw.slice(0, 180) || "Closure gate update failed.";
      const fullErr = `HTTP ${res.status}: ${detail}`;
      console.error("[WebPhotoUpload]", "close_gate", {
        status: res.status,
        data,
      });
      throw new Error(fullErr);
    }
    return data;
  };

  const handleUploadProofPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (ticket.isLocked || !canUploadProofPhoto || !effectiveBuildingId) {
      const msg = "Cannot upload proof photo: ticket is locked or permission denied.";
      console.error("[WebPhotoUpload]", "proof_precheck", {
        isLocked: ticket.isLocked,
        canUploadProofPhoto,
        effectiveBuildingId,
      });
      setPhotoError(msg);
      toast.error(msg);
      return;
    }

    try {
      setUploadingPhotoKind("proof");
      setUploadStage("compressing");
      setFormError(null);
      setPhotoError(null);
      const { url, sizeKb } = await uploadTicketPhoto({
        buildingId: effectiveBuildingId,
        ticketId: ticket.id,
        file,
        kind: "proof",
        onStageChange: setUploadStage,
      });
      setUploadStage("saving");
      setPhotoSizeMap((prev) => ({ ...prev, [url]: sizeKb }));
      const updatedProofs = [...proofPhotos, url].slice(
        0,
        MAX_PROOF_PHOTOS_PER_TICKET
      );
      let savedProofs = updatedProofs;
      try {
        await updateDoc(doc(db, "tickets", ticket.id), {
          proofPhotoUrls: arrayUnion(url),
          updatedAt: Date.now(),
        });
      } catch (fsErr) {
        console.error("[WebPhotoUpload]", "proof_firestore_fallback_close_gate", fsErr);
        const res = await callCloseGateApi({ proofPhotoUrls: updatedProofs });
        if (Array.isArray(res.proofPhotoUrls)) {
          savedProofs = res.proofPhotoUrls;
        }
      }
      setLocalRemovedPhotos((prev) => prev.filter((u) => u !== url));
      setLocalAddedPhotos((prev) => ({
        ...prev,
        proof: prev.proof.includes(url) ? prev.proof : [...prev.proof, url],
      }));
      setLiveTicket((prev) => {
        const base = prev || ticket;
        return { ...base, proofPhotoUrls: savedProofs };
      });
      toast.success(
        lang === "bn"
          ? `কাজের পরের ছবি যুক্ত হয়েছে (${sizeKb} KB)`
          : `Proof of work uploaded (${sizeKb} KB WebP).`
      );
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : "Failed to upload proof of work photo.";
      console.error("[WebPhotoUpload]", "proof", err);
      setPhotoError(msg);
      setFormError(msg);
      toast.error(msg);
    } finally {
      setUploadingPhotoKind(null);
      setUploadStage(null);
    }
  };

  const handleDeleteProofPhoto = async (urlToRemove: string) => {
    if (ticket.isLocked || !canManageProofPhoto) return;
    try {
      setUploadingPhotoKind("proof");
      setUploadStage("saving");
      setFormError(null);
      setPhotoError(null);
      const updatedProofs = proofPhotos.filter((u) => u !== urlToRemove);
      await callCloseGateApi({ proofPhotoUrls: updatedProofs });
      setLocalAddedPhotos((prev) => ({
        ...prev,
        proof: prev.proof.filter((u) => u !== urlToRemove),
      }));
      setLocalRemovedPhotos((prev) =>
        prev.includes(urlToRemove) ? prev : [...prev, urlToRemove]
      );
      setLiveTicket((prev) => (prev ? { ...prev, proofPhotoUrls: updatedProofs } : prev));
      toast.success(
        lang === "bn" ? "প্রমাণ ছবি মুছে ফেলা হয়েছে।" : "Proof photo removed."
      );
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to remove proof photo.";
      console.error("[WebPhotoUpload]", "proof_delete", err);
      setPhotoError(msg);
      setFormError(msg);
      toast.error(msg);
    } finally {
      setUploadingPhotoKind(null);
      setUploadStage(null);
    }
  };

  const handleUploadReceiptPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (ticket.isLocked || !canUploadReceiptPhoto || !effectiveBuildingId) {
      const msg = "Cannot upload receipt photo: ticket is locked or permission denied.";
      console.error("[WebPhotoUpload]", "receipt_precheck", {
        isLocked: ticket.isLocked,
        canUploadReceiptPhoto,
        effectiveBuildingId,
      });
      setPhotoError(msg);
      toast.error(msg);
      return;
    }

    try {
      setUploadingPhotoKind("receipt");
      setUploadStage("compressing");
      setFormError(null);
      setPhotoError(null);
      const { url, sizeKb } = await uploadTicketPhoto({
        buildingId: effectiveBuildingId,
        ticketId: ticket.id,
        file,
        kind: "receipt",
        onStageChange: setUploadStage,
      });
      setUploadStage("saving");
      setPhotoSizeMap((prev) => ({ ...prev, [url]: sizeKb }));
      const updatedReceipts = [...receiptPhotos, url].slice(
        0,
        MAX_RECEIPT_PHOTOS_PER_TICKET
      );
      const result = await callCloseGateApi({ receiptPhotoUrls: updatedReceipts });
      setLocalRemovedPhotos((prev) => prev.filter((u) => u !== url));
      setLocalAddedPhotos((prev) => ({
        ...prev,
        receipt: prev.receipt.includes(url) ? prev.receipt : [...prev.receipt, url],
      }));
      setLiveTicket((prev) => {
        const base = prev || ticket;
        const nextList = Array.isArray(result.receiptPhotoUrls)
          ? result.receiptPhotoUrls
          : updatedReceipts;
        return {
          ...base,
          receiptPhotoUrls: nextList,
          receiptPhotoUrl: result.receiptPhotoUrl ?? base.receiptPhotoUrl ?? nextList[0],
          receiptVerificationStatus: result.receiptVerificationStatus ?? "unverified",
        };
      });
      toast.success(
        result.isLocked
          ? lang === "bn"
            ? "রসিদ আপলোড সম্পন্ন — টিকিট স্থায়ীভাবে লক হয়েছে!"
            : "Receipt uploaded & OTP verified — ticket permanently locked!"
          : lang === "bn"
          ? `ভাউচার আপলোড হয়েছে (${sizeKb} KB) — লক করতে ৪-সংখ্যার ওটিপি দিন`
          : `Receipt uploaded (${sizeKb} KB WebP) — enter resident OTP to finalize closure.`
      );
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to upload receipt photo.";
      console.error("[WebPhotoUpload]", "receipt", err);
      setPhotoError(msg);
      setFormError(msg);
      toast.error(msg);
    } finally {
      setUploadingPhotoKind(null);
      setUploadStage(null);
    }
  };

  const handleDeleteReceiptPhoto = async (urlToRemove: string) => {
    if (ticket.isLocked || !canManageReceiptPhoto) return;
    try {
      setUploadingPhotoKind("receipt");
      setUploadStage("saving");
      setFormError(null);
      setPhotoError(null);
      const updatedReceipts = receiptPhotos.filter((u) => u !== urlToRemove);
      const result = await callCloseGateApi({ receiptPhotoUrls: updatedReceipts });
      setLocalAddedPhotos((prev) => ({
        ...prev,
        receipt: prev.receipt.filter((u) => u !== urlToRemove),
      }));
      setLocalRemovedPhotos((prev) =>
        prev.includes(urlToRemove) ? prev : [...prev, urlToRemove]
      );
      setLiveTicket((prev) =>
        prev
          ? {
              ...prev,
              receiptPhotoUrls: updatedReceipts,
              receiptPhotoUrl: result.receiptPhotoUrl ?? undefined,
              receiptVerificationStatus: result.receiptVerificationStatus ?? "none",
            }
          : prev
      );
      toast.success(lang === "bn" ? "রসিদ মুছে ফেলা হয়েছে।" : "Receipt photo removed.");
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to remove receipt photo.";
      console.error("[WebPhotoUpload]", "receipt_delete", err);
      setPhotoError(msg);
      setFormError(msg);
      toast.error(msg);
    } finally {
      setUploadingPhotoKind(null);
      setUploadStage(null);
    }
  };

  const handleMarkWorkDone = async () => {
    if (isFinalized || !isManagerOrAdmin || !effectiveBuildingId) return;
    try {
      setBusy(true);
      setFormError(null);
      await callCloseGateApi({
        mode: "mark_work_done",
        ...(receiptPhotos.length > 0 ? { receiptPhotoUrls: receiptPhotos } : {}),
      });
      toast.success(
        lang === "bn"
          ? "কাজ সম্পন্ন হিসেবে চিহ্নিত হয়েছে (যাচাইয়ের অপেক্ষায়)।"
          : "Marked Work Done (Awaiting Verification)."
      );
    } catch (err: unknown) {
      setFormError(err instanceof Error ? err.message : "Failed to mark work done.");
    } finally {
      setBusy(false);
    }
  };

  const handleVerifyOtpGate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isFinalized || !isManagerOrAdmin || !effectiveBuildingId) return;
    if (!isPettyCashWithinCap(estPettyNum)) {
      setFormError(t("pettyCashLimitError"));
      return;
    }
    if (totalCost > 0 && receiptPhotos.length === 0) {
      setFormError(
        lang === "bn"
          ? "মোট খরচ ৳০-এর বেশি হলে আগে ভেন্ডর রসিদের ছবি আপলোড করুন।"
          : "Vendor receipt photo is required before closing when total cost exceeds ৳0."
      );
      return;
    }
    const entered = otpInput.trim();
    if (entered.length !== 4) {
      setFormError(t("otpMismatchError"));
      return;
    }

    try {
      setBusy(true);
      setFormError(null);
      await callCloseGateApi({ mode: "verify_otp", otp: entered });
      setOtpInput("");
      toast.success(
        lang === "bn"
          ? "ওটিপি যাচাই সম্পন্ন — টিকিট স্থায়ীভাবে লক ও বন্ধ হয়েছে!"
          : "OTP & receipt verified — ticket closed and permanently locked!"
      );
    } catch (err: unknown) {
      setFormError(err instanceof Error ? err.message : "Failed to verify OTP.");
    } finally {
      setBusy(false);
    }
  };

  const handleAdminOverrideClose = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isFinalized || !isAdmin || !effectiveBuildingId) return;
    const cleanReason = overrideReason.trim();
    if (cleanReason.length < 4) {
      setFormError(
        lang === "bn"
          ? "অ্যাডমিন ওভাররাইডের জন্য কমপক্ষে ৪ অক্ষরের কারণ লিখুন।"
          : "Override reason (at least 4 characters) is required."
      );
      return;
    }
    if (totalCost > 0 && receiptPhotos.length === 0 && !waiveReceipt) {
      setFormError(
        lang === "bn"
          ? "রসিদ আপলোড করুন অথবা কারণ উল্লেখ করে রসিদ মওকুফ নির্বাচন করুন।"
          : "Upload a vendor receipt photo or check Waive Receipt with your override reason."
      );
      return;
    }

    try {
      setBusy(true);
      setFormError(null);
      await callCloseGateApi({
        mode: "admin_override",
        overrideReason: cleanReason,
        waiveReceipt,
      });
      setOverrideReason("");
      setWaiveReceipt(false);
      setShowOverridePanel(false);
      toast.success(
        lang === "bn"
          ? "অ্যাডমিন ওভাররাইড দিয়ে টিকিট বন্ধ ও লক করা হয়েছে!"
          : "Ticket closed & locked via Admin Override."
      );
    } catch (err: unknown) {
      setFormError(err instanceof Error ? err.message : "Admin override closure failed.");
    } finally {
      setBusy(false);
    }
  };

  const handleVerifyReceipt = async () => {
    if (!canVerifyReceipt || !effectiveBuildingId) return;
    try {
      setVerifyingReceipt(true);
      setFormError(null);
      const idToken = await auth.currentUser?.getIdToken();
      if (!idToken) {
        throw new Error("Please sign in again before verifying receipts.");
      }
      const res = await fetch("/api/tickets/verify-receipt", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${idToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          buildingId: effectiveBuildingId,
          ticketId: ticket.id,
        }),
      });
      const data = (await res.json()) as {
        error?: string;
        message?: string;
        verifiedByName?: string;
      };
      if (!res.ok) {
        throw new Error(data.message || data.error || "Failed to verify receipt.");
      }
      toast.success(
        lang === "bn"
          ? "ভেন্ডর রসিদ যাচাই সম্পন্ন হয়েছে।"
          : `Receipt verified by ${data.verifiedByName || "member"}.`
      );
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Receipt verification failed.");
    } finally {
      setVerifyingReceipt(false);
    }
  };

  const handleApprovalDecision = async (decision: "in_progress" | "open") => {
    if (!canApproveEstimate) return;
    try {
      setBusy(true);
      setFormError(null);
      await updateDoc(doc(db, "tickets", ticket.id), {
        status: decision,
        updatedAt: Date.now(),
        reviewedBy: profile?.fullName || user?.displayName || "Resident",
      });
      toast.success(
        decision === "in_progress"
          ? "Estimate approved — work can now proceed."
          : "Estimate rejected and returned to Manager."
      );
      setRejectConfirmOpen(false);
    } catch (err: unknown) {
      setFormError(err instanceof Error ? err.message : "Failed to update approval.");
    } finally {
      setBusy(false);
    }
  };

  const handleAuditEmergency = async () => {
    if (!isAdmin || ticket.isLocked) return;
    try {
      setBusy(true);
      await updateDoc(doc(db, "tickets", ticket.id), {
        emergencyAudited: true,
        auditedAt: Date.now(),
        auditedBy: profile?.fullName || user?.displayName || "Committee Admin",
      });
      toast.success("Emergency override acknowledged in audit log.");
    } catch (err: unknown) {
      setFormError(err instanceof Error ? err.message : "Failed to audit override.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <div
        className="fixed inset-0 z-[70] bg-black/40 flex justify-end no-print"
        onClick={() => !busy && closeTicketDrawer()}
      >
        <aside
          className="w-full sm:w-[520px] h-full bg-white dark:bg-[#141417] border-l border-slate-200 dark:border-[#26262c] shadow-2xl flex flex-col"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Drawer Header */}
          <div className="px-5 py-4 border-b border-slate-200 dark:border-[#26262c] flex items-start justify-between gap-3 shrink-0">
            <div className="space-y-1.5 min-w-0">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-[#1c1c21] border border-slate-200 dark:border-[#26262c] text-[11px] font-bold font-mono text-slate-800 dark:text-zinc-200">
                  {isCommon ? "Common" : `Flat ${ticket.flatId}`}
                </span>
                <StatusBadge status={ticket.status} isLocked={ticket.isLocked} />
                {ticket.isEmergencyOverride && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 text-red-700 dark:text-red-300 text-[11px] font-semibold">
                    <AlertTriangle className="w-3 h-3" />
                    <span>Emergency</span>
                  </span>
                )}
              </div>
              <h2 className="text-base font-bold text-slate-900 dark:text-zinc-100 leading-snug">
                {ticket.title}
              </h2>
              <div className="text-[11px] text-slate-500 dark:text-zinc-400 font-mono tabular-nums">
                {ticket.category} • {formatShortDate(toMillis(ticket.createdAt), lang)}
                {ticket.preferredSlot ? ` • ${ticket.preferredSlot}` : ""}
              </div>
            </div>

            <button
              type="button"
              onClick={closeTicketDrawer}
              className="p-1.5 rounded-lg border border-slate-200 dark:border-[#26262c] text-slate-500 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-zinc-100"
              aria-label="Close ticket inspector"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Scrollable Body */}
          <div className="flex-1 overflow-y-auto p-5 space-y-5">
            {/* 4-Step Progress Stepper */}
            <div className="p-4 rounded-xl border border-slate-200 dark:border-[#26262c] bg-slate-50/70 dark:bg-[#19191d] space-y-3">
              <div className="grid grid-cols-4 gap-1.5">
                {steps.map((label, idx) => {
                  const done = idx <= stepIndex;
                  return (
                    <div key={label} className="space-y-1.5">
                      <div
                        className={`h-1.5 rounded-full transition-colors ${
                          done
                            ? idx === 3
                              ? "bg-emerald-500"
                              : "bg-[#007AFF]"
                            : "bg-slate-200 dark:bg-[#26262c]"
                        }`}
                      />
                      <div
                        className={`text-[10px] font-semibold ${
                          done
                            ? "text-slate-900 dark:text-zinc-100"
                            : "text-slate-400 dark:text-zinc-500"
                        }`}
                      >
                        {label}
                      </div>
                    </div>
                  );
                })}
              </div>
              <p className="text-xs text-slate-600 dark:text-zinc-400 leading-relaxed">
                {statusGuidance}
              </p>
            </div>

            {/* Description */}
            {ticket.description && (
              <div className="space-y-1.5">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-zinc-500">
                  Description
                </div>
                <p className="text-xs text-slate-700 dark:text-zinc-300 leading-relaxed bg-white dark:bg-[#141417] p-3.5 rounded-xl border border-slate-200 dark:border-[#26262c]">
                  {ticket.description}
                </p>
              </div>
            )}

            {/* Emergency Justification */}
            {ticket.isEmergencyOverride && ticket.emergencyReason && (
              <div className="p-3.5 rounded-xl bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-red-800 dark:text-red-300 flex items-center gap-1.5">
                    <AlertTriangle className="w-3.5 h-3.5" />
                    <span>Emergency Override Reason</span>
                  </span>
                  {ticket.emergencyAudited && (
                    <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300">
                      Audited
                    </span>
                  )}
                </div>
                <p className="text-xs text-red-700 dark:text-red-200">
                  {ticket.emergencyReason}
                </p>
                {isAdmin && !ticket.emergencyAudited && !ticket.isLocked && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={handleAuditEmergency}
                    className="px-3 py-1.5 rounded-lg bg-slate-900 dark:bg-zinc-100 text-white dark:text-slate-900 text-xs font-semibold inline-flex items-center gap-1.5"
                  >
                    <ShieldCheck className="w-3.5 h-3.5" />
                    <span>Acknowledge Emergency Audit</span>
                  </button>
                )}
              </div>
            )}

            {/* Structured Cost Breakdown & Vendor Card */}
            <div className="rounded-xl border border-slate-200 dark:border-[#26262c] bg-white dark:bg-[#141417] overflow-hidden">
              <div className="px-4 py-2.5 border-b border-slate-200 dark:border-[#26262c] bg-slate-50/70 dark:bg-[#19191d] flex items-center justify-between">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-zinc-400">
                  Cost &amp; Vendor Breakdown
                </span>
                <span className="text-[10px] font-mono text-slate-500 dark:text-zinc-400">
                  {ticket.chargedTo === "COMMON_FUND" ? "Common Fund" : "Flat Charge"} •{" "}
                  {ticket.paidFrom === "MANAGER_PETTY_CASH" ? "Petty Cash" : "Committee"}
                </span>
              </div>
              <div className="p-4 space-y-2.5 text-xs tabular-nums">
                <div className="flex items-center justify-between">
                  <span className="text-slate-500 dark:text-zinc-400">Parts &amp; Materials</span>
                  <span className="font-mono font-semibold text-slate-900 dark:text-zinc-100">
                    {formatTaka(ticket.partsCost, lang)}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-500 dark:text-zinc-400">Labor / Mozuri</span>
                  <span className="font-mono font-semibold text-slate-900 dark:text-zinc-100">
                    {formatTaka(ticket.laborCost ?? ticket.mozuriCost, lang)}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-500 dark:text-zinc-400">
                    Petty Cash <span className="text-[10px]">(≤ ৳500)</span>
                  </span>
                  <span className="font-mono font-semibold text-slate-900 dark:text-zinc-100">
                    {formatTaka(ticket.pettyCashCost, lang)}
                  </span>
                </div>
                <div className="pt-2 border-t border-slate-200 dark:border-[#26262c] flex items-center justify-between">
                  <span className="font-semibold text-slate-900 dark:text-zinc-100">Total Cost</span>
                  <span className="text-base font-bold font-mono text-[#007AFF]">
                    {formatTaka(totalCost, lang)}
                  </span>
                </div>

                {(ticket.vendorName || ticket.vendorPhone) && (
                  <div className="pt-2.5 mt-1 border-t border-slate-100 dark:border-[#26262c] flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 text-slate-700 dark:text-zinc-300">
                      <User className="w-3.5 h-3.5 text-slate-400" />
                      <span className="font-medium">{ticket.vendorName || "Assigned Technician"}</span>
                    </div>
                    {ticket.vendorPhone && (
                      <a
                        href={`tel:${ticket.vendorPhone}`}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-[#26262c] hover:bg-slate-50 dark:hover:bg-[#1c1c21] text-[11px] font-mono font-semibold text-[#007AFF]"
                      >
                        <Phone className="w-3 h-3" />
                        <span>{ticket.vendorPhone}</span>
                      </a>
                    )}
                  </div>
                )}
              </div>
            </div>

            {uploadingPhotoKind && (
              <div className="p-3 rounded-lg bg-[#007AFF]/10 border border-[#007AFF]/30 text-[#007AFF] text-xs font-semibold flex items-center gap-2">
                <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                <span>{uploadStageLabel(uploadStage)}</span>
              </div>
            )}

            {photoError && (
              <div className="p-3 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-red-700 dark:text-red-300 text-xs font-medium">
                {photoError}
              </div>
            )}

            {/* Bucket 1: Issue ("Before") Photos (Optional, Max 3) */}
            {(issuePhotos.length > 0 || canManageIssuePhoto) && (
              <div className="rounded-xl border border-slate-200 dark:border-[#26262c] bg-white dark:bg-[#141417] p-4 space-y-3">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-1.5">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-zinc-400">
                      {lang === "bn"
                        ? `সমস্যার ছবি — আগে (${issuePhotos.length}/${MAX_ISSUE_PHOTOS_PER_TICKET})`
                        : `Issue ("Before") Photos (${issuePhotos.length}/${MAX_ISSUE_PHOTOS_PER_TICKET})`}
                    </span>
                    <span className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-zinc-800 text-[10px] font-medium text-slate-500 dark:text-zinc-400">
                      {lang === "bn" ? "ঐচ্ছিক" : "Optional"}
                    </span>
                  </div>
                  {canManageIssuePhoto && (
                    <>
                      <input
                        ref={issueFileInputRef}
                        type="file"
                        accept="image/*"
                        onChange={handleUploadIssuePhoto}
                        className="sr-only"
                      />
                      <button
                        type="button"
                        disabled={
                          ticket.isLocked ||
                          !canUploadIssuePhoto ||
                          uploadingPhotoKind !== null
                        }
                        onClick={() => issueFileInputRef.current?.click()}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-black/[0.1] dark:border-white/[0.1] bg-[#FBFBFD] dark:bg-[#19191d] hover:border-[#007AFF] text-[11px] font-semibold text-slate-700 dark:text-zinc-200 disabled:opacity-50"
                      >
                        {uploadingPhotoKind === "issue" ? (
                          <Loader2 className="w-3 h-3 animate-spin text-[#007AFF]" />
                        ) : (
                          <Camera className="w-3 h-3 text-[#007AFF]" />
                        )}
                        <span>
                          {uploadingPhotoKind === "issue"
                            ? uploadStageLabel(uploadStage)
                            : `+ Add (${issuePhotos.length}/${MAX_ISSUE_PHOTOS_PER_TICKET})`}
                        </span>
                      </button>
                    </>
                  )}
                </div>

                {issuePhotos.length > 0 ? (
                  <div className="grid grid-cols-3 gap-2">
                    {issuePhotos.map((photoUrl, idx) => (
                      <div
                        key={`${photoUrl}_${idx}`}
                        className="group relative aspect-video rounded-lg overflow-hidden border border-black/[0.08] dark:border-white/[0.08] bg-slate-100 dark:bg-[#19191d]"
                      >
                        <button
                          type="button"
                          onClick={() => setLightboxUrl(photoUrl)}
                          className="w-full h-full block focus:outline-none"
                          title="Click to zoom"
                        >
                          <TicketPhotoImage
                            rawUrl={photoUrl}
                            transformUrl={getImageKitThumbUrl(photoUrl)}
                            alt={`Issue photo ${idx + 1}`}
                            className="w-full h-full object-cover"
                          />
                        </button>
                        <span className="pointer-events-none absolute bottom-1 left-1 px-1.5 py-0.5 rounded bg-black/65 text-[9px] font-mono text-white tabular-nums">
                          {photoSizeMap[photoUrl] ? `${photoSizeMap[photoUrl]} KB` : "WebP"}
                        </span>
                        {canManageIssuePhoto && (
                          <button
                            type="button"
                            disabled={ticket.isLocked || uploadingPhotoKind !== null}
                            onClick={() => handleDeleteIssuePhoto(photoUrl)}
                            aria-label={`Remove issue photo ${idx + 1}`}
                            className="absolute top-1 right-1 p-1 rounded-md bg-black/65 hover:bg-red-600 text-white disabled:opacity-40"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-[11px] text-slate-500 dark:text-zinc-400">
                    {lang === "bn"
                      ? "ঐচ্ছিক: সমস্যার সর্বোচ্চ ৩টি ছবি (WebP) যুক্ত করুন।"
                      : "Optional: attach up to 3 compressed issue photos."}
                  </p>
                )}
              </div>
            )}

            {/* Bucket 2: Proof of Work ("After") Photos (Optional for Manager/Admin, Max 2) */}
            {(proofPhotos.length > 0 || canManageProofPhoto) && (
              <div className="rounded-xl border border-slate-200 dark:border-[#26262c] bg-white dark:bg-[#141417] p-4 space-y-3">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-1.5">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-zinc-400">
                      {lang === "bn"
                        ? `কাজের প্রমাণ — পরে (${proofPhotos.length}/${MAX_PROOF_PHOTOS_PER_TICKET})`
                        : `Proof of Work ("After") (${proofPhotos.length}/${MAX_PROOF_PHOTOS_PER_TICKET})`}
                    </span>
                    <span className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-zinc-800 text-[10px] font-medium text-slate-500 dark:text-zinc-400">
                      {lang === "bn" ? "ম্যানেজার/অ্যাডমিন" : "Optional"}
                    </span>
                  </div>
                  {canManageProofPhoto && (
                    <>
                      <input
                        ref={proofFileInputRef}
                        type="file"
                        accept="image/*"
                        onChange={handleUploadProofPhoto}
                        className="sr-only"
                      />
                      <button
                        type="button"
                        disabled={
                          ticket.isLocked ||
                          !canUploadProofPhoto ||
                          uploadingPhotoKind !== null
                        }
                        onClick={() => proofFileInputRef.current?.click()}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-black/[0.1] dark:border-white/[0.1] bg-[#FBFBFD] dark:bg-[#19191d] hover:border-[#007AFF] text-[11px] font-semibold text-slate-700 dark:text-zinc-200 disabled:opacity-50"
                      >
                        {uploadingPhotoKind === "proof" ? (
                          <Loader2 className="w-3 h-3 animate-spin text-[#007AFF]" />
                        ) : (
                          <Camera className="w-3 h-3 text-[#007AFF]" />
                        )}
                        <span>
                          {uploadingPhotoKind === "proof"
                            ? uploadStageLabel(uploadStage)
                            : `+ Add After (${proofPhotos.length}/${MAX_PROOF_PHOTOS_PER_TICKET})`}
                        </span>
                      </button>
                    </>
                  )}
                </div>

                {proofPhotos.length > 0 ? (
                  <div className="grid grid-cols-2 gap-2.5">
                    {proofPhotos.map((photoUrl, idx) => (
                      <div
                        key={`${photoUrl}_${idx}`}
                        className="group relative aspect-video rounded-lg overflow-hidden border border-black/[0.08] dark:border-white/[0.08] bg-slate-100 dark:bg-[#19191d]"
                      >
                        <button
                          type="button"
                          onClick={() => setLightboxUrl(photoUrl)}
                          className="w-full h-full block focus:outline-none"
                          title="Click to zoom"
                        >
                          <TicketPhotoImage
                            rawUrl={photoUrl}
                            transformUrl={getImageKitThumbUrl(photoUrl)}
                            alt={`Proof of work photo ${idx + 1}`}
                            className="w-full h-full object-cover"
                          />
                        </button>
                        <span className="pointer-events-none absolute bottom-1 left-1 px-1.5 py-0.5 rounded bg-black/65 text-[9px] font-mono text-white tabular-nums">
                          {photoSizeMap[photoUrl] ? `${photoSizeMap[photoUrl]} KB` : "WebP"}
                        </span>
                        {canManageProofPhoto && (
                          <button
                            type="button"
                            disabled={ticket.isLocked || uploadingPhotoKind !== null}
                            onClick={() => handleDeleteProofPhoto(photoUrl)}
                            aria-label={`Remove proof photo ${idx + 1}`}
                            className="absolute top-1 right-1 p-1 rounded-md bg-black/65 hover:bg-red-600 text-white disabled:opacity-40"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-[11px] text-slate-500 dark:text-zinc-400">
                    {lang === "bn"
                      ? "ঐচ্ছিক: মেরামত শেষের পর কাজের সর্বোচ্চ ২টি ছবি (WebP) যুক্ত করুন।"
                      : "Optional: attach up to 2 completed repair proof photos."}
                  </p>
                )}
              </div>
            )}

            {/* Bucket 3: Vendor Receipt / Cash Memo (Up to 2, Required if totalCost > 0) */}
            {(receiptPhotos.length > 0 || canManageReceiptPhoto || totalCost > 0) && (
              <div className="rounded-xl border border-slate-200 dark:border-[#26262c] bg-white dark:bg-[#141417] p-4 space-y-3">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-zinc-400 flex items-center gap-1.5">
                      <Receipt className="w-3.5 h-3.5 text-[#007AFF]" />
                      <span>
                        {lang === "bn"
                          ? `ভেন্ডর রসিদ / মেমো (${receiptPhotos.length}/${MAX_RECEIPT_PHOTOS_PER_TICKET})`
                          : `Vendor Receipt / Cash Memo (${receiptPhotos.length}/${MAX_RECEIPT_PHOTOS_PER_TICKET})`}
                      </span>
                    </span>
                    {totalCost > 0 && receiptPhotos.length === 0 && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md border border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300 text-[10px] font-semibold">
                        Required (&gt; ৳0)
                      </span>
                    )}
                    {receiptPhotos.length > 0 &&
                      (ticket.receiptVerificationStatus === "verified" ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md border border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 text-[10px] font-semibold">
                          <CheckCircle2 className="w-3 h-3" />
                          <span>
                            Verified by {ticket.receiptVerifiedByName || "Member"}
                          </span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md border border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300 text-[10px] font-semibold">
                          <Clock className="w-3 h-3" />
                          <span>Receipt Unverified</span>
                        </span>
                      ))}
                  </div>
                  {canManageReceiptPhoto && (
                    <>
                      <input
                        ref={receiptFileInputRef}
                        type="file"
                        accept="image/*"
                        onChange={handleUploadReceiptPhoto}
                        className="sr-only"
                      />
                      <button
                        type="button"
                        disabled={
                          ticket.isLocked ||
                          !canUploadReceiptPhoto ||
                          uploadingPhotoKind !== null ||
                          busy
                        }
                        onClick={() => receiptFileInputRef.current?.click()}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-black/[0.1] dark:border-white/[0.1] bg-[#FBFBFD] dark:bg-[#19191d] hover:border-[#007AFF] text-[11px] font-semibold text-slate-700 dark:text-zinc-200 disabled:opacity-50"
                      >
                        {uploadingPhotoKind === "receipt" ? (
                          <Loader2 className="w-3 h-3 animate-spin text-[#007AFF]" />
                        ) : (
                          <Camera className="w-3 h-3 text-[#007AFF]" />
                        )}
                        <span>
                          {uploadingPhotoKind === "receipt"
                            ? uploadStageLabel(uploadStage)
                            : `+ Add Receipt (${receiptPhotos.length}/${MAX_RECEIPT_PHOTOS_PER_TICKET})`}
                        </span>
                      </button>
                    </>
                  )}
                </div>

                {receiptPhotos.length > 0 ? (
                  <div className="grid grid-cols-2 gap-2.5">
                    {receiptPhotos.map((photoUrl, idx) => (
                      <div
                        key={`${photoUrl}_${idx}`}
                        className="group relative aspect-video rounded-lg overflow-hidden border border-black/[0.08] dark:border-white/[0.08] bg-slate-100 dark:bg-[#19191d]"
                      >
                        <button
                          type="button"
                          onClick={() => setLightboxUrl(photoUrl)}
                          className="w-full h-full block focus:outline-none"
                          title="Click to zoom"
                        >
                          <TicketPhotoImage
                            rawUrl={photoUrl}
                            transformUrl={getImageKitThumbUrl(photoUrl)}
                            alt={`Vendor receipt ${idx + 1}`}
                            className="w-full h-full object-cover"
                          />
                        </button>
                        <span className="pointer-events-none absolute bottom-1 left-1 px-1.5 py-0.5 rounded bg-black/65 text-[9px] font-mono text-white tabular-nums">
                          {photoSizeMap[photoUrl] ? `${photoSizeMap[photoUrl]} KB` : "WebP"}
                        </span>
                        {canManageReceiptPhoto && (
                          <button
                            type="button"
                            disabled={ticket.isLocked || uploadingPhotoKind !== null}
                            onClick={() => handleDeleteReceiptPhoto(photoUrl)}
                            aria-label={`Remove receipt ${idx + 1}`}
                            className="absolute top-1 right-1 p-1 rounded-md bg-black/65 hover:bg-red-600 text-white disabled:opacity-40"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-[11px] text-slate-500 dark:text-zinc-400">
                    {totalCost > 0
                      ? lang === "bn"
                        ? "খরচ ৳০-এর বেশি হলে কমপক্ষে ১টি ভেন্ডর রসিদ/মেমো যুক্ত করা বাধ্যতামূলক।"
                        : "Required when total cost exceeds ৳0: upload 1–2 compressed receipts."
                      : lang === "bn"
                      ? "ঐচ্ছিক: প্রয়োজনে সর্বোচ্চ ২টি রসিদ যুক্ত করুন।"
                      : "Optional when total cost is ৳0."}
                  </p>
                )}

                {canVerifyReceipt && (
                  <button
                    type="button"
                    disabled={verifyingReceipt}
                    onClick={handleVerifyReceipt}
                    className="w-full py-2 px-3 rounded-lg bg-[#007AFF] hover:bg-[#0062cc] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 disabled:opacity-50"
                  >
                    {verifyingReceipt ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <ShieldCheck className="w-3.5 h-3.5" />
                    )}
                    <span>{lang === "bn" ? "রসিদ যাচাই করুন" : "Verify Receipt"}</span>
                  </button>
                )}
              </div>
            )}

            {formError && (
              <div className="p-3 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-red-700 dark:text-red-300 text-xs font-medium">
                {formError}
              </div>
            )}

            {/* Repair Conversation Entry Card (Accessible across Open, Approved, In Progress, Work Done & Locked states) */}
            {chatFeatureEnabled && canParticipateInTicketChat && (
              <div
                id="repair-conversation-section"
                className="p-4 rounded-2xl border border-outline-variant bg-surface-container-low space-y-3"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-bold text-on-surface flex items-center gap-1.5">
                        <MessageCircle className="w-4 h-4 text-primary shrink-0" />
                        <span>{chatCopy.repairConversationTitle}</span>
                      </span>
                      {ticketChat.thread &&
                        user?.uid &&
                        isFeedbackThreadUnreadForUser(
                          ticketChat.thread,
                          user.uid,
                          isManagerOrAdmin
                        ) && (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-pill bg-primary-container text-on-primary-container text-xs font-semibold">
                            {chatCopy.unreadLabel}
                          </span>
                        )}
                    </div>
                    <p className="text-xs text-on-surface-variant line-clamp-2 leading-relaxed">
                      {ticketChat.thread?.lastMessage
                        ? ticketChat.thread.lastMessage
                        : chatCopy.emptyTicketChatHint}
                    </p>
                  </div>
                </div>

                {isFinalized && (
                  <p className="text-xs text-on-surface-variant bg-surface-container-lowest border border-outline-variant rounded-xl px-3 py-2 leading-relaxed">
                    {chatCopy.lockedRecordChatNotice}
                  </p>
                )}

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setChatPanelOpen((prev) => !prev)}
                    className={`flex-1 ${
                      easyMode ? "min-h-[56px]" : "min-h-[48px]"
                    } px-4 rounded-xl bg-primary hover:bg-primary-hover text-on-primary text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring`}
                  >
                    <MessageCircle className="w-4 h-4 shrink-0" />
                    <span>
                      {chatPanelOpen
                        ? chatCopy.hideConversationCta
                        : ticketChat.thread
                        ? chatCopy.openConversationCta
                        : chatCopy.messageManagementCta}
                    </span>
                  </button>

                  <Link
                    href={`/feedback?ticketId=${encodeURIComponent(ticket.id)}`}
                    onClick={() => closeTicketDrawer()}
                    className={`${
                      easyMode ? "min-h-[56px]" : "min-h-[48px]"
                    } px-3.5 rounded-xl border border-outline-variant bg-surface-container-lowest hover:bg-secondary-container text-on-surface text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring`}
                  >
                    <span>{chatCopy.openInInboxCta}</span>
                  </Link>
                </div>

                {chatPanelOpen && user?.uid && (
                  <TicketConversationPanel
                    messages={ticketChat.messages}
                    currentUid={user.uid}
                    lang={lang}
                    easyMode={easyMode}
                    loading={ticketChat.loading}
                    loadingOlder={ticketChat.loadingOlder}
                    hasMore={ticketChat.hasMore}
                    error={ticketChat.error}
                    prefillText={chatPrefillText}
                    focusNonce={chatFocusNonce}
                    onSend={ticketChat.sendMessage}
                    onRetry={ticketChat.retryMessage}
                    onLoadOlder={ticketChat.loadOlderMessages}
                  />
                )}
              </div>
            )}

            {/* ROLE-AWARE ACTION PANELS */}

            {/* 0. Work-Done Resident Decision Gate (Confirm resolution vs. Problem not fixed) */}
            {canViewOtp &&
              isVerificationStage &&
              !isManagerOrAdmin &&
              chatFeatureEnabled && (
                <div className="p-4 rounded-2xl border border-outline-variant bg-surface-container-low space-y-3">
                  <div className="space-y-1">
                    <h3 className="text-sm font-bold text-on-surface">
                      {chatCopy.workDoneQuestionTitle}
                    </h3>
                    <p className="text-xs text-on-surface-variant leading-relaxed">
                      {chatCopy.workDoneQuestionHint}
                    </p>
                  </div>
                  <div className="grid grid-cols-1 gap-2.5">
                    <button
                      type="button"
                      onClick={() => {
                        setWorkDoneOtpRevealed(true);
                        document
                          .getElementById("resident-otp-card")
                          ?.scrollIntoView({ behavior: "smooth", block: "nearest" });
                      }}
                      className={`w-full ${
                        easyMode ? "min-h-[72px] text-base" : "min-h-[56px] text-sm"
                      } px-4 rounded-xl bg-primary hover:bg-primary-hover text-on-primary font-semibold inline-flex items-center justify-center gap-2 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring`}
                    >
                      <CheckCircle2 className="w-4 h-4 shrink-0" />
                      <span>{chatCopy.problemResolvedCta}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setChatPanelOpen(true);
                        setChatPrefillText(chatCopy.problemNotFixedPrefill);
                        setChatFocusNonce((n) => n + 1);
                        document
                          .getElementById("repair-conversation-section")
                          ?.scrollIntoView({ behavior: "smooth", block: "nearest" });
                      }}
                      className={`w-full ${
                        easyMode ? "min-h-[72px] text-base" : "min-h-[56px] text-sm"
                      } px-4 rounded-xl border border-warning/40 bg-warning-container hover:opacity-90 text-on-warning-container font-semibold inline-flex items-center justify-center gap-2 transition-opacity focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring`}
                    >
                      <AlertTriangle className="w-4 h-4 shrink-0" />
                      <span>{chatCopy.problemNotFixedCta}</span>
                    </button>
                  </div>
                </div>
              )}

            {/* 1. Resident / Admin OTP Card (NEVER visible to Manager) */}
            {canViewOtp &&
              isVerificationStage &&
              (!chatFeatureEnabled ||
                isManagerOrAdmin ||
                ticket.status === "awaiting_verification" ||
                workDoneOtpRevealed) && (
              <div
                id="resident-otp-card"
                className={`p-4 rounded-xl border border-[#007AFF]/40 bg-[#007AFF]/5 space-y-3 ${
                  workDoneOtpRevealed ? "ring-2 ring-primary/40" : ""
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-[#007AFF] flex items-center gap-1.5">
                    <KeyRound className="w-4 h-4" />
                    <span>4-Digit Completion OTP</span>
                  </span>
                  <div className="flex items-center gap-1.5">
                    {speech.isSupported && activeOtpValue && (
                      <button
                        type="button"
                        onClick={() => void speech.speakOtp(`drawer_otp_${ticket.id}`, activeOtpValue)}
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-[11px] font-semibold transition-colors ${
                          speech.speakingId === `drawer_otp_${ticket.id}` ||
                          speech.loadingId === `drawer_otp_${ticket.id}`
                            ? "border-[#007AFF] bg-[#007AFF]/10 text-[#007AFF]"
                            : "bg-white dark:bg-[#141417] border-slate-200 dark:border-[#26262c] text-slate-700 dark:text-zinc-200 hover:border-[#007AFF]"
                        }`}
                      >
                        {speech.loadingId === `drawer_otp_${ticket.id}` ? (
                          <>
                            <Loader2 className="w-3 h-3 animate-spin" />
                            <span>{lang === "bn" ? "লোড হচ্ছে..." : "Loading..."}</span>
                          </>
                        ) : speech.speakingId === `drawer_otp_${ticket.id}` ? (
                          <>
                            <Square className="w-3 h-3 fill-current" />
                            <span>{lang === "bn" ? "থামুন" : "Stop"}</span>
                          </>
                        ) : (
                          <>
                            <Volume2 className="w-3 h-3" />
                            <span>{lang === "bn" ? "শুনুন" : "Listen"}</span>
                          </>
                        )}
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={!activeOtpValue}
                      onClick={handleCopyOtp}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white dark:bg-[#141417] border border-slate-200 dark:border-[#26262c] text-[11px] font-semibold text-slate-700 dark:text-zinc-200 hover:border-[#007AFF] disabled:opacity-50"
                    >
                      {copiedOtp ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
                      <span>{copiedOtp ? "Copied" : "Copy OTP"}</span>
                    </button>
                  </div>
                </div>
                <div className="py-3 rounded-lg bg-white dark:bg-[#141417] border border-slate-200 dark:border-[#26262c] text-center font-mono text-2xl font-extrabold tracking-[0.35em] text-slate-900 dark:text-zinc-100">
                  {loadingOtp && !activeOtpValue ? "••••" : formatSpacedOtp(activeOtpValue, lang)}
                </div>
                <p className="text-[11px] text-slate-600 dark:text-zinc-400">
                  Share this code with the Manager at your door ONLY after verifying the repair is complete.
                </p>
              </div>
            )}

            {/* 2. Owner / Admin Estimate Approval (> 2,000 BDT) */}
            {canApproveEstimate &&
              (ticket.status === "awaiting_approval" || ticket.status === "pending_approval") && (
                <div className="p-4 rounded-xl border border-amber-300 dark:border-amber-900 bg-amber-50/70 dark:bg-amber-950/20 space-y-3">
                  <div className="text-xs font-bold text-amber-900 dark:text-amber-300">
                    Estimate Pre-Approval Required ({formatTaka(totalCost, lang)})
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleApprovalDecision("in_progress")}
                      className="flex-1 py-2.5 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 disabled:opacity-50"
                    >
                      {busy ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <>
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Approve Estimate</span>
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => setRejectConfirmOpen(true)}
                      className="py-2.5 px-3.5 rounded-lg border border-red-300 dark:border-red-900 bg-white dark:bg-[#141417] hover:bg-red-50 dark:hover:bg-red-950/40 text-red-600 dark:text-red-400 text-xs font-semibold inline-flex items-center justify-center gap-1.5 disabled:opacity-50"
                    >
                      <XCircle className="w-3.5 h-3.5" />
                      <span>Reject</span>
                    </button>
                  </div>
                </div>
              )}

            {/* 3. Manager / Admin Inline Estimate + Lifecycle Closure Form (when not locked) */}
            {isManagerOrAdmin && !isFinalized && (
              <div className="p-4 rounded-xl border border-slate-200 dark:border-[#26262c] bg-slate-50/60 dark:bg-[#19191d] space-y-3.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-900 dark:text-zinc-100 flex items-center gap-1.5">
                    <Wrench className="w-3.5 h-3.5 text-[#007AFF]" />
                    <span>
                      {ticket.status === "work_done"
                        ? "Work Done (Awaiting Verification)"
                        : ticket.status === "awaiting_verification"
                        ? "Verify Resident OTP & Lock Bill"
                        : "Log / Update Estimate & Costs"}
                    </span>
                  </span>
                  <span className="text-[11px] font-mono font-bold text-[#007AFF] tabular-nums">
                    {formatTaka(estTotalPreview, lang)}
                  </span>
                </div>

                {!isVerificationStage ? (
                  <>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-600 dark:text-zinc-400 mb-1">
                          Vendor Name
                        </label>
                        <input
                          type="text"
                          value={vendorName}
                          onChange={(e) => setVendorName(e.target.value)}
                          placeholder="e.g. Kamal Mistri"
                          className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-[#26262c] bg-white dark:bg-[#141417] text-xs text-slate-900 dark:text-zinc-100 focus:ring-2 focus:ring-[#007AFF] focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-600 dark:text-zinc-400 mb-1">
                          Vendor Phone
                        </label>
                        <input
                          type="tel"
                          inputMode="numeric"
                          maxLength={11}
                          value={vendorPhone}
                          onChange={(e) => setVendorPhone(normalizeBdMobileInput(e.target.value))}
                          placeholder="017XXXXXXXX"
                          className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-[#26262c] bg-white dark:bg-[#141417] text-xs font-mono text-slate-900 dark:text-zinc-100 focus:ring-2 focus:ring-[#007AFF] focus:outline-none"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-2">
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-600 dark:text-zinc-400 mb-1">
                          Parts (৳)
                        </label>
                        <input
                          type="number"
                          min="0"
                          step="any"
                          value={parts}
                          onChange={(e) => setParts(e.target.value)}
                          className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-[#26262c] bg-white dark:bg-[#141417] text-xs font-mono font-semibold tabular-nums text-slate-900 dark:text-zinc-100 focus:ring-2 focus:ring-[#007AFF] focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-600 dark:text-zinc-400 mb-1">
                          Labor (৳)
                        </label>
                        <input
                          type="number"
                          min="0"
                          step="any"
                          value={labor}
                          onChange={(e) => setLabor(e.target.value)}
                          className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-[#26262c] bg-white dark:bg-[#141417] text-xs font-mono font-semibold tabular-nums text-slate-900 dark:text-zinc-100 focus:ring-2 focus:ring-[#007AFF] focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-600 dark:text-zinc-400 mb-1">
                          Petty (≤{PETTY_CASH_CAP_BDT})
                        </label>
                        <input
                          type="number"
                          min="0"
                          max={PETTY_CASH_CAP_BDT}
                          step="any"
                          value={petty}
                          onChange={(e) => setPetty(e.target.value)}
                          className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-[#26262c] bg-white dark:bg-[#141417] text-xs font-mono font-semibold tabular-nums text-slate-900 dark:text-zinc-100 focus:ring-2 focus:ring-[#007AFF] focus:outline-none"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <select
                        value={paidFrom}
                        onChange={(e) =>
                          setPaidFrom(e.target.value as "petty_cash" | "committee_fund")
                        }
                        className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-[#26262c] bg-white dark:bg-[#141417] text-xs text-slate-900 dark:text-zinc-100"
                      >
                        <option value="petty_cash">Manager Petty Cash</option>
                        <option value="committee_fund">Committee Fund</option>
                      </select>
                      <select
                        value={chargedTo}
                        onChange={(e) =>
                          setChargedTo(e.target.value as "flat" | "common_fund")
                        }
                        className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-[#26262c] bg-white dark:bg-[#141417] text-xs text-slate-900 dark:text-zinc-100"
                      >
                        <option value="flat">Charge to Flat</option>
                        <option value="common_fund">Charge to Common Fund</option>
                      </select>
                    </div>

                    <label className="flex items-center gap-2 text-xs font-semibold text-red-700 dark:text-red-400">
                      <input
                        type="checkbox"
                        checked={isEmergency}
                        onChange={(e) => setIsEmergency(e.target.checked)}
                        className="rounded border-red-300 text-red-600 focus:ring-red-500"
                      />
                      <span>{t("emergencyOverrideLabel")}</span>
                    </label>

                    {isEmergency && (
                      <textarea
                        rows={2}
                        placeholder="Mandatory emergency justification..."
                        value={emergencyReason}
                        onChange={(e) => setEmergencyReason(e.target.value)}
                        className="w-full px-2.5 py-1.5 rounded-lg border border-red-300 dark:border-red-900 bg-white dark:bg-[#141417] text-xs text-slate-900 dark:text-zinc-100 focus:ring-2 focus:ring-red-500 focus:outline-none"
                      />
                    )}

                    <div className="flex flex-col sm:flex-row gap-2 pt-1">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleSaveEstimate(false)}
                        className="flex-1 py-2 px-3 rounded-lg bg-[#007AFF] hover:bg-[#0062cc] text-white text-xs font-semibold disabled:opacity-50"
                      >
                        {busy ? "Saving..." : requiresOwnerApproval(estTotalPreview, isEmergency) ? `Submit Estimate (>৳${APPROVAL_THRESHOLD_BDT.toLocaleString()})` : "Save & Start Work"}
                      </button>
                      {(ticket.status === "in_progress" || !requiresOwnerApproval(estTotalPreview, isEmergency)) && (
                        <>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => handleSaveEstimate(true)}
                            className="flex-1 py-2 px-3 rounded-lg border border-slate-300 dark:border-[#26262c] bg-white dark:bg-[#141417] hover:bg-slate-100 dark:hover:bg-[#1c1c21] text-slate-800 dark:text-zinc-100 text-xs font-semibold disabled:opacity-50"
                          >
                            Request OTP
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={handleMarkWorkDone}
                            className="flex-1 py-2 px-3 rounded-lg border border-[#007AFF]/40 bg-[#007AFF]/10 hover:bg-[#007AFF]/15 text-[#007AFF] text-xs font-semibold disabled:opacity-50"
                          >
                            {lang === "bn" ? "কাজ সম্পন্ন" : "Mark Work Done"}
                          </button>
                        </>
                      )}
                    </div>
                  </>
                ) : (
                  <div className="space-y-3.5">
                    {ticket.status === "work_done" ? (
                      <div className="px-3 py-2 rounded-lg border border-[#007AFF]/30 bg-[#007AFF]/10 text-[#007AFF] text-xs font-medium flex items-center justify-between gap-2">
                        <span>
                          {lang === "bn"
                            ? "কাজ সম্পন্ন — বাসিন্দার ওটিপি বা অ্যাডমিন যাচাইয়ের অপেক্ষায়"
                            : "Work Done (Awaiting Verification)"}
                        </span>
                        {ticket.workDoneAt && (
                          <span className="text-[11px] opacity-80 tabular-nums">
                            {formatShortDate(ticket.workDoneAt, lang)}
                          </span>
                        )}
                      </div>
                    ) : (
                      <button
                        type="button"
                        disabled={busy || uploadingPhotoKind !== null}
                        onClick={handleMarkWorkDone}
                        className="w-full py-2 px-3 rounded-lg border border-[#007AFF]/40 bg-[#007AFF]/10 hover:bg-[#007AFF]/15 text-[#007AFF] text-xs font-semibold disabled:opacity-50"
                      >
                        {lang === "bn"
                          ? "কাজ সম্পন্ন হিসেবে চিহ্নিত করুন (ওটিপি ছাড়াই)"
                          : "Mark Work Done (Non-Blocking)"}
                      </button>
                    )}

                    {/* 2-Step Dual-Gate Status Bar */}
                    <div className="rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[#FBFBFD] dark:bg-[#0B0B0D] divide-y divide-black/[0.06] dark:divide-white/[0.06] text-xs">
                      <div className="px-3 py-2 flex items-center justify-between">
                        <span className="font-medium text-slate-700 dark:text-zinc-200">
                          Gate 1 — Resident OTP
                        </span>
                        <span
                          className={`font-semibold tabular-nums ${
                            isOtpGateSatisfied
                              ? "text-emerald-600 dark:text-emerald-400"
                              : "text-amber-600 dark:text-amber-400"
                          }`}
                        >
                          {isOtpGateSatisfied ? "✓ Verified" : "⏳ Pending"}
                        </span>
                      </div>
                      <div className="px-3 py-2 flex items-center justify-between">
                        <span className="font-medium text-slate-700 dark:text-zinc-200">
                          Gate 2 — Vendor Receipt
                        </span>
                        <span
                          className={`font-semibold tabular-nums ${
                            hasReceiptGateSatisfied
                              ? "text-emerald-600 dark:text-emerald-400"
                              : "text-amber-600 dark:text-amber-400"
                          }`}
                        >
                          {receiptPhotos.length > 0
                            ? `✓ Uploaded (${receiptPhotos.length}/${MAX_RECEIPT_PHOTOS_PER_TICKET})`
                            : totalCost <= 0
                            ? "Exempt (৳0)"
                            : "⏳ Required"}
                        </span>
                      </div>
                    </div>

                    {/* Gate 2 Independent Upload (for totalCost > 0) */}
                    {totalCost > 0 && canUploadReceiptPhoto && (
                      <div className="space-y-1.5">
                        <button
                          type="button"
                          disabled={ticket.isLocked || uploadingPhotoKind !== null || busy}
                          onClick={() => receiptFileInputRef.current?.click()}
                          className="w-full py-2 px-3 rounded-lg border border-[#007AFF]/40 bg-white dark:bg-[#141417] hover:bg-[#007AFF]/5 text-[#007AFF] text-xs font-semibold inline-flex items-center justify-center gap-1.5 disabled:opacity-50"
                        >
                          {uploadingPhotoKind === "receipt" ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <Camera className="w-3.5 h-3.5" />
                          )}
                          <span>
                            {uploadingPhotoKind === "receipt"
                              ? lang === "bn"
                                ? "রসিদ আপলোড হচ্ছে..."
                                : "Uploading compressed receipt..."
                              : receiptPhotos.length > 0
                              ? `Add Another Receipt (${receiptPhotos.length}/${MAX_RECEIPT_PHOTOS_PER_TICKET})`
                              : "Upload Vendor Receipt Photo (Mandatory > ৳0)"}
                          </span>
                        </button>
                      </div>
                    )}

                    {/* Gate 1 Independent OTP Verification */}
                    {!isOtpGateSatisfied && (
                      <form onSubmit={handleVerifyOtpGate} className="space-y-2.5">
                        <p className="text-[11px] text-slate-600 dark:text-zinc-400">
                          Enter the resident&apos;s 4-digit Completion OTP. Once both gates pass, this ticket locks automatically.
                        </p>
                        <input
                          type="text"
                          required
                          maxLength={4}
                          inputMode="numeric"
                          value={otpInput}
                          onChange={(e) => setOtpInput(e.target.value.replace(/\D/g, "").slice(0, 4))}
                          placeholder="4-digit OTP"
                          className="w-full px-3 py-2.5 rounded-lg border border-slate-300 dark:border-[#26262c] bg-white dark:bg-[#141417] text-center font-mono text-lg font-bold tracking-[0.35em] text-slate-900 dark:text-zinc-100 focus:ring-2 focus:ring-[#007AFF] focus:outline-none"
                        />
                        <button
                          type="submit"
                          disabled={
                            busy ||
                            uploadingPhotoKind !== null ||
                            otpInput.trim().length < 4 ||
                            (totalCost > 0 && receiptPhotos.length === 0)
                          }
                          className="w-full py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold disabled:opacity-50 inline-flex items-center justify-center gap-1.5"
                        >
                          {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Lock className="w-3.5 h-3.5" />}
                          <span>
                            {hasReceiptGateSatisfied
                              ? "Verify OTP & Close Ticket"
                              : "Upload Receipt Above First"}
                          </span>
                        </button>
                      </form>
                    )}
                  </div>
                )}

                {/* Admin-Only Audited Override Close (STRICTLY hidden from Manager/Owner/Tenant) */}
                {isAdmin && (
                  <div className="pt-2.5 border-t border-black/[0.08] dark:border-white/[0.08]">
                    <button
                      type="button"
                      onClick={() => setShowOverridePanel((prev) => !prev)}
                      className="w-full py-2 px-3 rounded-lg border border-amber-500/30 bg-amber-500/10 hover:bg-amber-500/15 text-amber-800 dark:text-amber-300 text-xs font-semibold flex items-center justify-between"
                    >
                      <span className="inline-flex items-center gap-1.5">
                        <ShieldCheck className="w-3.5 h-3.5" />
                        <span>
                          {lang === "bn" ? "অ্যাডমিন ওভাররাইড ক্লোজ" : "Admin Override Close"}
                        </span>
                      </span>
                      <span>{showOverridePanel ? "−" : "+"}</span>
                    </button>

                    {showOverridePanel && (
                      <form onSubmit={handleAdminOverrideClose} className="mt-2.5 space-y-2.5 p-3 rounded-lg bg-white dark:bg-[#141417] border border-amber-500/30">
                        <p className="text-[11px] text-amber-800 dark:text-amber-300">
                          Audited emergency/committee closure when resident OTP is unavailable. Reason is permanently logged.
                        </p>
                        <textarea
                          rows={2}
                          required
                          maxLength={500}
                          value={overrideReason}
                          onChange={(e) => setOverrideReason(e.target.value)}
                          placeholder="Audit reason (min 4 chars), e.g. Owner travelling abroad, verified via phone."
                          className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-[#26262c] bg-[#FBFBFD] dark:bg-[#0B0B0D] text-xs text-slate-900 dark:text-zinc-100 focus:ring-2 focus:ring-amber-500 focus:outline-none"
                        />
                        {totalCost > 0 && receiptPhotos.length === 0 && (
                          <label className="flex items-center gap-2 text-[11px] font-medium text-amber-900 dark:text-amber-200">
                            <input
                              type="checkbox"
                              checked={waiveReceipt}
                              onChange={(e) => setWaiveReceipt(e.target.checked)}
                              className="rounded border-amber-400 text-amber-600 focus:ring-amber-500"
                            />
                            <span>Waive vendor receipt photo (logged with audit reason)</span>
                          </label>
                        )}
                        <button
                          type="submit"
                          disabled={busy || uploadingPhotoKind !== null}
                          className="w-full py-2 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold disabled:opacity-50 inline-flex items-center justify-center gap-1.5"
                        >
                          {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Lock className="w-3.5 h-3.5" />}
                          <span>Close &amp; Lock via Admin Override</span>
                        </button>
                      </form>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* 4. Locked Immutable Audit Banner + Large-Print Receipt & WhatsApp Share */}
            {(isFinalized || receiptPhotos.length > 0) && (
              <div
                className={`p-4 rounded-2xl border space-y-3 print-only-card ${
                  isFinalized
                    ? "border-emerald-300 dark:border-emerald-900 bg-emerald-50/70 dark:bg-emerald-950/25"
                    : "border-[#D1D1D6] dark:border-[#2C2C2E] bg-white dark:bg-[#1C1C1E]"
                }`}
              >
                {isFinalized && (
                  <div className="flex items-start gap-2.5">
                    <Lock className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                    <div>
                      <div className="text-xs font-bold text-emerald-900 dark:text-emerald-300 flex flex-wrap items-center gap-1.5">
                        <span>
                          {ticket.closureMethod === "admin_override"
                            ? "Closed via Admin Override & Locked"
                            : "Verified & Permanently Locked"}
                        </span>
                      </div>
                      <p className="text-xs text-emerald-800 dark:text-emerald-400 mt-0.5">
                        Flat {ticket.flatId} • {ticket.title} • {formatTaka(totalCost, lang)}
                      </p>
                      {ticket.closureMethod === "admin_override" && ticket.overrideReason && (
                        <p className="text-[11px] text-amber-800 dark:text-amber-300 mt-1">
                          Override reason: {ticket.overrideReason}
                        </p>
                      )}
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 no-print">
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="min-h-[44px] py-2 px-3 rounded-xl bg-white dark:bg-[#1C1C1E] border border-[#D1D1D6] dark:border-[#2C2C2E] hover:border-[#007AFF] text-[#111114] dark:text-[#F2F2F7] text-xs font-semibold inline-flex items-center justify-center gap-1.5"
                  >
                    <Printer className="w-4 h-4 text-[#007AFF]" />
                    <span>{lang === "bn" ? "রসিদ প্রিন্ট" : "Print Large Receipt"}</span>
                  </button>

                  <a
                    href={`https://wa.me/?text=${encodeURIComponent(
                      lang === "bn"
                        ? `BashaCare রসিদ (${activeMembership?.buildingName || "Apartment"})\nফ্ল্যাট: ${
                            ticket.flatId
                          }\nসমস্যা: ${ticket.title}\nমোট খরচ: ${formatTaka(totalCost, "bn")}\nঅবস্থা: ${
                            ticket.isLocked ? "সম্পন্ন ও লক" : "রসিদ যুক্ত"
                          }`
                        : `BashaCare Receipt (${activeMembership?.buildingName || "Apartment"})\nFlat: ${
                            ticket.flatId
                          }\nIssue: ${ticket.title}\nTotal Cost: ${formatTaka(totalCost, "en")}\nStatus: ${
                            ticket.isLocked ? "Verified & Locked" : "Receipt Attached"
                          }`
                    )}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="min-h-[44px] py-2 px-3 rounded-xl bg-emerald-500/10 border border-emerald-500/40 hover:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-xs font-semibold inline-flex items-center justify-center gap-1.5"
                  >
                    <MessageCircle className="w-4 h-4" />
                    <span>{lang === "bn" ? "হোয়াটসঅ্যাপে পাঠান" : "Share on WhatsApp"}</span>
                  </a>
                </div>

                {ticket.isLocked && (
                  <button
                    type="button"
                    onClick={() =>
                      downloadSingleTicketReceiptPdf(
                        ticket,
                        activeMembership?.buildingName || "BashaCare Apartment"
                      )
                    }
                    className="no-print w-full min-h-[44px] py-2 px-3 rounded-xl bg-white dark:bg-[#1C1C1E] border border-emerald-300 dark:border-emerald-800 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 text-xs font-semibold inline-flex items-center justify-center gap-1.5"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    <span>Download PDF Receipt</span>
                  </button>
                )}

                <div className="hidden print:flex pt-3 mt-2 border-t border-zinc-200 justify-center">
                  <IMonoAttribution prefixText="Generated by BashaCare" onLightSurface />
                </div>
              </div>
            )}
          </div>
        </aside>
      </div>

      <ConfirmModal
        open={rejectConfirmOpen}
        title="Reject Repair Estimate?"
        description="This will return the ticket to Open status so the Manager can revise the quote or vendor."
        confirmLabel="Reject Estimate"
        destructive
        loading={busy}
        onConfirm={() => handleApprovalDecision("open")}
        onCancel={() => setRejectConfirmOpen(false)}
      />

      {/* Photo Lightbox Preview Modal */}
      {lightboxUrl && (
        <div
          className="fixed inset-0 z-[70] bg-black/80 backdrop-blur-[2px] flex items-center justify-center p-4"
          onClick={() => setLightboxUrl(null)}
        >
          <div
            className="relative max-w-3xl w-full rounded-xl overflow-hidden bg-[#141417] border border-white/15"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setLightboxUrl(null)}
              className="absolute top-3 right-3 p-1.5 rounded-lg bg-black/60 text-white hover:bg-black/80"
              aria-label="Close preview"
            >
              <X className="w-4 h-4" />
            </button>
            <TicketPhotoImage
              rawUrl={lightboxUrl}
              transformUrl={getImageKitZoomUrl(lightboxUrl)}
              alt="Enlarged ticket attachment"
              className="w-full max-h-[82vh] object-contain"
            />
          </div>
        </div>
      )}
    </>
  );
}
