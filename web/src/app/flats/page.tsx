"use client";

import React, { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { collection, onSnapshot, doc, setDoc, updateDoc, query, where } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { dateInputToEpochMs, toMillis } from "@/lib/exportUtils";
import { useAuth } from "@/context/AuthContext";
import { useI18n } from "@/context/I18nContext";
import { getAssignedFlats, getRoleFlags } from "@/lib/rbac";
import { getBdMobileError, normalizeBdMobileInput } from "@/lib/phoneValidation";
import AppShell from "@/components/AppShell";
import {
  Building,
  Plus,
  Search,
  Phone,
  Calendar,
  Loader2,
  Users,
  AlertCircle,
} from "lucide-react";

interface FlatRecord {
  id: string;
  flatId: string;
  flatNumber?: string;
  buildingId?: string;
  ownerId?: string;
  ownerName?: string;
  ownerPhone?: string;
  activeTenantId?: string;
  tenantName?: string;
  tenantPhone?: string;
  tenantMoveInDate?: string | number | null;
  updatedAt?: number;
}

function formatMoveInDateValue(value?: unknown): string {
  if (!value) return "";
  if (typeof value === "string") {
    return value;
  }
  const ms = toMillis(value);
  if (ms <= 0) return "";
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Dhaka",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date(ms));
}

export default function FlatsPage() {
  const router = useRouter();
  const {
    user,
    profile,
    activeBuildingId,
    activeMembership,
    loading: authLoading,
    isEmailVerified,
  } = useAuth();
  const { lang, t } = useI18n();

  const { isManagerOrAdmin, isOwner, isTenant } = getRoleFlags(
    activeMembership?.role || profile?.role,
    activeMembership?.isFoundingOwner
  );
  const canManageFlats = isManagerOrAdmin;
  const assignedFlats = React.useMemo(
    () =>
      getAssignedFlats(
        activeMembership || (profile?.flatId ? { flatId: profile.flatId } : null)
      ),
    [activeMembership, profile?.flatId]
  );

  const [flats, setFlats] = useState<FlatRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [queryError, setQueryError] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState("");

  // Modal State
  const [showModal, setShowModal] = useState(false);
  const [modalFlatId, setModalFlatId] = useState("");
  const [modalOwnerId, setModalOwnerId] = useState("");
  const [modalOwnerName, setModalOwnerName] = useState("");
  const [modalOwnerPhone, setModalOwnerPhone] = useState("");
  const [modalTenantId, setModalTenantId] = useState("");
  const [modalTenantName, setModalTenantName] = useState("");
  const [modalTenantPhone, setModalTenantPhone] = useState("");
  const [modalMoveInDate, setModalMoveInDate] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  // Verification & Auth Gate + Tenant Redirect
  useEffect(() => {
    if (!authLoading) {
      if (!user) {
        router.push("/login");
      } else if (!isEmailVerified) {
        router.push("/verify-email");
      } else if (profile?.mustChangePassword) {
        router.push("/complete-profile");
      } else if (!activeMembership || activeMembership.status !== "approved") {
        router.push("/onboarding");
      } else if (isTenant) {
        router.push("/dashboard");
      }
    }
  }, [user, profile?.mustChangePassword, authLoading, isEmailVerified, activeMembership, isTenant, router]);

  useEffect(() => {
    if (!user || !isEmailVerified || isTenant) return;
    if (!activeBuildingId) {
      setLoading(false);
      return;
    }

    setLoading(true);
    setQueryError(null);
    const q = query(
      collection(db, "flats"),
      where("buildingId", "==", activeBuildingId)
    );
    const unsubscribe = onSnapshot(
      q,
      (snap) => {
        const list: FlatRecord[] = [];
        snap.forEach((d) => {
          const data = d.data();
          const normalizedFlatId = (data.flatId || data.flatNumber || d.id) as string;
          if (
            isOwner &&
            assignedFlats.length > 0 &&
            !assignedFlats.includes(normalizedFlatId.toUpperCase())
          ) {
            return;
          }
          list.push({
            id: d.id,
            ...data,
            flatId: normalizedFlatId,
          } as FlatRecord);
        });
        list.sort((a, b) => a.flatId.localeCompare(b.flatId));
        setFlats(list);
        setLoading(false);
      },
      (err) => {
        console.error("Could not subscribe to flats list:", err);
        setQueryError(`Failed to load flats directory: ${err.message}`);
        setLoading(false);
      }
    );

    return () => unsubscribe();
  }, [user, isEmailVerified, activeBuildingId, isOwner, isTenant, assignedFlats]);

  const handleOpenEdit = (flat?: FlatRecord) => {
    if (!canManageFlats) return;
    if (flat) {
      setModalFlatId(flat.flatId);
      setModalOwnerId(flat.ownerId || "");
      setModalOwnerName(flat.ownerName || "");
      setModalOwnerPhone(flat.ownerPhone || "");
      setModalTenantId(flat.activeTenantId || "");
      setModalTenantName(flat.tenantName || "");
      setModalTenantPhone(flat.tenantPhone || "");
      setModalMoveInDate(formatMoveInDateValue(flat.tenantMoveInDate));
    } else {
      setModalFlatId("");
      setModalOwnerId("");
      setModalOwnerName("");
      setModalOwnerPhone("");
      setModalTenantId("");
      setModalTenantName("");
      setModalTenantPhone("");
      setModalMoveInDate("");
    }
    setErrorMsg("");
    setShowModal(true);
  };

  const handleSaveFlat = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canManageFlats) {
      setErrorMsg("Only Building Admins or Managers can create or edit flat records.");
      return;
    }
    if (!modalFlatId) {
      setErrorMsg("Flat Unit Identifier is required.");
      return;
    }
    const ownerPhoneError = getBdMobileError(modalOwnerPhone, lang, false);
    if (ownerPhoneError) {
      setErrorMsg(ownerPhoneError);
      return;
    }
    const tenantPhoneError = getBdMobileError(modalTenantPhone, lang, false);
    if (tenantPhoneError) {
      setErrorMsg(tenantPhoneError);
      return;
    }

    try {
      setSubmitting(true);
      setErrorMsg("");

      const cleanFlatId = modalFlatId.trim().toUpperCase();
      const bId = activeBuildingId || "DEFAULT";
      const docId = `${bId}_${cleanFlatId}`;

      const payload: Record<string, string | number | null> = {
        id: docId,
        docId,
        buildingId: bId,
        flatId: cleanFlatId,
        flatNumber: cleanFlatId,
        ownerId: modalOwnerId.trim() || "",
        ownerName: modalOwnerName.trim() || null,
        ownerPhone: modalOwnerPhone.trim() ? normalizeBdMobileInput(modalOwnerPhone) : null,
        activeTenantId: modalTenantId.trim() || "",
        tenantName: modalTenantName.trim() || null,
        tenantPhone: modalTenantPhone.trim() ? normalizeBdMobileInput(modalTenantPhone) : null,
        tenantMoveInDate: dateInputToEpochMs(modalMoveInDate),
        updatedAt: Date.now(),
      };

      await setDoc(doc(db, "flats", docId), payload, { merge: true });
      const activeTId = modalTenantId.trim();
      if (activeTId) {
        try {
          await updateDoc(doc(db, "users", activeTId), {
            [`memberships.${bId}.tenantMoveInDate`]: payload.tenantMoveInDate ?? 0,
            updatedAt: Date.now(),
          });
        } catch (syncErr) {
          console.warn("Could not mirror tenantMoveInDate onto user membership:", syncErr);
        }
      }
      setShowModal(false);
    } catch (err: unknown) {
      console.error("Save flat error:", err);
      setErrorMsg(err instanceof Error ? err.message : "Failed to save flat record.");
    } finally {
      setSubmitting(false);
    }
  };

  const filteredFlats = flats.filter((f) => {
    const term = searchTerm.toLowerCase();
    return (
      f.flatId.toLowerCase().includes(term) ||
      (f.ownerName && f.ownerName.toLowerCase().includes(term)) ||
      (f.tenantName && f.tenantName.toLowerCase().includes(term)) ||
      (f.ownerPhone && f.ownerPhone.includes(term)) ||
      (f.tenantPhone && f.tenantPhone.includes(term))
    );
  });

  if (authLoading || (!user && !authLoading) || isTenant || profile?.mustChangePassword) {
    return (
      <div className="min-h-screen bg-[#FBFBFD] dark:bg-[#0B0B0D] flex items-center justify-center">
        <Loader2 className="w-7 h-7 animate-spin text-[#007AFF]" />
      </div>
    );
  }

  return (
    <AppShell title={t("flatsTitle")} subtitle={t("flatsSubtitle")}>
      <div className="space-y-5">
        {/* Header */}
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-[#26262c]">
          <div>
            <div className="flex items-center gap-2">
              <div className="p-2 rounded-lg bg-[#007AFF] text-white">
                <Building className="w-4 h-4" />
              </div>
              <h2 className="text-xl font-bold text-slate-900 dark:text-zinc-100 tracking-tight">
                {t("flatsTitle")}
              </h2>
            </div>
            <p className="text-xs text-slate-500 dark:text-zinc-400 mt-1">
              {t("flatsSubtitle")}
            </p>
          </div>

          <div className="flex items-center gap-2">
            {canManageFlats ? (
              <button
                onClick={() => handleOpenEdit()}
                className="flex items-center gap-1.5 px-3.5 py-2 bg-[#007AFF] hover:bg-[#0062cc] text-white rounded-lg text-xs font-semibold transition-colors"
              >
                <Plus className="w-4 h-4" />
                <span>{t("addFlat")}</span>
              </button>
            ) : (
              <span className="px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-[#1c1c21] border border-slate-200 dark:border-[#26262c] text-slate-600 dark:text-zinc-300 text-xs font-semibold">
                Read-Only Directory
              </span>
            )}
          </div>
        </div>

        {/* Visible Firestore Query Error Banner */}
        {queryError && (
          <div className="p-4 rounded-2xl bg-red-50 border border-red-300 text-red-800 flex items-start gap-3 shadow-sm">
            <AlertCircle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
            <div className="text-xs space-y-1 break-all">
              <div className="font-bold text-red-900">Firestore Query Error</div>
              <p className="font-mono">{queryError}</p>
            </div>
          </div>
        )}

        {/* Search Bar & Summary */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="relative w-full sm:w-72">
            <input
              type="text"
              placeholder="Search unit, owner, tenant, phone..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-300 text-xs focus:ring-2 focus:ring-sky-600 focus:outline-none"
            />
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          </div>

          <div className="flex items-center gap-2 text-xs text-slate-600 font-semibold">
            <Users className="w-4 h-4 text-sky-700" />
            <span>Total Units: <strong>{flats.length}</strong></span>
          </div>
        </div>

        {/* Flats Table */}
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          {loading ? (
            <div className="py-16 flex justify-center text-slate-400">
              <Loader2 className="w-6 h-6 animate-spin text-sky-700" />
            </div>
          ) : filteredFlats.length === 0 ? (
            <div className="py-12 text-center text-xs text-slate-400">
              {flats.length === 0 ? t("noFlats") : "No flats match your search criteria."}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 text-slate-600 font-bold border-b border-slate-200 uppercase tracking-wider text-[10px]">
                  <tr>
                    <th className="py-3.5 px-4">{t("flatUnit")}</th>
                    <th className="py-3.5 px-4">{t("owner")}</th>
                    <th className="py-3.5 px-4">{t("ownerPhone")}</th>
                    <th className="py-3.5 px-4">{t("activeTenant")}</th>
                    <th className="py-3.5 px-4">{t("tenantPhone")}</th>
                    <th className="py-3.5 px-4">{t("moveInDate")}</th>
                    {canManageFlats && <th className="py-3.5 px-4 text-right">{t("actions")}</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-800">
                  {filteredFlats.map((flat) => (
                    <tr key={flat.id} className="hover:bg-slate-50/60">
                      <td className="py-3 px-4 font-black text-sky-900 text-sm">
                        {flat.flatId}
                      </td>
                      <td className="py-3 px-4 font-semibold text-slate-900">
                        {flat.ownerName || <span className="text-slate-400 font-normal">Unassigned</span>}
                      </td>
                      <td className="py-3 px-4 text-slate-600">
                        {flat.ownerPhone ? (
                          <span className="flex items-center gap-1 font-mono">
                            <Phone className="w-3 h-3 text-slate-400" />
                            {flat.ownerPhone}
                          </span>
                        ) : (
                          "—"
                        )}
                      </td>
                      <td className="py-3 px-4">
                        {flat.tenantName ? (
                          <span className="font-semibold text-slate-900">{flat.tenantName}</span>
                        ) : (
                          <span className="text-[11px] font-medium text-slate-400">Vacant / Owner Occupied</span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-slate-600">
                        {flat.tenantPhone ? (
                          <span className="flex items-center gap-1 font-mono">
                            <Phone className="w-3 h-3 text-slate-400" />
                            {flat.tenantPhone}
                          </span>
                        ) : (
                          "—"
                        )}
                      </td>
                      <td className="py-3 px-4 font-mono text-[11px] text-slate-600">
                        {formatMoveInDateValue(flat.tenantMoveInDate) || "—"}
                      </td>
                      {canManageFlats && (
                        <td className="py-3 px-4 text-right">
                          <button
                            onClick={() => handleOpenEdit(flat)}
                            className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg font-bold text-[11px] transition-all"
                          >
                            Edit
                          </button>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Edit / Add Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white rounded-2xl shadow-2xl p-6 border border-slate-200">
            <h3 className="text-lg font-bold text-slate-900 mb-1">{t("addFlat")}</h3>
            <p className="text-xs text-slate-500 mb-4">{t("flatsSubtitle")}</p>

            {errorMsg && (
              <div className="mb-3 p-3 rounded-lg bg-red-50 text-red-700 text-xs font-semibold">
                {errorMsg}
              </div>
            )}

            <form onSubmit={handleSaveFlat} className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  {t("flatUnit")} *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. 4A or UNIT 5B"
                  value={modalFlatId}
                  onChange={(e) => setModalFlatId(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl text-xs uppercase font-black focus:ring-2 focus:ring-sky-600 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">{t("owner")}</label>
                  <input
                    type="text"
                    placeholder="Full Name"
                    value={modalOwnerName}
                    onChange={(e) => setModalOwnerName(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-xs focus:ring-2 focus:ring-sky-600 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">{t("ownerPhone")}</label>
                  <input
                    type="tel"
                    inputMode="numeric"
                    maxLength={11}
                    placeholder="017XXXXXXXX"
                    value={modalOwnerPhone}
                    onChange={(e) => setModalOwnerPhone(normalizeBdMobileInput(e.target.value))}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-xs focus:ring-2 focus:ring-sky-600 focus:outline-none tabular-nums"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">{t("activeTenant")}</label>
                  <input
                    type="text"
                    placeholder="Full Name"
                    value={modalTenantName}
                    onChange={(e) => setModalTenantName(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-xs focus:ring-2 focus:ring-sky-600 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">{t("tenantPhone")}</label>
                  <input
                    type="tel"
                    inputMode="numeric"
                    maxLength={11}
                    placeholder="017XXXXXXXX"
                    value={modalTenantPhone}
                    onChange={(e) => setModalTenantPhone(normalizeBdMobileInput(e.target.value))}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-xs focus:ring-2 focus:ring-sky-600 focus:outline-none tabular-nums"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  {t("moveInDate")} (Tenant History Boundary)
                </label>
                <div className="relative">
                  <input
                    type="date"
                    value={modalMoveInDate}
                    onChange={(e) => setModalMoveInDate(e.target.value)}
                    className="w-full px-3 py-2 pl-9 border border-slate-300 rounded-xl text-xs focus:ring-2 focus:ring-sky-600 focus:outline-none"
                  />
                  <Calendar className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                </div>
                <p className="text-[10px] text-slate-400 mt-1">
                  * Tenants can only see maintenance tickets created on or after this move-in date.
                </p>
              </div>

              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="flex-1 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-xl"
                >
                  {t("cancel")}
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="flex-1 py-2 bg-sky-700 hover:bg-sky-800 text-white text-xs font-bold rounded-xl disabled:opacity-50 flex items-center justify-center gap-1"
                >
                  {submitting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : t("saveFlat")}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AppShell>
  );
}
