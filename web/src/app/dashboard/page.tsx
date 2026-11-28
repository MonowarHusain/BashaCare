"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { collection, onSnapshot, doc, updateDoc, query, orderBy } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useAuth } from "@/context/AuthContext";
import { useI18n } from "@/context/I18nContext";
import Navbar from "@/components/Navbar";
import {
  exportLedgerToExcel,
  exportLedgerToPdf,
  TicketRecord,
  AdjustmentNoteRecord,
} from "@/lib/exportUtils";
import {
  LayoutDashboard,
  Receipt,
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
} from "lucide-react";

export default function DashboardPage() {
  const router = useRouter();
  const { user, profile, activeMembership, loading: authLoading, isEmailVerified } = useAuth();
  const { t } = useI18n();

  const [tickets, setTickets] = useState<TicketRecord[]>([]);
  const [adjustments, setAdjustments] = useState<AdjustmentNoteRecord[]>([]);
  const [dataLoading, setDataLoading] = useState(true);

  // Authentication & Verification Gate
  useEffect(() => {
    if (!authLoading) {
      if (!user) {
        router.push("/login");
      } else if (!isEmailVerified) {
        router.push("/verify-email");
      } else if (!activeMembership || activeMembership.status !== "approved") {
        router.push("/onboarding");
      }
    }
  }, [user, authLoading, isEmailVerified, activeMembership, router]);

  // Real-time Firestore listeners for tickets and adjustments
  useEffect(() => {
    if (!user || !isEmailVerified) return;

    setDataLoading(true);

    // 1. Real-time tickets listener
    const ticketsQuery = query(collection(db, "tickets"), orderBy("createdAt", "desc"));
    const unsubscribeTickets = onSnapshot(
      ticketsQuery,
      (snapshot) => {
        const ticketList: TicketRecord[] = [];
        snapshot.forEach((d) => {
          const data = d.data();
          if (activeMembership?.buildingId && data.buildingId && data.buildingId !== activeMembership.buildingId) {
            return;
          }
          ticketList.push({
            id: d.id,
            buildingId: data.buildingId,
            title: data.title || "Untitled Ticket",
            flatId: data.flatId || "COMMON",
            category: data.category || "FLAT",
            scope: data.scope || data.category || "FLAT",
            isInterFlat: Boolean(data.isInterFlat || data.category === "INTER_FLAT_LEAK"),
            preferredSlot: data.preferredSlot,
            status: data.status || "open",
            isEmergencyOverride: Boolean(data.isEmergencyOverride),
            partsCost: Number(data.partsCost) || 0,
            laborCost: Number(data.laborCost ?? data.mozuriCost) || 0,
            mozuriCost: Number(data.mozuriCost ?? data.laborCost) || 0,
            pettyCashCost: Number(data.pettyCashCost) || 0,
            totalCost: Number(data.totalCost) || 0,
            estimatedCost: Number(data.estimatedCost) || 0,
            paidFrom: data.paidFrom || "MANAGER_PETTY_CASH",
            chargedTo: data.chargedTo || "FLAT",
            isLocked: Boolean(data.isLocked),
            completionOtp: data.completionOtp,
            description: data.description || "",
            vendorName: data.vendorName || "",
            vendorPhone: data.vendorPhone || "",
            createdBy: data.createdBy,
            createdAt: data.createdAt || Date.now(),
            completedAt: data.completedAt,
          });
        });
        setTickets(ticketList);
        setDataLoading(false);
      },
      (err) => {
        console.warn("Tickets snapshot notice:", err);
        setDataLoading(false);
      }
    );

    // 2. Real-time adjustments listener
    const adjQuery = query(collection(db, "adjustment_notes"), orderBy("createdAt", "desc"));
    const unsubscribeAdj = onSnapshot(
      adjQuery,
      (snapshot) => {
        const adjList: AdjustmentNoteRecord[] = [];
        snapshot.forEach((d) => {
          const data = d.data();
          if (activeMembership?.buildingId && data.buildingId && data.buildingId !== activeMembership.buildingId) {
            return;
          }
          adjList.push({
            id: d.id,
            ticketId: data.ticketId,
            amount: Number(data.amount) || 0,
            type: data.type || "credit",
            reason: data.reason || "",
            authorizedBy: data.authorizedBy || "Treasurer",
            createdAt: data.createdAt || Date.now(),
          });
        });
        setAdjustments(adjList);
      },
      (err) => {
        console.warn("Adjustments snapshot notice:", err);
      }
    );

    return () => {
      unsubscribeTickets();
      unsubscribeAdj();
    };
  }, [user, isEmailVerified, activeMembership]);

  // Handle Approve / Reject / Audit
  const handleUpdateTicketStatus = async (ticketId: string, newStatus: string) => {
    try {
      await updateDoc(doc(db, "tickets", ticketId), {
        status: newStatus,
        updatedAt: Date.now(),
        reviewedBy: profile?.fullName || user?.displayName || "Committee Admin",
      });
    } catch (e) {
      console.error("Could not update ticket status:", e);
    }
  };

  const handleAuditEmergency = async (ticketId: string) => {
    try {
      await updateDoc(doc(db, "tickets", ticketId), {
        emergencyAudited: true,
        auditedAt: Date.now(),
        auditedBy: profile?.fullName || user?.displayName || "Committee Admin",
      });
    } catch (e) {
      console.error("Could not audit emergency ticket:", e);
    }
  };

  // KPI Calculations
  const commonSpend = tickets
    .filter((t) => t.chargedTo === "COMMON_FUND")
    .reduce((sum, t) => sum + (t.totalCost || t.partsCost + t.mozuriCost + t.pettyCashCost), 0);

  const pendingApprovals = tickets.filter(
    (t) =>
      t.status === "awaiting_approval" ||
      t.status === "pending_approval" ||
      (t.estimatedCost > 2000 && t.status === "open")
  );

  const pettyCashDue = tickets
    .filter((t) => t.paidFrom === "MANAGER_PETTY_CASH" && t.status !== "rejected")
    .reduce((sum, t) => sum + (t.totalCost || t.partsCost + t.mozuriCost + t.pettyCashCost), 0);

  const emergencyOverrides = tickets.filter((t) => t.isEmergencyOverride);

  const kpis = {
    commonSpend,
    pendingApprovals: pendingApprovals.length,
    pettyCashDue,
  };

  if (authLoading || (!user && !authLoading)) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-sky-700" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col text-slate-900">
      <Navbar />

      <main className="flex-1 max-w-7xl mx-auto px-4 sm:px-6 py-8 w-full space-y-8">
        {/* Top Header */}
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 pb-4 border-b border-slate-200">
          <div>
            <div className="flex items-center gap-2">
              <div className="p-2 rounded-xl bg-sky-700 text-white">
                <LayoutDashboard className="w-5 h-5" />
              </div>
              <h1 className="text-2xl font-black text-slate-900 tracking-tight">
                {t("navDashboard")}
              </h1>
            </div>
            <p className="text-xs text-slate-500 mt-1 font-medium">
              {t("tagline")} • {profile?.role ? profile.role.toUpperCase() : "COMMITTEE"}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => exportLedgerToExcel(tickets, adjustments)}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold transition-all shadow-sm"
            >
              <FileSpreadsheet className="w-4 h-4" />
              <span>{t("exportExcel")}</span>
            </button>
            <button
              onClick={() => exportLedgerToPdf(tickets, adjustments, kpis)}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-sky-700 hover:bg-sky-800 text-white text-xs font-bold transition-all shadow-sm"
            >
              <FileDown className="w-4 h-4" />
              <span>{t("exportPdf")}</span>
            </button>
            <Link
              href="/flats"
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-300 hover:bg-slate-100 text-slate-800 text-xs font-bold transition-all"
            >
              <Building className="w-4 h-4" />
              <span>{t("navFlats")}</span>
            </Link>
            <Link
              href="/ledger"
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-300 hover:bg-slate-100 text-slate-800 text-xs font-bold transition-all"
            >
              <ReceiptText className="w-4 h-4" />
              <span>{t("navLedger")}</span>
            </Link>
          </div>
        </div>

        {/* 3 Executive KPI Summary Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
          {/* Card 1: Common Fund Spend */}
          <div className="p-6 rounded-2xl bg-white border border-slate-200 shadow-sm">
            <div className="flex items-center justify-between text-slate-500 mb-2">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-600">
                {t("kpiCommonFundSpend")}
              </span>
              <div className="p-2 rounded-xl bg-indigo-50 text-indigo-700">
                <Receipt className="w-5 h-5" />
              </div>
            </div>
            <div className="text-2xl sm:text-3xl font-black text-slate-900">
              ৳ {commonSpend.toLocaleString()} <span className="text-xs font-bold text-slate-400">BDT</span>
            </div>
            <div className="text-[11px] text-slate-500 font-medium mt-1.5">
              {t("kpiCommonFundSpendSub")}
            </div>
          </div>

          {/* Card 2: Pending Approvals (> 2,000 BDT) */}
          <div className="p-6 rounded-2xl bg-white border border-slate-200 shadow-sm">
            <div className="flex items-center justify-between text-slate-500 mb-2">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-600">
                {t("kpiPendingApprovals")}
              </span>
              <div className="p-2 rounded-xl bg-amber-50 text-amber-700">
                <Clock className="w-5 h-5" />
              </div>
            </div>
            <div className="text-2xl sm:text-3xl font-black text-slate-900">
              {pendingApprovals.length} <span className="text-xs font-bold text-slate-400">Tickets</span>
            </div>
            <div className="text-[11px] text-slate-500 font-medium mt-1.5">
              {t("kpiPendingApprovalsSub")}
            </div>
          </div>

          {/* Card 3: Manager Petty Cash Due */}
          <div className="p-6 rounded-2xl bg-white border border-slate-200 shadow-sm">
            <div className="flex items-center justify-between text-slate-500 mb-2">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-600">
                {t("kpiPettyCashDue")}
              </span>
              <div className="p-2 rounded-xl bg-sky-50 text-sky-700">
                <ShieldCheck className="w-5 h-5" />
              </div>
            </div>
            <div className="text-2xl sm:text-3xl font-black text-slate-900">
              ৳ {pettyCashDue.toLocaleString()} <span className="text-xs font-bold text-slate-400">BDT</span>
            </div>
            <div className="text-[11px] text-slate-500 font-medium mt-1.5">
              {t("kpiPettyCashDueSub")}
            </div>
          </div>
        </div>

        {/* Approval & Emergency Audit Queue */}
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 mb-4">
            <div>
              <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <Clock className="w-4 h-4 text-amber-600" />
                <span>{t("queueTitle")}</span>
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                {t("queueSubtitle")}
              </p>
            </div>
            <span className="text-xs font-bold px-3 py-1 rounded-full bg-slate-100 text-slate-700">
              {pendingApprovals.length + emergencyOverrides.length} {t("inQueue")}
            </span>
          </div>

          {dataLoading ? (
            <div className="py-12 flex justify-center text-slate-400">
              <Loader2 className="w-6 h-6 animate-spin text-sky-700" />
            </div>
          ) : pendingApprovals.length === 0 && emergencyOverrides.length === 0 ? (
            <div className="py-8 text-center text-xs text-slate-400 border border-dashed border-slate-200 rounded-xl">
              {t("queueEmpty")}
            </div>
          ) : (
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
                  {/* Pending Approvals */}
                  {pendingApprovals.map((ticket) => (
                    <tr key={ticket.id} className="hover:bg-slate-50/60">
                      <td className="py-3 px-4 font-semibold">
                        <div className="text-slate-900">{ticket.title}</div>
                        <div className="text-[10px] text-slate-400 font-mono">#{ticket.id.slice(0, 8)}</div>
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
                      <td className="py-3 px-4 text-right space-x-1.5">
                        <button
                          onClick={() => handleUpdateTicketStatus(ticket.id, "in_progress")}
                          className="px-2.5 py-1 bg-emerald-700 hover:bg-emerald-800 text-white rounded-lg font-bold text-[11px] inline-flex items-center gap-1 shadow-sm transition-all"
                        >
                          <CheckCircle className="w-3 h-3" />
                          <span>{t("approve")}</span>
                        </button>
                        <button
                          onClick={() => handleUpdateTicketStatus(ticket.id, "rejected")}
                          className="px-2.5 py-1 bg-red-600 hover:bg-red-700 text-white rounded-lg font-bold text-[11px] inline-flex items-center gap-1 shadow-sm transition-all"
                        >
                          <XCircle className="w-3 h-3" />
                          <span>{t("reject")}</span>
                        </button>
                      </td>
                    </tr>
                  ))}

                  {/* Emergency Overrides */}
                  {emergencyOverrides.map((ticket) => (
                    <tr key={`em-${ticket.id}`} className="bg-red-50/40 hover:bg-red-50/70">
                      <td className="py-3 px-4 font-semibold">
                        <div className="flex items-center gap-1.5 text-red-700 font-bold">
                          <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                          <span>{ticket.title}</span>
                        </div>
                        <div className="text-[10px] text-slate-400 font-mono">#{ticket.id.slice(0, 8)}</div>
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
                      <td className="py-3 px-4 text-right">
                        <button
                          onClick={() => handleAuditEmergency(ticket.id)}
                          className="px-2.5 py-1 bg-slate-800 hover:bg-slate-900 text-white rounded-lg font-bold text-[11px] inline-flex items-center gap-1 shadow-sm transition-all"
                        >
                          <ShieldCheck className="w-3 h-3" />
                          <span>{t("auditAcknowledge")}</span>
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Quick Directory & Ledger Links */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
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
      </main>
    </div>
  );
}
