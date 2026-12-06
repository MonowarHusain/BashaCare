"use client";

import React, { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import {
  collection,
  onSnapshot,
  doc,
  setDoc,
  updateDoc,
  deleteDoc,
  query,
  where,
} from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useAuth } from "@/context/AuthContext";
import { useI18n } from "@/context/I18nContext";
import { getAssignedFlats, getRoleFlags } from "@/lib/rbac";
import {
  exportLedgerToExcel,
  exportLedgerToPdf,
  filterTicketsForTenantPrivacy,
  mapFirestoreTicket,
  toMillis,
  TicketRecord,
  AdjustmentNoteRecord,
} from "@/lib/exportUtils";
import {
  LayoutDashboard,
  Wrench,
  Clock,
  AlertTriangle,
  Building,
  FileSpreadsheet,
  FileDown,
  CheckCircle,
  XCircle,
  ShieldCheck,
  Loader2,
  ReceiptText,
  ArrowRight,
  Megaphone,
  AlertCircle,
  Plus,
  Search,
  Lock,
  Calculator,
  KeyRound,
  Wallet,
  X,
  Info,
  Trash2,
} from "lucide-react";

interface NoticeRecord {
  id: string;
  buildingId: string;
  title: string;
  body: string;
  createdBy: string;
  createdAt: number;
}

type StatusTab =
  | "all"
  | "open"
  | "awaiting_approval"
  | "in_progress"
  | "awaiting_verification"
  | "completed";

interface TicketWorkspaceProps {
  mode?: "dashboard" | "tickets";
}

interface TicketCostFieldsProps {
  vendorName: string;
  onVendorNameChange: (v: string) => void;
  vendorPhone: string;
  onVendorPhoneChange: (v: string) => void;
  parts: string;
  onPartsChange: (v: string) => void;
  labor: string;
  onLaborChange: (v: string) => void;
  petty: string;
  onPettyChange: (v: string) => void;
  paidFrom: "petty_cash" | "committee_fund";
  onPaidFromChange: (v: "petty_cash" | "committee_fund") => void;
  chargedTo: "flat" | "common_fund";
  onChargedToChange: (v: "flat" | "common_fund") => void;
  totalPreview: number;
  totalAccentClass: string;
  t: (key: Parameters<ReturnType<typeof useI18n>["t"]>[0]) => string;
}

function TicketCostFields({
  vendorName,
  onVendorNameChange,
  vendorPhone,
  onVendorPhoneChange,
  parts,
  onPartsChange,
  labor,
  onLaborChange,
  petty,
  onPettyChange,
  paidFrom,
  onPaidFromChange,
  chargedTo,
  onChargedToChange,
  totalPreview,
  totalAccentClass,
  t,
}: TicketCostFieldsProps) {
  return (
    <>
      <div className="grid grid-cols-2 gap-2">
        <div>
          <label className="block text-xs font-bold text-slate-700 mb-1">
            {t("vendorNameLabel")}
          </label>
          <input
            type="text"
            placeholder="e.g. Kamal Mistri"
            value={vendorName}
            onChange={(e) => onVendorNameChange(e.target.value)}
            className="w-full px-3 py-2 border border-slate-300 rounded-xl text-xs focus:ring-2 focus:ring-sky-600 focus:outline-none"
          />
        </div>
        <div>
          <label className="block text-xs font-bold text-slate-700 mb-1">
            {t("vendorPhoneLabel")}
          </label>
          <input
            type="tel"
            placeholder="017XXXXXXXX"
            value={vendorPhone}
            onChange={(e) => onVendorPhoneChange(e.target.value)}
            className="w-full px-3 py-2 border border-slate-300 rounded-xl text-xs focus:ring-2 focus:ring-sky-600 focus:outline-none"
          />
        </div>
      </div>

      <div className="grid grid-cols-3 gap-2">
        <div>
          <label className="block text-xs font-bold text-slate-700 mb-1">
            {t("partsCostLabel")}
          </label>
          <input
            type="number"
            min="0"
            step="any"
            value={parts}
            onChange={(e) => onPartsChange(e.target.value)}
            className="w-full px-3 py-2 border border-slate-300 rounded-xl text-xs font-mono font-bold focus:ring-2 focus:ring-sky-600 focus:outline-none"
          />
        </div>
        <div>
          <label className="block text-xs font-bold text-slate-700 mb-1">
            {t("laborCostLabel")}
          </label>
          <input
            type="number"
            min="0"
            step="any"
            value={labor}
            onChange={(e) => onLaborChange(e.target.value)}
            className="w-full px-3 py-2 border border-slate-300 rounded-xl text-xs font-mono font-bold focus:ring-2 focus:ring-sky-600 focus:outline-none"
          />
        </div>
        <div>
          <label className="block text-xs font-bold text-slate-700 mb-1">
            {t("pettyCashLabel")}
          </label>
          <input
            type="number"
            min="0"
            max="500"
            step="any"
            value={petty}
            onChange={(e) => onPettyChange(e.target.value)}
            className="w-full px-3 py-2 border border-slate-300 rounded-xl text-xs font-mono font-bold focus:ring-2 focus:ring-sky-600 focus:outline-none"
          />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <div>
          <label className="block text-xs font-bold text-slate-700 mb-1">
            {t("paidFrom")}
          </label>
          <select
            value={paidFrom}
            onChange={(e) =>
              onPaidFromChange(e.target.value as "petty_cash" | "committee_fund")
            }
            className="w-full px-3 py-2 border border-slate-300 rounded-xl text-xs font-semibold focus:ring-2 focus:ring-sky-600 focus:outline-none"
          >
            <option value="petty_cash">{t("paidFromPettyOption")}</option>
            <option value="committee_fund">{t("paidFromCommitteeOption")}</option>
          </select>
        </div>
        <div>
          <label className="block text-xs font-bold text-slate-700 mb-1">
            {t("chargedTo")}
          </label>
          <select
            value={chargedTo}
            onChange={(e) =>
              onChargedToChange(e.target.value as "flat" | "common_fund")
            }
            className="w-full px-3 py-2 border border-slate-300 rounded-xl text-xs font-semibold focus:ring-2 focus:ring-sky-600 focus:outline-none"
          >
            <option value="flat">{t("chargedToFlatOption")}</option>
            <option value="common_fund">{t("chargedToCommonOption")}</option>
          </select>
        </div>
      </div>

      <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between text-xs font-bold">
        <span>{t("totalCost")}:</span>
        <span className={`text-base font-black font-mono ${totalAccentClass}`}>
          ৳ {totalPreview.toLocaleString()} BDT
        </span>
      </div>
    </>
  );
}

