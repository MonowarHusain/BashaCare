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
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { StatusBanner } from "@/components/ui/StatusBanner";
import { EmptyStateCard } from "@/components/ui/EmptyStateCard";
import { AccessibleDialog, DialogCloseButton } from "@/components/ui/AccessibleDialog";
import { FormField, oeInputClass } from "@/components/ui/FormField";
import {
  Building,
  Plus,
  Search,
  Phone,
  Calendar,
  Loader2,
  Users,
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
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Loader2 className="w-7 h-7 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <AppShell title={t("flatsTitle")} subtitle={t("flatsSubtitle")}>
      <div className="space-y-5">
        {/* Header */}
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 pb-4 border-b border-outline-variant">
          <div>
            <div className="flex items-center gap-2.5">
              <div className="p-2 rounded-icon bg-secondary-container text-on-secondary-container">
                <Building className="w-4 h-4" />
              </div>
              <h2 className="text-xl font-bold text-fg tracking-tight">
                {t("flatsTitle")}
              </h2>
            </div>
            <p className="text-xs text-fg-muted mt-1">
              {t("flatsSubtitle")}
            </p>
          </div>

          <div className="flex items-center gap-2">
            {canManageFlats ? (
              <Button
                type="button"
                variant="primary"
                size="md"
                leftIcon={<Plus className="w-4 h-4" />}
                onClick={() => handleOpenEdit()}
              >
                {t("addFlat")}
              </Button>
            ) : (
              <span className="px-3 py-1.5 rounded-pill bg-surface-container-high border border-outline-variant text-fg-muted text-xs font-semibold">
                Read-Only Directory
              </span>
            )}
          </div>
        </div>

        {/* Visible Firestore Query Error Banner */}
        {queryError && (
          <StatusBanner variant="error" title="Firestore Query Error" message={queryError} />
        )}

        {/* Search Bar & Summary */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          <div className="relative w-full sm:w-72">
            <input
              type="text"
              aria-label="Search flats"
              placeholder="Search unit, owner, tenant, phone..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className={`${oeInputClass} pl-9`}
            />
            <Search className="w-4 h-4 text-fg-muted absolute left-3 top-1/2 -translate-y-1/2" />
          </div>

          <div className="flex items-center gap-2 text-xs text-fg-muted font-semibold">
            <Users className="w-4 h-4 text-primary" />
            <span>Total Units: <strong className="text-fg">{flats.length}</strong></span>
          </div>
        </div>

        {/* Flats Table / Mobile Cards */}
        {loading ? (
          <StatusBanner variant="loading" message="Loading flat units..." />
        ) : filteredFlats.length === 0 ? (
          <EmptyStateCard
            icon={<Building className="w-6 h-6" />}
            title={flats.length === 0 ? t("noFlats") : "No flats match your search criteria."}
          />
        ) : (
          <Card padding="none" className="overflow-hidden">
            {/* Mobile Cards */}
            <div className="md:hidden divide-y divide-outline-variant">
              {filteredFlats.map((flat) => (
                <div key={flat.id} className="p-4 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="px-2.5 py-1 rounded-pill bg-secondary-container text-on-secondary-container font-bold text-sm tabular-nums">
                      {flat.flatId}
                    </span>
                    {canManageFlats && (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => handleOpenEdit(flat)}
                      >
                        Edit
                      </Button>
                    )}
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <div>
                      <div className="text-[10px] uppercase text-fg-muted">{t("owner")}</div>
                      <div className="font-semibold text-fg">{flat.ownerName || "Unassigned"}</div>
                      {flat.ownerPhone && (
                        <div className="text-fg-muted font-mono">{flat.ownerPhone}</div>
                      )}
                    </div>
                    <div>
                      <div className="text-[10px] uppercase text-fg-muted">{t("activeTenant")}</div>
                      <div className="font-semibold text-fg">
                        {flat.tenantName || "Vacant / Owner"}
                      </div>
                      {flat.tenantPhone && (
                        <div className="text-fg-muted font-mono">{flat.tenantPhone}</div>
                      )}
                    </div>
                  </div>
                  {formatMoveInDateValue(flat.tenantMoveInDate) && (
                    <div className="text-xs text-fg-muted font-mono">
                      {t("moveInDate")}: {formatMoveInDateValue(flat.tenantMoveInDate)}
                    </div>
                  )}
                </div>
              ))}
            </div>

            {/* Desktop Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-xs text-left border-collapse">
                <thead className="bg-surface-container-low text-fg-muted font-bold border-b border-outline-variant uppercase tracking-wider text-[10px]">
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
                <tbody className="divide-y divide-outline-variant text-fg">
                  {filteredFlats.map((flat) => (
                    <tr key={flat.id} className="hover:bg-surface-container-low/60 transition-colors">
                      <td className="py-3 px-4 font-bold text-primary text-sm">
                        {flat.flatId}
                      </td>
                      <td className="py-3 px-4 font-semibold text-fg">
                        {flat.ownerName || <span className="text-fg-muted font-normal">Unassigned</span>}
                      </td>
                      <td className="py-3 px-4 text-fg-muted">
                        {flat.ownerPhone ? (
                          <span className="flex items-center gap-1 font-mono">
                            <Phone className="w-3 h-3 text-fg-muted" />
                            {flat.ownerPhone}
                          </span>
                        ) : (
                          "—"
                        )}
                      </td>
                      <td className="py-3 px-4">
                        {flat.tenantName ? (
                          <span className="font-semibold text-fg">{flat.tenantName}</span>
                        ) : (
                          <span className="text-[11px] font-medium text-fg-muted">Vacant / Owner Occupied</span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-fg-muted">
                        {flat.tenantPhone ? (
                          <span className="flex items-center gap-1 font-mono">
                            <Phone className="w-3 h-3 text-fg-muted" />
                            {flat.tenantPhone}
                          </span>
                        ) : (
                          "—"
                        )}
                      </td>
                      <td className="py-3 px-4 font-mono text-[11px] text-fg-muted">
                        {formatMoveInDateValue(flat.tenantMoveInDate) || "—"}
                      </td>
                      {canManageFlats && (
                        <td className="py-3 px-4 text-right">
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => handleOpenEdit(flat)}
                          >
                            Edit
                          </Button>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        )}
      </div>

      {/* Edit / Add Modal */}
      <AccessibleDialog
        open={showModal}
        onClose={() => setShowModal(false)}
        titleId="flat-modal-title"
        maxWidthClass="max-w-md"
      >
        <div className="p-6 space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h3 id="flat-modal-title" className="text-lg font-bold text-fg">
                {t("addFlat")}
              </h3>
              <p className="text-xs text-fg-muted">{t("flatsSubtitle")}</p>
            </div>
            <DialogCloseButton onClick={() => setShowModal(false)} />
          </div>

          {errorMsg && <StatusBanner variant="error" message={errorMsg} />}

          <form onSubmit={handleSaveFlat} className="space-y-3.5">
            <FormField id="flat-unit-input" label={t("flatUnit")} required>
              <input
                id="flat-unit-input"
                type="text"
                required
                placeholder="e.g. 4A or UNIT 5B"
                value={modalFlatId}
                onChange={(e) => setModalFlatId(e.target.value)}
                className={`${oeInputClass} uppercase font-bold`}
              />
            </FormField>

            <div className="grid grid-cols-2 gap-3">
              <FormField id="flat-owner-name" label={t("owner")}>
                <input
                  id="flat-owner-name"
                  type="text"
                  placeholder="Full Name"
                  value={modalOwnerName}
                  onChange={(e) => setModalOwnerName(e.target.value)}
                  className={oeInputClass}
                />
              </FormField>
              <FormField id="flat-owner-phone" label={t("ownerPhone")}>
                <input
                  id="flat-owner-phone"
                  type="tel"
                  inputMode="numeric"
                  maxLength={11}
                  placeholder="017XXXXXXXX"
                  value={modalOwnerPhone}
                  onChange={(e) => setModalOwnerPhone(normalizeBdMobileInput(e.target.value))}
                  className={`${oeInputClass} tabular-nums`}
                />
              </FormField>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <FormField id="flat-tenant-name" label={t("activeTenant")}>
                <input
                  id="flat-tenant-name"
                  type="text"
                  placeholder="Full Name"
                  value={modalTenantName}
                  onChange={(e) => setModalTenantName(e.target.value)}
                  className={oeInputClass}
                />
              </FormField>
              <FormField id="flat-tenant-phone" label={t("tenantPhone")}>
                <input
                  id="flat-tenant-phone"
                  type="tel"
                  inputMode="numeric"
                  maxLength={11}
                  placeholder="017XXXXXXXX"
                  value={modalTenantPhone}
                  onChange={(e) => setModalTenantPhone(normalizeBdMobileInput(e.target.value))}
                  className={`${oeInputClass} tabular-nums`}
                />
              </FormField>
            </div>

            <FormField
              id="flat-move-in-date"
              label={`${t("moveInDate")} (Tenant History Boundary)`}
              hint="* Tenants can only see maintenance tickets created on or after this move-in date."
            >
              <div className="relative">
                <input
                  id="flat-move-in-date"
                  type="date"
                  value={modalMoveInDate}
                  onChange={(e) => setModalMoveInDate(e.target.value)}
                  className={`${oeInputClass} pl-9`}
                />
                <Calendar className="w-4 h-4 text-fg-muted absolute left-3 top-1/2 -translate-y-1/2" />
              </div>
            </FormField>

            <div className="flex gap-2.5 pt-2">
              <Button
                type="button"
                variant="outline"
                size="md"
                fullWidth
                onClick={() => setShowModal(false)}
              >
                {t("cancel")}
              </Button>
              <Button
                type="submit"
                variant="primary"
                size="md"
                fullWidth
                loading={submitting}
              >
                {t("saveFlat")}
              </Button>
            </div>
          </form>
        </div>
      </AccessibleDialog>
    </AppShell>
  );
}