export default function TicketWorkspace({ mode = "dashboard" }: TicketWorkspaceProps) {
  const {
    user,
    profile,
    activeBuildingId,
    activeMembership,
    isEmailVerified,
  } = useAuth();
  const { t } = useI18n();

  const [tickets, setTickets] = useState<TicketRecord[]>([]);
  const [adjustments, setAdjustments] = useState<AdjustmentNoteRecord[]>([]);
  const [notices, setNotices] = useState<NoticeRecord[]>([]);
  const [tenantMoveInByFlat, setTenantMoveInByFlat] = useState<Record<string, number>>({});
  const [dataLoading, setDataLoading] = useState(true);
  const [queryError, setQueryError] = useState<string | null>(null);
  const [mutationError, setMutationError] = useState<string | null>(null);

  // Filters & search
  const [statusTab, setStatusTab] = useState<StatusTab>("all");
  const [searchQuery, setSearchQuery] = useState("");

  // Raise Ticket Modal
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [createTitle, setCreateTitle] = useState("");
  const [createDesc, setCreateDesc] = useState("");
  const [createCategory, setCreateCategory] = useState<
    "Plumbing" | "Electrical" | "Lift/Generator" | "Civil"
  >("Plumbing");
  const [createScope, setCreateScope] = useState<"flat" | "common">("flat");
  const [createFlatId, setCreateFlatId] = useState("");
  const [createIsInterFlat, setCreateIsInterFlat] = useState(false);
  const [createSlot, setCreateSlot] = useState<"9AM-12PM" | "12PM-5PM" | "5PM-9PM">("9AM-12PM");
  const [createError, setCreateError] = useState<string | null>(null);
  const [createSubmitting, setCreateSubmitting] = useState(false);

  // Estimate Modal
  const [estimateTarget, setEstimateTarget] = useState<TicketRecord | null>(null);
  const [estVendorName, setEstVendorName] = useState("");
  const [estVendorPhone, setEstVendorPhone] = useState("");
  const [estParts, setEstParts] = useState("0");
  const [estLabor, setEstLabor] = useState("0");
  const [estPetty, setEstPetty] = useState("0");
  const [estPaidFrom, setEstPaidFrom] = useState<"petty_cash" | "committee_fund">("petty_cash");
  const [estChargedTo, setEstChargedTo] = useState<"flat" | "common_fund">("flat");
  const [estEmergency, setEstEmergency] = useState(false);
  const [estEmergencyReason, setEstEmergencyReason] = useState("");
  const [estError, setEstError] = useState<string | null>(null);
  const [estSubmitting, setEstSubmitting] = useState(false);

  // Complete & Lock Modal
  const [completeTarget, setCompleteTarget] = useState<TicketRecord | null>(null);
  const [compVendorName, setCompVendorName] = useState("");
  const [compVendorPhone, setCompVendorPhone] = useState("");
  const [compParts, setCompParts] = useState("0");
  const [compLabor, setCompLabor] = useState("0");
  const [compPetty, setCompPetty] = useState("0");
  const [compPaidFrom, setCompPaidFrom] = useState<"petty_cash" | "committee_fund">("petty_cash");
  const [compChargedTo, setCompChargedTo] = useState<"flat" | "common_fund">("flat");
  const [compOtp, setCompOtp] = useState("");
  const [compError, setCompError] = useState<string | null>(null);
  const [compSubmitting, setCompSubmitting] = useState(false);

  // Notice Post Modal
  const [showNoticeModal, setShowNoticeModal] = useState(false);
  const [noticeTitle, setNoticeTitle] = useState("");
  const [noticeBody, setNoticeBody] = useState("");
  const [noticeError, setNoticeError] = useState<string | null>(null);
  const [noticeSubmitting, setNoticeSubmitting] = useState(false);

  const {
    normalizedRole: activeRole,
    isAdmin,
    isManager,
    isOwner,
    isTenant,
    isManagerOrAdmin,
  } = getRoleFlags(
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

  const isCommonTicket = (tk: TicketRecord) =>
    tk.scope?.toLowerCase() === "common" || tk.flatId?.toUpperCase() === "COMMON";

  const canApproveEstimate = (tk: TicketRecord) => {
    if (isAdmin) return true;
    if (!isOwner || isCommonTicket(tk)) return false;
    const tkFlat = (tk.flatId || "").trim().toUpperCase();
    return assignedFlats.length === 0 || assignedFlats.includes(tkFlat);
  };

  const canViewOtpForTicket = (tk: TicketRecord) => {
    if (tk.isLocked || !tk.completionOtp || isManager) return false;
    if (isCommonTicket(tk)) return isAdmin;
    const tkFlat = (tk.flatId || "").trim().toUpperCase();
    return (
      (isOwner || isTenant || isAdmin) &&
      assignedFlats.length > 0 &&
      assignedFlats.includes(tkFlat)
    );
  };

  // Live Firestore subscriptions (buildingId filter only, client-side sort via toMillis)
  useEffect(() => {
    if (!user || !isEmailVerified) return;
    if (!activeBuildingId) {
      setDataLoading(false);
      return;
    }

    setDataLoading(true);
    setQueryError(null);

    const ticketsQuery = query(
      collection(db, "tickets"),
      where("buildingId", "==", activeBuildingId)
    );
    const unsubscribeTickets = onSnapshot(
      ticketsQuery,
      (snapshot) => {
        const list: TicketRecord[] = [];
        snapshot.forEach((d) => {
          list.push(mapFirestoreTicket(d.id, d.data()));
        });
        list.sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt));
        setTickets(list);
        setDataLoading(false);
      },
      (err) => {
        console.error("Firestore tickets query error:", err);
        setQueryError((prev) =>
          prev ? `${prev} | Tickets: ${err.message}` : `Failed to load tickets: ${err.message}`
        );
        setDataLoading(false);
      }
    );

    const adjQuery = query(
      collection(db, "adjustment_notes"),
      where("buildingId", "==", activeBuildingId)
    );
    const unsubscribeAdj = onSnapshot(
      adjQuery,
      (snapshot) => {
        const adjList: AdjustmentNoteRecord[] = [];
        snapshot.forEach((d) => {
          const data = d.data();
          adjList.push({
            id: d.id,
            buildingId: data.buildingId,
            ticketId: data.ticketId,
            amount: Number(data.amount) || 0,
            type: data.type || "credit",
            reason: data.reason || "",
            authorizedBy: data.authorizedBy || "Treasurer",
            createdAt: toMillis(data.createdAt) || Date.now(),
          });
        });
        adjList.sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt));
        setAdjustments(adjList);
      },
      (err) => {
        console.error("Firestore adjustment_notes query error:", err);
        setQueryError((prev) =>
          prev
            ? `${prev} | Adjustments: ${err.message}`
            : `Failed to load adjustment notes: ${err.message}`
        );
      }
    );

    const noticesQuery = query(
      collection(db, "notices"),
      where("buildingId", "==", activeBuildingId)
    );
    const unsubscribeNotices = onSnapshot(
      noticesQuery,
      (snapshot) => {
        const noticeList: NoticeRecord[] = [];
        snapshot.forEach((d) => {
          const data = d.data();
          noticeList.push({
            id: d.id,
            buildingId: data.buildingId || activeBuildingId,
            title: data.title || "Building Notice",
            body: data.body || data.message || data.content || "",
            createdBy: data.createdBy || "",
            createdAt: toMillis(data.createdAt) || Date.now(),
          });
        });
        noticeList.sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt));
        setNotices(noticeList);
      },
      (err) => {
        console.error("Firestore notices query error:", err);
        setQueryError((prev) =>
          prev ? `${prev} | Notices: ${err.message}` : `Failed to load notices: ${err.message}`
        );
      }
    );

    return () => {
      unsubscribeTickets();
      unsubscribeAdj();
      unsubscribeNotices();
    };
  }, [user, isEmailVerified, activeBuildingId]);

  // Tenant move-in privacy listeners on flats/{buildingId}_{flatId} for all assigned flats
  useEffect(() => {
    if (!user || !isEmailVerified || !isTenant || !activeBuildingId || assignedFlats.length === 0) {
      setTenantMoveInByFlat({});
      return;
    }

    const fallbackMoveMs = toMillis(profile?.tenantMoveInDate);
    const unsubs = assignedFlats.map((flat) => {
      const flatDocId = `${activeBuildingId}_${flat}`;
      return onSnapshot(
        doc(db, "flats", flatDocId),
        (snap) => {
          const moveMs = snap.exists()
            ? toMillis(snap.data().tenantMoveInDate || profile?.tenantMoveInDate)
            : fallbackMoveMs;
          setTenantMoveInByFlat((prev) => ({ ...prev, [flat]: moveMs }));
        },
        (err) => {
          console.error("Firestore flat privacy listener error:", err);
          setTenantMoveInByFlat((prev) => ({ ...prev, [flat]: fallbackMoveMs }));
        }
      );
    });

    return () => {
      unsubs.forEach((unsub) => unsub());
    };
  }, [user, isEmailVerified, isTenant, activeBuildingId, assignedFlats, profile?.tenantMoveInDate]);

  // Visible tickets after role & tenant move-in privacy filtering
  const tenantMoveInMs = useMemo(() => {
    const vals = Object.values(tenantMoveInByFlat).filter((v) => v > 0);
    return vals.length > 0 ? Math.min(...vals) : 0;
  }, [tenantMoveInByFlat]);

  const visibleTickets = useMemo(
    () =>
      filterTicketsForTenantPrivacy(
        tickets,
        activeRole,
        assignedFlats,
        tenantMoveInByFlat,
        activeMembership?.isFoundingOwner
      ),
    [tickets, activeRole, assignedFlats, tenantMoveInByFlat, activeMembership?.isFoundingOwner]
  );

  // Live KPI metrics computed from loaded visible tickets
  const openTicketsCount = useMemo(
    () => visibleTickets.filter((tk) => tk.status === "open").length,
    [visibleTickets]
  );

  const pendingApprovals = useMemo(
    () =>
      visibleTickets.filter(
        (tk) =>
          tk.status === "awaiting_approval" ||
          tk.status === "pending_approval" ||
          (tk.estimatedCost > 2000 && tk.status === "open")
      ),
    [visibleTickets]
  );

  const lockedSpend = useMemo(
    () =>
      visibleTickets
        .filter((tk) => tk.isLocked)
        .reduce(
          (sum, tk) =>
            sum + (tk.totalCost || tk.partsCost + (tk.laborCost ?? tk.mozuriCost) + tk.pettyCashCost),
          0
        ),
    [visibleTickets]
  );

  const pettyCashDue = useMemo(
    () =>
      visibleTickets
        .filter((tk) => tk.paidFrom === "MANAGER_PETTY_CASH" && tk.status !== "rejected")
        .reduce(
          (sum, tk) =>
            sum + (tk.totalCost || tk.partsCost + (tk.laborCost ?? tk.mozuriCost) + tk.pettyCashCost),
          0
        ),
    [visibleTickets]
  );

  const commonSpend = useMemo(
    () =>
      visibleTickets
        .filter((tk) => tk.chargedTo === "COMMON_FUND")
        .reduce(
          (sum, tk) =>
            sum + (tk.totalCost || tk.partsCost + (tk.laborCost ?? tk.mozuriCost) + tk.pettyCashCost),
          0
        ),
    [visibleTickets]
  );

  const emergencyOverrides = useMemo(
    () => visibleTickets.filter((tk) => tk.isEmergencyOverride),
    [visibleTickets]
  );

  const kpis = {
    commonSpend,
    pendingApprovals: pendingApprovals.length,
    pettyCashDue,
  };

  // Filtered ticket list by status tab + search query
  const filteredTickets = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return visibleTickets.filter((tk) => {
      const matchesStatus =
        statusTab === "all" ||
        tk.status === statusTab ||
        (statusTab === "awaiting_approval" && tk.status === "pending_approval");

      if (!matchesStatus) return false;
      if (!q) return true;

      return (
        tk.title.toLowerCase().includes(q) ||
        tk.flatId.toLowerCase().includes(q) ||
        (tk.vendorName || "").toLowerCase().includes(q) ||
        (tk.vendorPhone || "").toLowerCase().includes(q) ||
        tk.category.toLowerCase().includes(q)
      );
    });
  }, [visibleTickets, statusTab, searchQuery]);

  const statusCounts = useMemo(() => {
    return {
      all: visibleTickets.length,
      open: visibleTickets.filter((tk) => tk.status === "open").length,
      awaiting_approval: visibleTickets.filter(
        (tk) => tk.status === "awaiting_approval" || tk.status === "pending_approval"
      ).length,
      in_progress: visibleTickets.filter((tk) => tk.status === "in_progress").length,
      awaiting_verification: visibleTickets.filter((tk) => tk.status === "awaiting_verification").length,
      completed: visibleTickets.filter((tk) => tk.status === "completed").length,
    };
  }, [visibleTickets]);

  // Handlers
  const openCreateTicketModal = () => {
    setCreateTitle("");
    setCreateDesc("");
    setCreateCategory("Plumbing");
    setCreateScope("flat");
    setCreateFlatId(assignedFlats[0] || activeMembership?.flatId || profile?.flatId || "");
    setCreateIsInterFlat(false);
    setCreateSlot("9AM-12PM");
    setCreateError(null);
    setShowCreateModal(true);
  };

  const handleCreateTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user?.uid || !activeBuildingId) {
      setCreateError("Missing authenticated user or activeBuildingId.");
      return;
    }

    const title = createTitle.trim();
    const description = createDesc.trim();
    const effectiveScope: "flat" | "common" = createScope;
    const candidateFlat = createFlatId.trim().toUpperCase();
    const resolvedFlatId =
      effectiveScope === "common"
        ? "COMMON"
        : isManagerOrAdmin
        ? candidateFlat
        : assignedFlats.includes(candidateFlat)
        ? candidateFlat
        : assignedFlats[0] || candidateFlat;

    if (!title || !description) {
      setCreateError("Title and Description are required.");
      return;
    }
    if (effectiveScope === "flat" && !resolvedFlatId) {
      setCreateError("Flat Unit ID is required for flat tickets.");
      return;
    }

    try {
      setCreateSubmitting(true);
      setCreateError(null);

      const ticketRef = doc(collection(db, "tickets"));
      const otp = String(Math.floor(1000 + Math.random() * 9000));

      await setDoc(ticketRef, {
        id: ticketRef.id,
        buildingId: activeBuildingId,
        flatId: resolvedFlatId,
        title,
        description,
        category: createCategory,
        scope: effectiveScope,
        isInterFlat: effectiveScope === "flat" ? createIsInterFlat : false,
        preferredSlot: createSlot,
        status: "open",
        vendorName: "",
        vendorPhone: "",
        partsCost: 0,
        laborCost: 0,
        pettyCashCost: 0,
        totalCost: 0,
        paidFrom: "petty_cash",
        chargedTo: effectiveScope === "common" ? "common_fund" : "flat",
        isEmergencyOverride: false,
        emergencyReason: "",
        isLocked: false,
        completionOtp: otp,
        createdBy: user.uid,
        createdAt: Date.now(),
      });

      setShowCreateModal(false);
    } catch (err: unknown) {
      console.error("Could not raise ticket:", err);
      setCreateError(err instanceof Error ? err.message : "Failed to submit ticket.");
    } finally {
      setCreateSubmitting(false);
    }
  };

  const openEstimateModal = (ticket: TicketRecord) => {
    if (ticket.isLocked) return;
    setEstimateTarget(ticket);
    setEstVendorName(ticket.vendorName || "");
    setEstVendorPhone(ticket.vendorPhone || "");
    setEstParts(String(ticket.partsCost || 0));
    setEstLabor(String(ticket.laborCost ?? ticket.mozuriCost ?? 0));
    setEstPetty(String(ticket.pettyCashCost || 0));
    setEstPaidFrom(
      ticket.paidFrom === "MANAGER_PETTY_CASH" ? "petty_cash" : "committee_fund"
    );
    setEstChargedTo(ticket.chargedTo === "COMMON_FUND" ? "common_fund" : "flat");
    setEstEmergency(Boolean(ticket.isEmergencyOverride));
    setEstEmergencyReason(ticket.emergencyReason || "");
    setEstError(null);
  };

  const handleSubmitEstimate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!estimateTarget || estimateTarget.isLocked) return;

    const partsCost = Math.max(0, Number(estParts) || 0);
    const laborCost = Math.max(0, Number(estLabor) || 0);
    const pettyCashCost = Math.max(0, Number(estPetty) || 0);

    if (pettyCashCost > 500) {
      setEstError(t("pettyCashLimitError"));
      return;
    }
    if (estEmergency && !estEmergencyReason.trim()) {
      setEstError(t("emergencyReasonRequiredError"));
      return;
    }

    const totalCost = partsCost + laborCost + pettyCashCost;
    const nextStatus = estEmergency
      ? "in_progress"
      : totalCost > 2000
      ? "awaiting_approval"
      : "in_progress";

    try {
      setEstSubmitting(true);
      setEstError(null);
      await updateDoc(doc(db, "tickets", estimateTarget.id), {
        vendorName: estVendorName.trim(),
        vendorPhone: estVendorPhone.trim(),
        partsCost,
        laborCost,
        mozuriCost: laborCost,
        pettyCashCost,
        totalCost,
        estimatedCost: totalCost,
        paidFrom: estPaidFrom,
        chargedTo: estChargedTo,
        isEmergencyOverride: estEmergency,
        emergencyReason: estEmergency ? estEmergencyReason.trim() : "",
        status: nextStatus,
        updatedAt: Date.now(),
      });
      setEstimateTarget(null);
    } catch (err: unknown) {
      console.error("Failed to submit estimate:", err);
      setEstError(err instanceof Error ? err.message : "Failed to save estimate.");
    } finally {
      setEstSubmitting(false);
    }
  };

  const handleApproveOrRejectEstimate = async (
    ticket: TicketRecord,
    nextStatus: "in_progress" | "open"
  ) => {
    if (ticket.isLocked || !canApproveEstimate(ticket)) return;
    try {
      setMutationError(null);
      await updateDoc(doc(db, "tickets", ticket.id), {
        status: nextStatus,
        updatedAt: Date.now(),
        reviewedBy: profile?.fullName || user?.displayName || "Committee Admin",
      });
    } catch (err: unknown) {
      console.error("Could not update estimate status:", err);
      setMutationError(
        err instanceof Error ? err.message : "Failed to update ticket status."
      );
    }
  };

  const handleAuditEmergency = async (ticket: TicketRecord) => {
    if (ticket.isLocked) return;
    try {
      setMutationError(null);
      await updateDoc(doc(db, "tickets", ticket.id), {
        emergencyAudited: true,
        auditedAt: Date.now(),
        auditedBy: profile?.fullName || user?.displayName || "Committee Admin",
      });
    } catch (err: unknown) {
      console.error("Could not audit emergency ticket:", err);
      setMutationError(
        err instanceof Error ? err.message : "Failed to record emergency audit."
      );
    }
  };

  const openCompleteModal = (ticket: TicketRecord) => {
    if (ticket.isLocked) return;
    setCompleteTarget(ticket);
    setCompVendorName(ticket.vendorName || "");
    setCompVendorPhone(ticket.vendorPhone || "");
    setCompParts(String(ticket.partsCost || 0));
    setCompLabor(String(ticket.laborCost ?? ticket.mozuriCost ?? 0));
    setCompPetty(String(ticket.pettyCashCost || 0));
    setCompPaidFrom(
      ticket.paidFrom === "MANAGER_PETTY_CASH" ? "petty_cash" : "committee_fund"
    );
    setCompChargedTo(ticket.chargedTo === "COMMON_FUND" ? "common_fund" : "flat");
    setCompOtp("");
    setCompError(null);
  };

  const handleCompleteAndLock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!completeTarget || completeTarget.isLocked) return;

    const partsCost = Math.max(0, Number(compParts) || 0);
    const laborCost = Math.max(0, Number(compLabor) || 0);
    const pettyCashCost = Math.max(0, Number(compPetty) || 0);

    if (pettyCashCost > 500) {
      setCompError(t("pettyCashLimitError"));
      return;
    }

    const expectedOtp = (completeTarget.completionOtp || "").trim();
    const enteredOtp = compOtp.trim();
    if (!enteredOtp || enteredOtp !== expectedOtp) {
      setCompError(t("otpMismatchError"));
      return;
    }

    const totalCost = partsCost + laborCost + pettyCashCost;

    try {
      setCompSubmitting(true);
      setCompError(null);
      await updateDoc(doc(db, "tickets", completeTarget.id), {
        vendorName: compVendorName.trim(),
        vendorPhone: compVendorPhone.trim(),
        partsCost,
        laborCost,
        mozuriCost: laborCost,
        pettyCashCost,
        totalCost,
        estimatedCost: totalCost,
        paidFrom: compPaidFrom,
        chargedTo: compChargedTo,
        status: "completed",
        isLocked: true,
        completedAt: Date.now(),
        updatedAt: Date.now(),
      });
      setCompleteTarget(null);
    } catch (err: unknown) {
      console.error("Failed to complete & lock ticket:", err);
      setCompError(err instanceof Error ? err.message : "Failed to complete ticket.");
    } finally {
      setCompSubmitting(false);
    }
  };

  const handleCreateNotice = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user?.uid || !activeBuildingId || !isManagerOrAdmin) return;
    const title = noticeTitle.trim();
    const body = noticeBody.trim();
    if (!title || !body) {
      setNoticeError("Title and message are required.");
      return;
    }
    try {
      setNoticeSubmitting(true);
      setNoticeError(null);
      const noticeRef = doc(collection(db, "notices"));
      await setDoc(noticeRef, {
        id: noticeRef.id,
        buildingId: activeBuildingId,
        title,
        body,
        createdBy: user.uid,
        createdAt: Date.now(),
      });
      setShowNoticeModal(false);
      setNoticeTitle("");
      setNoticeBody("");
    } catch (err: unknown) {
      console.error("Failed to post notice:", err);
      setNoticeError(err instanceof Error ? err.message : "Failed to post notice.");
    } finally {
      setNoticeSubmitting(false);
    }
  };

  const handleDeleteNotice = async (noticeId: string) => {
    if (!isAdmin) return;
    try {
      setMutationError(null);
      await deleteDoc(doc(db, "notices", noticeId));
    } catch (err: unknown) {
      console.error("Failed to delete notice:", err);
      setMutationError(err instanceof Error ? err.message : "Failed to delete notice.");
    }
  };

  const estTotalPreview =
    (Math.max(0, Number(estParts) || 0) +
      Math.max(0, Number(estLabor) || 0) +
      Math.max(0, Number(estPetty) || 0));
  const compTotalPreview =
    (Math.max(0, Number(compParts) || 0) +
      Math.max(0, Number(compLabor) || 0) +
      Math.max(0, Number(compPetty) || 0));

  const statusTabs: { key: StatusTab; label: string; count: number }[] = [
    { key: "all", label: t("statusAll"), count: statusCounts.all },
    { key: "open", label: t("statusOpen"), count: statusCounts.open },
    {
      key: "awaiting_approval",
      label: t("statusAwaitingApproval"),
      count: statusCounts.awaiting_approval,
    },
    { key: "in_progress", label: t("statusInProgress"), count: statusCounts.in_progress },
    {
      key: "awaiting_verification",
      label: t("statusAwaitingVerification"),
      count: statusCounts.awaiting_verification,
    },
    { key: "completed", label: t("statusCompleted"), count: statusCounts.completed },
  ];

  return (
    <main className="flex-1 max-w-7xl mx-auto px-4 sm:px-6 py-8 w-full space-y-6">
      {/* Top Header */}
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 pb-4 border-b border-slate-200">
        <div>
          <div className="flex items-center gap-2">
            <div className="p-2 rounded-xl bg-sky-700 text-white">
              {mode === "tickets" ? (
                <Wrench className="w-5 h-5" />
              ) : (
                <LayoutDashboard className="w-5 h-5" />
              )}
            </div>
            <h1 className="text-2xl font-black text-slate-900 tracking-tight">
              {mode === "tickets" ? t("navTickets") : t("navDashboard")}
            </h1>
          </div>
          <p className="text-xs text-slate-500 mt-1 font-medium">
            {t("tagline")} • {activeRole.toUpperCase()}
          </p>
          <div className="flex flex-wrap items-center gap-2 mt-2">
            {activeMembership?.buildingName && (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-slate-900 text-[11px] font-bold text-white">
                {activeMembership.buildingName}
              </span>
            )}
            {activeMembership?.apartmentCode && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-sky-50 border border-sky-200 text-[11px] font-bold text-sky-900 font-mono">
                {t("apartmentCode")}: {activeMembership.apartmentCode}
              </span>
            )}
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-100 border border-slate-200 text-[11px] font-semibold text-slate-700 font-mono">
              ID: {activeBuildingId || "UNSET"}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={openCreateTicketModal}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-sky-700 hover:bg-sky-800 text-white text-xs font-bold transition-all shadow-sm"
          >
            <Plus className="w-4 h-4" />
            <span>{t("newTicketBtn")}</span>
          </button>

          {!isTenant && (
            <>
              <button
                type="button"
                onClick={() => exportLedgerToExcel(visibleTickets, adjustments)}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold transition-all shadow-sm"
              >
                <FileSpreadsheet className="w-4 h-4" />
                <span>{t("exportExcel")}</span>
              </button>

              <button
                type="button"
                onClick={() => exportLedgerToPdf(visibleTickets, adjustments, kpis)}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-300 hover:bg-slate-100 text-slate-800 text-xs font-bold transition-all"
              >
                <FileDown className="w-4 h-4" />
                <span>{t("exportPdf")}</span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* Visible Firestore Query / Mutation Error Banner */}
      {(queryError || mutationError) && (
        <div className="p-4 rounded-2xl bg-red-50 border border-red-300 text-red-800 flex items-start gap-3 shadow-sm">
          <AlertCircle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
          <div className="text-xs space-y-1 break-all flex-1">
            <div className="font-bold text-red-900">Firestore Error</div>
            <p className="font-mono">{queryError || mutationError}</p>
          </div>
          {mutationError && (
            <button
              type="button"
              onClick={() => setMutationError(null)}
              className="p-1 text-red-600 hover:text-red-800"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      )}

      {/* Tenant Privacy Notice */}
      {isTenant && tenantMoveInMs > 0 && (
        <div className="p-3.5 rounded-xl bg-sky-50 border border-sky-200 text-sky-900 text-xs flex items-center gap-2.5">
          <Info className="w-4 h-4 text-sky-700 shrink-0" />
          <span className="font-medium">
            {t("tenantPrivacyBanner")} (Move-in:{" "}
            <strong className="font-mono">
              {new Date(tenantMoveInMs).toLocaleDateString()}
            </strong>
            )
          </span>
        </div>
      )}

      {/* 4 Live KPI Cards */}
      <div
        className={`grid grid-cols-1 ${
          isManagerOrAdmin
            ? "sm:grid-cols-2 lg:grid-cols-4"
            : isOwner
            ? "sm:grid-cols-3"
            : "sm:grid-cols-2"
        } gap-4`}
      >
        <div className="p-5 rounded-2xl bg-white border border-slate-200 shadow-sm">
          <div className="flex items-center justify-between text-slate-500 mb-2">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-600">
              {t("kpiOpenTickets")}
            </span>
            <div className="p-2 rounded-xl bg-sky-50 text-sky-700">
              <Wrench className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-black text-slate-900">
            {openTicketsCount} <span className="text-xs font-bold text-slate-400">Tickets</span>
          </div>
          <div className="text-[11px] text-slate-500 font-medium mt-1">
            {t("kpiOpenTicketsSub")}
          </div>
        </div>

        <div className="p-5 rounded-2xl bg-white border border-slate-200 shadow-sm">
          <div className="flex items-center justify-between text-slate-500 mb-2">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-600">
              {t("kpiPendingApprovals")}
            </span>
            <div className="p-2 rounded-xl bg-amber-50 text-amber-700">
              <Clock className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-black text-slate-900">
            {pendingApprovals.length}{" "}
            <span className="text-xs font-bold text-slate-400">Tickets</span>
          </div>
          <div className="text-[11px] text-slate-500 font-medium mt-1">
            {t("kpiPendingApprovalsSub")}
          </div>
        </div>

        {!isTenant && (
          <div className="p-5 rounded-2xl bg-white border border-slate-200 shadow-sm">
            <div className="flex items-center justify-between text-slate-500 mb-2">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-600">
                {t("kpiLockedSpend")}
              </span>
              <div className="p-2 rounded-xl bg-emerald-50 text-emerald-700">
                <Lock className="w-4 h-4" />
              </div>
            </div>
            <div className="text-2xl font-black text-slate-900">
              ৳ {lockedSpend.toLocaleString()}{" "}
              <span className="text-xs font-bold text-slate-400">BDT</span>
            </div>
            <div className="text-[11px] text-slate-500 font-medium mt-1">
              {t("kpiLockedSpendSub")}
            </div>
          </div>
        )}

        {isManagerOrAdmin && (
          <div className="p-5 rounded-2xl bg-white border border-slate-200 shadow-sm">
            <div className="flex items-center justify-between text-slate-500 mb-2">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-600">
                {t("kpiPettyCashDue")}
              </span>
              <div className="p-2 rounded-xl bg-indigo-50 text-indigo-700">
                <Wallet className="w-4 h-4" />
              </div>
            </div>
            <div className="text-2xl font-black text-slate-900">
              ৳ {pettyCashDue.toLocaleString()}{" "}
              <span className="text-xs font-bold text-slate-400">BDT</span>
            </div>
            <div className="text-[11px] text-slate-500 font-medium mt-1">
              {t("kpiPettyCashDueSub")}
            </div>
          </div>
        )}
      </div>

      {/* Approval & Emergency Audit Queue */}
      {mode === "dashboard" && (pendingApprovals.length > 0 || emergencyOverrides.length > 0) && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 mb-4">
            <div>
              <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <Clock className="w-4 h-4 text-amber-600" />
                <span>{t("queueTitle")}</span>
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">{t("queueSubtitle")}</p>
            </div>
            <span className="text-xs font-bold px-3 py-1 rounded-full bg-slate-100 text-slate-700">
              {pendingApprovals.length + emergencyOverrides.length} {t("inQueue")}
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 text-slate-600 font-bold border-b border-slate-200 uppercase tracking-wider text-[10px]">
                <tr>
                  <th className="py-3 px-4">{t("ticket")}</th>
                  <th className="py-3 px-4">{t("flat")}</th>
                  <th className="py-3 px-4">{t("category")}</th>
                  <th className="py-3 px-4">{t("estimatedCost")}</th>
                  <th className="py-3 px-4">{t("status")}</th>
                  <th className="py-3 px-4 text-right">{t("actions")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-800">
                {pendingApprovals.map((ticket) => (
                  <tr key={ticket.id} className="hover:bg-slate-50/60">
                    <td className="py-3 px-4 font-semibold">
                      <div className="text-slate-900">{ticket.title}</div>
                      <div className="text-[10px] text-slate-400 font-mono">
                        #{ticket.id.slice(0, 8)}
                      </div>
                    </td>
                    <td className="py-3 px-4 font-extrabold text-sky-900">{ticket.flatId}</td>
                    <td className="py-3 px-4 font-medium">{ticket.category}</td>
                    <td className="py-3 px-4 font-bold text-sky-800 font-mono">
                      ৳ {(ticket.estimatedCost || ticket.totalCost).toLocaleString()} BDT
                    </td>
                    <td className="py-3 px-4">
                      <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800">
                        {ticket.status}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right space-x-1.5 whitespace-nowrap">
                      {canApproveEstimate(ticket) && (
                        <>
                          <button
                            type="button"
                            disabled={ticket.isLocked}
                            onClick={() => handleApproveOrRejectEstimate(ticket, "in_progress")}
                            className="px-2.5 py-1 bg-emerald-700 hover:bg-emerald-800 disabled:opacity-40 text-white rounded-lg font-bold text-[11px] inline-flex items-center gap-1 shadow-sm transition-all"
                          >
                            <CheckCircle className="w-3 h-3" />
                            <span>{t("approve")}</span>
                          </button>
                          <button
                            type="button"
                            disabled={ticket.isLocked}
                            onClick={() => handleApproveOrRejectEstimate(ticket, "open")}
                            className="px-2.5 py-1 bg-red-600 hover:bg-red-700 disabled:opacity-40 text-white rounded-lg font-bold text-[11px] inline-flex items-center gap-1 shadow-sm transition-all"
                          >
                            <XCircle className="w-3 h-3" />
                            <span>{t("reject")}</span>
                          </button>
                        </>
                      )}
                    </td>
                  </tr>
                ))}

                {emergencyOverrides.map((ticket) => (
                  <tr key={`em-${ticket.id}`} className="bg-red-50/40 hover:bg-red-50/70">
                    <td className="py-3 px-4 font-semibold">
                      <div className="flex items-center gap-1.5 text-red-700 font-bold">
                        <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                        <span>{ticket.title}</span>
                      </div>
                      {ticket.emergencyReason && (
                        <div className="text-[11px] text-red-800/80 mt-0.5">
                          {ticket.emergencyReason}
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-4 font-extrabold text-slate-900">{ticket.flatId}</td>
                    <td className="py-3 px-4 font-medium">{ticket.category}</td>
                    <td className="py-3 px-4 font-bold text-slate-900 font-mono">
                      ৳ {ticket.totalCost.toLocaleString()} BDT
                    </td>
                    <td className="py-3 px-4">
                      <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-red-100 text-red-800">
                        Emergency Override
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      {isAdmin && (
                        <button
                          type="button"
                          disabled={ticket.isLocked}
                          onClick={() => handleAuditEmergency(ticket)}
                          className="px-2.5 py-1 bg-slate-800 hover:bg-slate-900 disabled:opacity-40 text-white rounded-lg font-bold text-[11px] inline-flex items-center gap-1 shadow-sm transition-all"
                        >
                          <ShieldCheck className="w-3 h-3" />
                          <span>{t("auditAcknowledge")}</span>
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Full Real-Time Tickets Table with Tabs, Search & Actions */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <ReceiptText className="w-4 h-4 text-sky-700" />
              <span>{t("maintenanceTickets")}</span>
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Real-time building tickets ({visibleTickets.length})
            </p>
          </div>

          <div className="relative w-full lg:w-72">
            <input
              type="text"
              placeholder={t("searchTicketsPlaceholder")}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-300 text-xs focus:ring-2 focus:ring-sky-600 focus:outline-none"
            />
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          </div>
        </div>

        {/* Status Filter Tabs */}
        <div className="flex flex-wrap items-center gap-1.5 border-b border-slate-200 pb-3">
          {statusTabs.map((tab) => {
            const active = statusTab === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setStatusTab(tab.key)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 ${
                  active
                    ? "bg-sky-700 text-white shadow-sm"
                    : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                }`}
              >
                <span>{tab.label}</span>
                <span
                  className={`px-1.5 py-0.5 rounded-md text-[10px] font-mono ${
                    active ? "bg-sky-800 text-sky-100" : "bg-white text-slate-600"
                  }`}
                >
                  {tab.count}
                </span>
              </button>
            );
          })}
        </div>

        {dataLoading ? (
          <div className="py-12 flex justify-center text-slate-400">
            <Loader2 className="w-6 h-6 animate-spin text-sky-700" />
          </div>
        ) : filteredTickets.length === 0 ? (
          <div className="py-10 text-center text-xs text-slate-400 border border-dashed border-slate-200 rounded-xl">
            {queryError
              ? "Unable to display tickets due to the Firestore error above."
              : t("noTickets")}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 text-slate-600 font-bold border-b border-slate-200 uppercase tracking-wider text-[10px]">
                <tr>
                  <th className="py-3 px-3">{t("date")}</th>
                  <th className="py-3 px-3">{t("ticket")}</th>
                  <th className="py-3 px-3">{t("flat")}</th>
                  <th className="py-3 px-3">Vendor</th>
                  <th className="py-3 px-3">{t("status")}</th>
                  <th className="py-3 px-3 text-right">{t("totalCost")}</th>
                  <th className="py-3 px-3 text-right">{t("actions")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-800">
                {filteredTickets.map((ticket) => {
                  const total =
                    ticket.totalCost ||
                    ticket.partsCost + (ticket.laborCost ?? ticket.mozuriCost) + ticket.pettyCashCost;
                  const canViewOtp = canViewOtpForTicket(ticket);
                  const isAwaitingApproval =
                    ticket.status === "awaiting_approval" || ticket.status === "pending_approval";

                  return (
                    <tr key={ticket.id} className="hover:bg-slate-50/60 align-top">
                      <td className="py-3 px-3 text-slate-500 font-mono text-[11px] whitespace-nowrap">
                        {new Date(toMillis(ticket.createdAt)).toLocaleDateString()}
                      </td>

                      <td className="py-3 px-3 max-w-xs">
                        <div className="font-bold text-slate-900 flex items-center gap-1.5 flex-wrap">
                          <span>{ticket.title}</span>
                          {ticket.isEmergencyOverride && (
                            <span className="px-1.5 py-0.5 rounded bg-red-100 text-red-800 text-[10px] font-bold">
                              EMERGENCY
                            </span>
                          )}
                          {ticket.isInterFlat && (
                            <span className="px-1.5 py-0.5 rounded bg-purple-100 text-purple-800 text-[10px] font-bold">
                              INTER-FLAT
                            </span>
                          )}
                        </div>
                        {ticket.description && (
                          <p className="text-[11px] text-slate-500 mt-0.5 line-clamp-2">
                            {ticket.description}
                          </p>
                        )}
                        <div className="flex flex-wrap items-center gap-2 mt-1 text-[10px] text-slate-500 font-mono">
                          <span>{ticket.category}</span>
                          <span>•</span>
                          <span>{(ticket.scope || "flat").toUpperCase()}</span>
                          {ticket.preferredSlot && (
                            <>
                              <span>•</span>
                              <span>{ticket.preferredSlot}</span>
                            </>
                          )}
                          {canViewOtp && (
                            <span className="px-1.5 py-0.5 rounded bg-sky-100 text-sky-900 font-bold">
                              {t("completionOtpHint")}: {ticket.completionOtp}
                            </span>
                          )}
                        </div>
                      </td>

                      <td className="py-3 px-3 font-extrabold text-sky-900 whitespace-nowrap">
                        {ticket.flatId}
                      </td>

                      <td className="py-3 px-3 text-[11px] text-slate-600">
                        {ticket.vendorName ? (
                          <div>
                            <div className="font-semibold text-slate-800">{ticket.vendorName}</div>
                            {ticket.vendorPhone && (
                              <div className="font-mono text-[10px] text-slate-500">
                                {ticket.vendorPhone}
                              </div>
                            )}
                          </div>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>

                      <td className="py-3 px-3 whitespace-nowrap">
                        <div className="flex flex-col gap-1 items-start">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                              ticket.status === "completed"
                                ? "bg-emerald-100 text-emerald-800"
                                : isAwaitingApproval
                                ? "bg-amber-100 text-amber-800"
                                : ticket.status === "in_progress"
                                ? "bg-sky-100 text-sky-800"
                                : ticket.status === "awaiting_verification"
                                ? "bg-indigo-100 text-indigo-800"
                                : "bg-slate-100 text-slate-700"
                            }`}
                          >
                            {ticket.status}
                          </span>
                          {ticket.isLocked && (
                            <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700">
                              <Lock className="w-3 h-3" />
                              <span>{t("locked")}</span>
                            </span>
                          )}
                        </div>
                      </td>

                      <td className="py-3 px-3 text-right whitespace-nowrap">
                        <div className="font-black font-mono text-slate-900">
                          ৳ {total.toLocaleString()}
                        </div>
                        <div className="text-[10px] text-slate-500">
                          {ticket.paidFrom === "MANAGER_PETTY_CASH" ? "Petty Cash" : "Committee"} →{" "}
                          {ticket.chargedTo === "COMMON_FUND" ? "Common" : "Flat"}
                        </div>
                      </td>

                      <td className="py-3 px-3 text-right whitespace-nowrap">
                        <div className="inline-flex flex-wrap justify-end gap-1.5">
                          {isManagerOrAdmin && (
                            <button
                              type="button"
                              disabled={ticket.isLocked}
                              onClick={() => openEstimateModal(ticket)}
                              className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 disabled:opacity-40 disabled:cursor-not-allowed text-slate-800 font-bold text-[11px] inline-flex items-center gap-1"
                            >
                              <Calculator className="w-3 h-3" />
                              <span>{t("submitEstimateBtn")}</span>
                            </button>
                          )}

                          {canApproveEstimate(ticket) && isAwaitingApproval && (
                            <>
                              <button
                                type="button"
                                disabled={ticket.isLocked}
                                onClick={() => handleApproveOrRejectEstimate(ticket, "in_progress")}
                                className="px-2.5 py-1 rounded-lg bg-emerald-700 hover:bg-emerald-800 disabled:opacity-40 disabled:cursor-not-allowed text-white font-bold text-[11px] inline-flex items-center gap-1"
                              >
                                <CheckCircle className="w-3 h-3" />
                                <span>{t("approve")}</span>
                              </button>
                              <button
                                type="button"
                                disabled={ticket.isLocked}
                                onClick={() => handleApproveOrRejectEstimate(ticket, "open")}
                                className="px-2.5 py-1 rounded-lg bg-red-600 hover:bg-red-700 disabled:opacity-40 disabled:cursor-not-allowed text-white font-bold text-[11px] inline-flex items-center gap-1"
                              >
                                <XCircle className="w-3 h-3" />
                                <span>{t("reject")}</span>
                              </button>
                            </>
                          )}

                          {isManagerOrAdmin && (
                            <button
                              type="button"
                              disabled={ticket.isLocked}
                              onClick={() => openCompleteModal(ticket)}
                              className="px-2.5 py-1 rounded-lg bg-sky-700 hover:bg-sky-800 disabled:opacity-40 disabled:cursor-not-allowed text-white font-bold text-[11px] inline-flex items-center gap-1"
                            >
                              <KeyRound className="w-3 h-3" />
                              <span>{t("completeAndLockBtn")}</span>
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Building Notices & Quick Links (on Dashboard view) */}
      {mode === "dashboard" && (
        <div className={`grid grid-cols-1 ${!isTenant ? "lg:grid-cols-3" : ""} gap-6`}>
          <div className={`${!isTenant ? "lg:col-span-2" : ""} bg-white rounded-2xl border border-slate-200 shadow-sm p-6`}>
            <div className="flex items-center justify-between gap-2 mb-4">
              <div>
                <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                  <Megaphone className="w-4 h-4 text-sky-700" />
                  <span>Building Notices</span>
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Latest notices ({notices.length})
                </p>
              </div>
              {isManagerOrAdmin && (
                <button
                  type="button"
                  onClick={() => {
                    setNoticeTitle("");
                    setNoticeBody("");
                    setNoticeError(null);
                    setShowNoticeModal(true);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-sky-700 hover:bg-sky-800 text-white text-xs font-bold transition-all"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Post Notice</span>
                </button>
              )}
            </div>

            {dataLoading ? (
              <div className="py-10 flex justify-center text-slate-400">
                <Loader2 className="w-6 h-6 animate-spin text-sky-700" />
              </div>
            ) : notices.length === 0 ? (
              <div className="py-8 text-center text-xs text-slate-400 border border-dashed border-slate-200 rounded-xl">
                {queryError
                  ? "Unable to load notices due to a query error."
                  : "No notices posted for this building yet."}
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {notices.slice(0, 6).map((notice) => (
                  <div
                    key={notice.id}
                    className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80 space-y-1"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="text-xs font-bold text-slate-900">{notice.title}</h3>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <span className="text-[10px] text-slate-400 font-mono whitespace-nowrap">
                          {new Date(toMillis(notice.createdAt)).toLocaleDateString()}
                        </span>
                        {isAdmin && (
                          <button
                            type="button"
                            onClick={() => handleDeleteNotice(notice.id)}
                            title="Delete Notice"
                            className="p-1 rounded hover:bg-red-100 text-slate-400 hover:text-red-600 transition-all"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                    </div>
                    <p className="text-[11px] text-slate-600 leading-relaxed">{notice.body}</p>
                  </div>
                ))}
              </div>
            )}
          </div>

          {!isTenant && (
            <div className="space-y-4">
              <Link
                href="/flats"
                className="p-5 rounded-2xl bg-white border border-slate-200 hover:border-sky-300 hover:shadow-md transition-all flex items-center justify-between group"
              >
                <div className="flex items-center gap-3">
                  <div className="p-3 rounded-xl bg-sky-50 text-sky-800 group-hover:bg-sky-100 transition-all">
                    <Building className="w-6 h-6" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-slate-900">{t("flatsTitle")}</h3>
                    <p className="text-xs text-slate-500 mt-0.5">{t("flatsSubtitle")}</p>
                  </div>
                </div>
                <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-sky-700 transition-all" />
              </Link>

              <Link
                href="/ledger"
                className="p-5 rounded-2xl bg-white border border-slate-200 hover:border-sky-300 hover:shadow-md transition-all flex items-center justify-between group"
              >
                <div className="flex items-center gap-3">
                  <div className="p-3 rounded-xl bg-indigo-50 text-indigo-800 group-hover:bg-indigo-100 transition-all">
                    <ReceiptText className="w-6 h-6" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-slate-900">{t("ledgerTitle")}</h3>
                    <p className="text-xs text-slate-500 mt-0.5">{t("ledgerSubtitle")}</p>
                  </div>
                </div>
                <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-indigo-700 transition-all" />
              </Link>
            </div>
          )}
        </div>
      )}

      {/* Modal 1: Raise Ticket Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-lg bg-white rounded-2xl shadow-2xl p-6 border border-slate-200 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-1">
              <h3 className="text-lg font-bold text-slate-900">{t("raiseTicketTitle")}</h3>
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                className="p-1 text-slate-400 hover:text-slate-700"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-slate-500 mb-4">{t("raiseTicketSubtitle")}</p>

            {createError && (
              <div className="mb-3 p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-semibold">
                {createError}
              </div>
            )}

            <form onSubmit={handleCreateTicket} className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  {t("ticketScopeLabel")}
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setCreateScope("flat");
                      if (createFlatId === "COMMON" || !createFlatId) {
                        setCreateFlatId(assignedFlats[0] || activeMembership?.flatId || "");
                      }
                    }}
                    className={`py-2 rounded-xl text-xs font-bold border ${
                      createScope === "flat"
                        ? "border-sky-600 bg-sky-50 text-sky-900"
                        : "border-slate-200 text-slate-600"
                    }`}
                  >
                    {t("scopeFlatOption")}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setCreateScope("common");
                      setCreateIsInterFlat(false);
                      setCreateFlatId("COMMON");
                    }}
                    className={`py-2 rounded-xl text-xs font-bold border ${
                      createScope === "common"
                        ? "border-sky-600 bg-sky-50 text-sky-900"
                        : "border-slate-200 text-slate-600"
                    }`}
                  >
                    {t("scopeCommonOption")}
                  </button>
                </div>
              </div>

              {createScope === "flat" && (
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    {!isManagerOrAdmin && assignedFlats.length > 1
                      ? `Select Flat (${t("flatUnit")}) *`
                      : `${t("flatUnit")} *`}
                  </label>
                  {!isManagerOrAdmin && assignedFlats.length > 1 ? (
                    <div className="flex flex-wrap gap-2">
                      {assignedFlats.map((flatOption) => {
                        const selected =
                          createFlatId.trim().toUpperCase() === flatOption;
                        return (
                          <button
                            key={flatOption}
                            type="button"
                            onClick={() => setCreateFlatId(flatOption)}
                            className={`px-3.5 py-2 rounded-xl text-xs font-extrabold border transition-all ${
                              selected
                                ? "border-sky-600 bg-sky-50 text-sky-900 ring-1 ring-sky-600"
                                : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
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
                      value={createFlatId}
                      onChange={(e) => setCreateFlatId(e.target.value)}
                      className="w-full px-3 py-2 border border-slate-300 rounded-xl text-xs uppercase font-bold disabled:bg-slate-100 focus:ring-2 focus:ring-sky-600 focus:outline-none"
                    />
                  )}
                </div>
              )}

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    {t("category")}
                  </label>
                  <select
                    value={createCategory}
                    onChange={(e) =>
                      setCreateCategory(
                        e.target.value as "Plumbing" | "Electrical" | "Lift/Generator" | "Civil"
                      )
                    }
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-xs font-semibold focus:ring-2 focus:ring-sky-600 focus:outline-none"
                  >
                    <option value="Plumbing">Plumbing</option>
                    <option value="Electrical">Electrical</option>
                    <option value="Lift/Generator">Lift/Generator</option>
                    <option value="Civil">Civil</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    {t("preferredSlotLabel")}
                  </label>
                  <select
                    value={createSlot}
                    onChange={(e) =>
                      setCreateSlot(
                        e.target.value as "9AM-12PM" | "12PM-5PM" | "5PM-9PM"
                      )
                    }
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-xs font-semibold focus:ring-2 focus:ring-sky-600 focus:outline-none"
                  >
                    <option value="9AM-12PM">9AM-12PM</option>
                    <option value="12PM-5PM">12PM-5PM</option>
                    <option value="5PM-9PM">5PM-9PM</option>
                  </select>
                </div>
              </div>

              {createScope === "flat" && (
                <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 pt-1">
                  <input
                    type="checkbox"
                    checked={createIsInterFlat}
                    onChange={(e) => setCreateIsInterFlat(e.target.checked)}
                    className="rounded border-slate-300 text-sky-700 focus:ring-sky-600"
                  />
                  <span>{t("interFlatCheckbox")}</span>
                </label>
              )}

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  {t("ticketTitleLabel")} *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Bathroom tap leakage"
                  value={createTitle}
                  onChange={(e) => setCreateTitle(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl text-xs focus:ring-2 focus:ring-sky-600 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  {t("ticketDescLabel")} *
                </label>
                <textarea
                  required
                  rows={3}
                  placeholder="Describe the maintenance issue cleanly..."
                  value={createDesc}
                  onChange={(e) => setCreateDesc(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl text-xs focus:ring-2 focus:ring-sky-600 focus:outline-none"
                />
              </div>

              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="flex-1 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-xl"
                >
                  {t("cancel")}
                </button>
                <button
                  type="submit"
                  disabled={createSubmitting}
                  className="flex-1 py-2 bg-sky-700 hover:bg-sky-800 text-white text-xs font-bold rounded-xl disabled:opacity-50 flex items-center justify-center gap-1"
                >
                  {createSubmitting ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    t("submitTicketBtn")
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal 2: Submit Estimate Modal */}
      {estimateTarget && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-lg bg-white rounded-2xl shadow-2xl p-6 border border-slate-200 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-1">
              <h3 className="text-lg font-bold text-slate-900">{t("estimateModalTitle")}</h3>
              <button
                type="button"
                onClick={() => setEstimateTarget(null)}
                className="p-1 text-slate-400 hover:text-slate-700"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-slate-500 mb-3">{t("estimateModalSubtitle")}</p>
            <div className="mb-3 p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-800">
              {estimateTarget.flatId}: {estimateTarget.title}
            </div>

            {estError && (
              <div className="mb-3 p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-semibold">
                {estError}
              </div>
            )}

            <form onSubmit={handleSubmitEstimate} className="space-y-3">
              <TicketCostFields
                vendorName={estVendorName}
                onVendorNameChange={setEstVendorName}
                vendorPhone={estVendorPhone}
                onVendorPhoneChange={setEstVendorPhone}
                parts={estParts}
                onPartsChange={setEstParts}
                labor={estLabor}
                onLaborChange={setEstLabor}
                petty={estPetty}
                onPettyChange={setEstPetty}
                paidFrom={estPaidFrom}
                onPaidFromChange={setEstPaidFrom}
                chargedTo={estChargedTo}
                onChargedToChange={setEstChargedTo}
                totalPreview={estTotalPreview}
                totalAccentClass="text-sky-800"
                t={t}
              />

              <label className="flex items-center gap-2 text-xs font-bold text-red-700 pt-1">
                <input
                  type="checkbox"
                  checked={estEmergency}
                  onChange={(e) => setEstEmergency(e.target.checked)}
                  className="rounded border-red-300 text-red-600 focus:ring-red-500"
                />
                <span>{t("emergencyOverrideLabel")}</span>
              </label>

              {estEmergency && (
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    {t("emergencyReasonLabel")} *
                  </label>
                  <textarea
                    required
                    rows={2}
                    placeholder="Explain urgent safety or utility outage reason..."
                    value={estEmergencyReason}
                    onChange={(e) => setEstEmergencyReason(e.target.value)}
                    className="w-full px-3 py-2 border border-red-300 rounded-xl text-xs focus:ring-2 focus:ring-red-500 focus:outline-none"
                  />
                </div>
              )}

              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEstimateTarget(null)}
                  className="flex-1 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-xl"
                >
                  {t("cancel")}
                </button>
                <button
                  type="submit"
                  disabled={estSubmitting}
                  className="flex-1 py-2 bg-sky-700 hover:bg-sky-800 text-white text-xs font-bold rounded-xl disabled:opacity-50 flex items-center justify-center gap-1"
                >
                  {estSubmitting ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    t("saveEstimateBtn")
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal 3: Complete & Lock with OTP Modal */}
      {completeTarget && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-lg bg-white rounded-2xl shadow-2xl p-6 border border-slate-200 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-1">
              <h3 className="text-lg font-bold text-slate-900">{t("completeModalTitle")}</h3>
              <button
                type="button"
                onClick={() => setCompleteTarget(null)}
                className="p-1 text-slate-400 hover:text-slate-700"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-slate-500 mb-3">{t("completeModalSubtitle")}</p>
            <div className="mb-3 p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-800">
              {completeTarget.flatId}: {completeTarget.title}
            </div>

            {compError && (
              <div className="mb-3 p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-semibold">
                {compError}
              </div>
            )}

            <form onSubmit={handleCompleteAndLock} className="space-y-3">
              <TicketCostFields
                vendorName={compVendorName}
                onVendorNameChange={setCompVendorName}
                vendorPhone={compVendorPhone}
                onVendorPhoneChange={setCompVendorPhone}
                parts={compParts}
                onPartsChange={setCompParts}
                labor={compLabor}
                onLaborChange={setCompLabor}
                petty={compPetty}
                onPettyChange={setCompPetty}
                paidFrom={compPaidFrom}
                onPaidFromChange={setCompPaidFrom}
                chargedTo={compChargedTo}
                onChargedToChange={setCompChargedTo}
                totalPreview={compTotalPreview}
                totalAccentClass="text-emerald-700"
                t={t}
              />

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  {t("residentOtpLabel")} *
                </label>
                <input
                  type="text"
                  required
                  maxLength={4}
                  inputMode="numeric"
                  placeholder="e.g. 7314"
                  value={compOtp}
                  onChange={(e) => setCompOtp(e.target.value)}
                  className="w-full px-3 py-2.5 border border-sky-300 rounded-xl text-sm font-mono font-black tracking-widest text-center focus:ring-2 focus:ring-sky-600 focus:outline-none"
                />
              </div>

              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setCompleteTarget(null)}
                  className="flex-1 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-xl"
                >
                  {t("cancel")}
                </button>
                <button
                  type="submit"
                  disabled={compSubmitting}
                  className="flex-1 py-2 bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold rounded-xl disabled:opacity-50 flex items-center justify-center gap-1"
                >
                  {compSubmitting ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    t("verifyAndLockBtn")
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {/* Modal 4: Post Notice Modal (Admin / Manager only) */}
      {showNoticeModal && isManagerOrAdmin && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white rounded-2xl shadow-2xl p-6 border border-slate-200">
            <div className="flex items-center justify-between mb-1">
              <h3 className="text-lg font-bold text-slate-900">Post Building Notice</h3>
              <button
                type="button"
                onClick={() => setShowNoticeModal(false)}
                className="p-1 text-slate-400 hover:text-slate-700"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-slate-500 mb-4">
              Visible immediately to all approved residents and managers.
            </p>

            {noticeError && (
              <div className="mb-3 p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-semibold">
                {noticeError}
              </div>
            )}

            <form onSubmit={handleCreateNotice} className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Notice Title *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Lift Maintenance Schedule"
                  value={noticeTitle}
                  onChange={(e) => setNoticeTitle(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl text-xs focus:ring-2 focus:ring-sky-600 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Message *
                </label>
                <textarea
                  required
                  rows={4}
                  placeholder="Write announcement details..."
                  value={noticeBody}
                  onChange={(e) => setNoticeBody(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl text-xs focus:ring-2 focus:ring-sky-600 focus:outline-none"
                />
              </div>

              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowNoticeModal(false)}
                  className="flex-1 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-xl"
                >
                  {t("cancel")}
                </button>
                <button
                  type="submit"
                  disabled={noticeSubmitting}
                  className="flex-1 py-2 bg-sky-700 hover:bg-sky-800 text-white text-xs font-bold rounded-xl disabled:opacity-50 flex items-center justify-center gap-1"
                >
                  {noticeSubmitting ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    "Publish Notice"
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </main>
  );
}
